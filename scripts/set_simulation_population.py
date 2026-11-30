"""Apply a smaller startup roster after a completed, protected comparison.

No operation is performed without --run. Paper must save and exit normally;
the backend owns its console, so both are restarted once. Durable identities,
behavior overrides, model/optimizer payloads and replay are checked unchanged.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import time
import uuid

from scripts import deploy_persistent_pilot as deployment

ROOT = Path(__file__).resolve().parents[1]


def population(config, count):
    from lab.config import validate_agents
    result = dict(config, count=count)
    validate_agents(result)
    return result


def fresh(snapshot):
    now = time.time()
    return {name for name, value in snapshot.get('agents', {}).items()
            if name in {f'LabAI{i}' for i in range(10)} and value.get('connected')
            and 0 <= now - value.get('last_seen', 0) < 10}


def protected_pause(snapshot, phase_at, options):
    learning, server = snapshot['world_learning'], snapshot['server']
    return (learning['phase'] == 'paused' and learning['phase_at'] == phase_at
            and not learning['enabled'] and not learning['restore_pending']
            and learning['options'] == options and snapshot['mode'] == 'paused'
            and not snapshot['curriculum']['enabled'] and server['ready']
            and not server['busy'] and server['desired_running'] and not server.get('error'))


def digest():
    paths = set(deployment.source_paths())
    paths.update((ROOT / 'lab').glob('*.py'))
    paths.add(Path(__file__))
    value = hashlib.sha256()
    for path in sorted(paths):
        value.update(path.relative_to(ROOT).as_posix().encode())
        value.update(path.read_bytes())
    return value.hexdigest()


def run(count, after_round, minutes, output, protected_now=False):
    if not output.resolve().is_relative_to((ROOT / 'logs').resolve()):
        raise ValueError('Reports must stay under ignored logs')
    report = {'started_at': time.time(), 'requested_count': count, 'after_round': after_round}
    marker = ROOT / 'data/lab-stopped'
    marker_text = 'population-reload-' + uuid.uuid4().hex
    initial_config = json.loads((ROOT / 'config/agents.json').read_text())
    target_config = population(initial_config, count)
    original_digest = digest()
    shell = shutil.which('pwsh.exe') or shutil.which('pwsh')
    if not shell:
        raise RuntimeError('PowerShell launcher unavailable')

    def record(phase, **values):
        report.update(phase=phase, at=time.time(), **values)
        deployment.write_json(output, report)

    def guard(owned=False):
        if owned:
            if not marker.exists() or marker.read_text() != marker_text:
                raise RuntimeError('Shutdown ownership changed; leave services stopped')
        elif marker.exists():
            raise RuntimeError('Lab intentionally stopped; cancel population change')
        if digest() != original_digest:
            raise RuntimeError('Prepared source/settings changed; cancel obsolete rollout')

    try:
        initial = deployment.status()
        if initial['agent_count'] == count:
            record('already_applied')
            return
        original_count = initial['agent_count']
        if count > original_count:
            raise ValueError('This bounded operation only reduces the current roster')
        expected = {f'LabAI{i}' for i in range(count)}
        record('checking_user_requested_reduction' if protected_now else 'waiting_for_completed_comparison',
               original_count=original_count, source_digest=original_digest,
               protected_now=protected_now)
        deadline = time.monotonic() + minutes * 60
        while time.monotonic() < deadline:
            guard()
            current = deployment.status()
            if not current['world_learning']['enabled']:
                raise RuntimeError('Learning intentionally paused; cancel pending restart')
            if protected_now:
                server = current['server']
                if not server['ready'] or server['busy'] or not server['desired_running'] or server.get('error'):
                    raise RuntimeError('Minecraft lifecycle is not ready for the requested change')
                record('discarding_unfinished_comparison', round=current['world_learning']['round'],
                       run=current['world_learning'].get('run'),
                       reason='Operator-requested population change; no interrupted result or model is promoted')
                break
            if deployment.boundary(current, after_round):
                break
            time.sleep(4)
        else:
            raise TimeoutError('No completed comparison boundary within the bounded wait')

        options = current['world_learning']['options']
        old_round = current['world_learning']['round']
        paper = deployment.process_record(current['server']['pid'], 'paper')
        service = deployment.process_record(deployment.read_pid('data/service.pid'), 'service')
        runtime = deployment.owned_runtime(service, 8000)
        bots = deployment.process_record(deployment.read_pid('data/bots.pid'), 'bots')
        record('protecting_models_for_roster_change', paper_before=paper['pid'], options=options)
        deployment.fetch_json('/world-learning/stop', payload={}, timeout=30)
        pause_deadline = time.monotonic() + 180
        while time.monotonic() < pause_deadline:
            guard()
            current = deployment.status()
            learning = current['world_learning']
            if learning['phase'] == 'paused' and not learning['restore_pending']:
                break
            time.sleep(1)
        else:
            raise TimeoutError('Protected model restoration did not finish; no restart')
        paused_at = learning['phase_at']
        model_before = deployment.checkpoints()
        names_before = deployment.identities()
        sample_counts = {row['id']: row['samples'] for row in current['skills']}
        guard()
        latest = deployment.status()['world_learning']
        if latest['phase'] != 'paused' or latest['enabled'] or latest['restore_pending'] or latest['phase_at'] != paused_at:
            raise RuntimeError('Learning intent changed after protected pause')
        with marker.open('x') as stream:
            stream.write(marker_text)
            stream.flush()
        record('saving_minecraft', model_before=model_before, identities_before=names_before,
               sample_counts=sample_counts)
        deployment.fetch_json('/control/shutdown', payload={'background': True}, timeout=30)
        stop_deadline = time.monotonic() + 180
        while time.monotonic() < stop_deadline:
            guard(owned=True)
            health = deployment.fetch_json('/fixture/health', timeout=8)
            if health['server'].get('error'):
                raise RuntimeError('Graceful server stop failed')
            if not deployment.same_process(paper) and health['server']['phase'] == 'stopped':
                break
            time.sleep(2)
        else:
            raise TimeoutError('Minecraft did not finish its safe save; no force-kill')
        deployment.check_checkpoint_match(model_before, deployment.checkpoints())
        replay_before = deployment.replays()
        for skill, size in sample_counts.items():
            name = 'data/demonstrations.npz' if skill == 'navigation' else f'data/skills/{skill}.npz'
            if replay_before.get(name, {}).get('count', 0) != size:
                raise RuntimeError('In-memory demonstrations were not fully saved: ' + skill)
        if deployment.identities() != names_before:
            raise RuntimeError('Persistent identities changed during save')
        guard(owned=True)
        deployment.terminate_owned(bots)
        deployment.terminate_owned(runtime)
        if runtime['pid'] != service['pid']:
            deployment.terminate_owned(service)
        for filename, pid in [('data/service.pid', service['pid']), ('data/bots.pid', bots['pid'])]:
            target = ROOT / filename
            if target.exists():
                if deployment.read_pid(filename) != pid:
                    raise RuntimeError('PID ownership changed; do not remove another owner')
                target.unlink()
        guard(owned=True)
        deployment.write_json(ROOT / 'config/agents.json', target_config)
        original_digest = digest()
        record('starting_smaller_roster', configured=target_config,
               replay_saved=replay_before, protected_models_verified=True)
        guard(owned=True)
        # Remove only our marker. The launcher must refuse a later human stop,
        # rather than unconditionally deleting it as a manual Start would.
        marker.unlink()
        subprocess.run([shell, '-NoProfile', '-NonInteractive', '-File',
                        str(ROOT / 'scripts/Start-Lab.ps1'), '-RespectStopMarker'], cwd=ROOT, check=True, timeout=300,
                       creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        ready_deadline = time.monotonic() + 900
        while time.monotonic() < ready_deadline:
            guard()
            current = deployment.status()
            if (current['server']['ready'] and not current['server']['busy']
                    and current['server']['bots_online'] == count and fresh(current) == expected):
                break
            time.sleep(2)
        else:
            raise TimeoutError('Smaller roster did not reconnect; learning stays paused')
        learning = current['world_learning']
        if current['agent_count'] != count or not protected_pause(current, paused_at, options):
            raise RuntimeError('Unexpected population or learning state after restart')
        deployment.check_checkpoint_match(model_before, deployment.checkpoints())
        if deployment.replays() != replay_before or deployment.identities() != names_before:
            raise RuntimeError('Replay or persistent identities changed across restart')
        if learning['options'] != options:
            raise RuntimeError('Lesson options changed; leave learning paused')
        revision = subprocess.check_output(['node', '-p', "require('./controller/controller_revision')"], cwd=ROOT, text=True).strip()
        guard()
        final_pause = deployment.status()
        if not protected_pause(final_pause, paused_at, options):
            raise RuntimeError('Human intent changed before learning resume')
        deployment.fetch_json('/world-learning/start', payload=options, timeout=30)
        first_seconds = None
        while time.monotonic() < ready_deadline:
            guard()
            current = deployment.status()
            learning = current['world_learning']
            trial = current['world_training'].get('session') or {}
            if not learning['enabled'] or learning['options'] != options:
                raise RuntimeError('Learning intentionally changed during verification')
            if trial.get('phase') == 'running' and learning['round'] > old_round:
                rows = trial.get('results') or {}
                if set(rows) == expected and fresh(current) == expected and all(
                        row.get('timings', {}).get('controller_revision') == revision for row in rows.values()):
                    seconds = {name: rows[name].get('seconds', 0) for name in expected}
                    if first_seconds and any(seconds[name] > first_seconds[name] for name in expected):
                        record('verified', active_names=sorted(expected), controller_revision=revision,
                               new_paper_pid=current['server']['pid'], identities_preserved=True,
                               checkpoints_preserved=True, demonstrations_preserved=True,
                               learning_enabled=True, fresh_comparison_progressing=True,
                               round=learning['round'], run=trial['run'], options_unchanged=True)
                        return
                    first_seconds = seconds
            time.sleep(3)
        raise TimeoutError('New matched comparison did not verify progressing')
    except Exception as error:
        record('failed', error=f'{type(error).__name__}: {error}')
        raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', action='store_true')
    parser.add_argument('--count', type=int, default=4)
    parser.add_argument('--after-round', type=int, required=True)
    parser.add_argument('--protected-now', action='store_true',
                        help='For an operator-requested reduction: discard the unfinished comparison, protect models, then change roster')
    parser.add_argument('--minutes', type=int, default=180)
    parser.add_argument('--output', default='logs/population-rollout.json')
    args = parser.parse_args()
    population(json.loads((ROOT / 'config/agents.json').read_text()), args.count)
    if not 1 <= args.minutes <= 240:
        parser.error('Bounded wait must be 1–240 minutes')
    if args.run:
        run(args.count, args.after_round, args.minutes, ROOT / args.output, args.protected_now)
    else:
        print(json.dumps(dict(count=args.count, after_round=args.after_round, restart=False)))

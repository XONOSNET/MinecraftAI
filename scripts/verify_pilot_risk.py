"""Bounded, private Paper checks of the persistent pilot's opt-in risk policy.

Terrain, monsters, inventory and health restoration are supplied fixture setup.
The checks measure controller decisions and native actions, not learned skill or
autonomous survival. The production health and memory gates remain mandatory.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import uuid

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.pilot_fixture_host import Host, atomic_json, production_health

WORLD = 'lab_pilot_fixture_risk'
PLAYER = 'PilotTest01'
DIMENSION = 'minecraft:' + WORLD
TAG = 'pilot_risk_case'
SCENARIOS = {'low_stakes', 'valuable', 'water'}


def commands(scenario):
    if scenario not in SCENARIOS:
        raise ValueError('Unknown fixed risk scenario')
    result = [
        f'execute in {DIMENSION} run forceload add -16 -16 16 16',
        f'execute in {DIMENSION} run kill @e[tag={TAG}]',
        f'execute in {DIMENSION} run fill -12 76 -12 12 79 12 minecraft:dirt',
        f'execute in {DIMENSION} run fill -12 80 -12 12 104 12 minecraft:air',
        f'execute in {DIMENSION} run gamerule doDaylightCycle false',
        f'execute in {DIMENSION} run gamerule doMobSpawning false',
        f'execute in {DIMENSION} run weather clear',
        f'gamemode survival {PLAYER}',
        f'clear {PLAYER}',
        f'effect give {PLAYER} minecraft:instant_health 1 10 true',
        f'effect give {PLAYER} minecraft:saturation 1 10 true',
    ]
    if scenario == 'valuable':
        result.append(f'give {PLAYER} minecraft:oak_log 16')
    if scenario == 'low_stakes':
        # The first fixture actor starts healthy. Remove the one-tick healing
        # effect before imposing the explicit eight-health starting condition.
        result.extend([
            f'effect clear {PLAYER} minecraft:instant_health',
            f'damage {PLAYER} 12 minecraft:generic',
        ])
    if scenario == 'water':
        result.append(f'execute in {DIMENSION} run fill -1 80 -1 1 80 1 minecraft:water')
    result.extend([
        f'execute in {DIMENSION} run tp {PLAYER} .5 80 .5 0 0',
        f'execute in {DIMENSION} run summon minecraft:zombie .5 80 -2 '
        f'{{NoAI:{1 if scenario == "water" else 0}b,PersistenceRequired:1b,Tags:["{TAG}"]}}',
    ])
    return result


def run(output, duration):
    output = output.resolve()
    if not output.is_relative_to((ROOT / 'logs').resolve()):
        raise ValueError('Native evidence must remain under ignored logs')
    output.mkdir(parents=True, exist_ok=True)
    host = Host(output / 'host.json', duration)
    actor = None
    channel = output / ('channel-' + uuid.uuid4().hex)
    channel.mkdir()
    report = dict(complete=False, fixture_only=True, world=WORLD, player=PLAYER,
                  started_at=time.time(), setup_is_autonomous_achievement=False,
                  production_commands=False, setup_commands=[])
    world_id = None

    def verify_scope():
        state = host.control({'action': 'player', 'world': WORLD, 'player': PLAYER})
        if not state.get('online') or state.get('position', {}).get('world_uuid') != world_id:
            raise RuntimeError('Fixture actor left its verified private world')
        return state

    def dispatch(request):
        action = request.get('action')
        if action == 'setup':
            scenario = request.get('scenario')
            verify_scope()
            # Set night before spawning; a daytime tick could ignite a zombie
            # and confound attribution of its subsequent health reduction.
            host.control({'action': 'fixture-time', 'world': WORLD, 'time': 18000})
            for command in commands(scenario):
                host.send(command)
            time.sleep(.15)
            state = verify_scope()
            report['setup_commands'].append(dict(scenario=scenario, commands=commands(scenario),
                                                time_of_day=18000, native_player=state, at=time.time()))
            return {'ok': True, 'native': state, 'world_uuid': world_id}
        if action == 'inspect':
            return {'ok': True, 'native': verify_scope()}
        raise ValueError('Unknown fixed private request')

    try:
        host.arm_deadline()
        host.prepare()
        realm = host.control({'action': 'create', 'world': WORLD, 'terrain': 'flat', 'seed': 20261128})
        world_id = realm['world_uuid']
        host.control({'action': 'admit', 'world': WORLD, 'player': PLAYER})
        report['world_uuid'] = world_id
        report['fixture_pid'] = host.process.pid
        actor = subprocess.Popen(['node', str(ROOT / 'scripts/verify_pilot_risk.cjs'),
                                  str(output), str(channel)], cwd=ROOT,
                                 stdout=(output / 'actor.log').open('w'), stderr=subprocess.STDOUT,
                                 creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        next_health, seen = 0, set()
        while actor.poll() is None:
            if host.stop_event.is_set() or time.monotonic() >= host.deadline:
                raise RuntimeError('Private fixture reached its bounded stop condition')
            if time.monotonic() >= next_health:
                next_health = time.monotonic() + 5
                report['production_last'] = production_health(host.production_pid)
            for request_path in sorted(channel.glob('*.request.json')):
                request = json.loads(request_path.read_text())
                key = request.get('id')
                if not isinstance(key, str) or len(key) != 32:
                    raise ValueError('Invalid private fixture ticket')
                if key not in seen:
                    seen.add(key)
                    try:
                        response = dispatch(request)
                    except Exception as error:
                        response = {'ok': False, 'error': str(error)}
                    atomic_json(channel / (key + '.response.json'), dict(response, id=key))
                    atomic_json(output / 'setup.json', report)
            time.sleep(.05)
        report['actor_exit_code'] = actor.returncode
        report['native'] = json.loads((output / 'report.json').read_text())
        report['complete'] = actor.returncode == 0 and report['native'].get('complete') is True
        if not report['complete']:
            raise RuntimeError('Native risk checks did not complete; inspect actor report')
    except Exception as error:
        report['error'] = f'{type(error).__name__}: {error}'
        raise
    finally:
        if actor and actor.poll() is None:
            actor.terminate()
            actor.wait(timeout=10)
        host.close()
        report['cleanup'] = host.report.get('cleanup')
        report['finished_at'] = time.time()
        atomic_json(output / 'owner-report.json', report)
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', action='store_true')
    parser.add_argument('--output', default='logs/pilot-risk-native')
    parser.add_argument('--duration', type=int, default=240)
    args = parser.parse_args()
    if not 120 <= args.duration <= 300:
        parser.error('Duration must be 120–300 seconds')
    if not args.run:
        print(json.dumps(dict(fixture_only=True, world=WORLD, port=25571, heap_mib=512,
                              duration=args.duration, scenarios=sorted(SCENARIOS), production_commands=False)))
    else:
        run(ROOT / args.output, args.duration)

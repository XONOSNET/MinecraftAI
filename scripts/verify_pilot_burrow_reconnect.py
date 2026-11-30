"""Private Paper proof of a legacy closed-pocket burrow surviving reconnect.

The shaft, pocket, inventory and test tree are supplied fixture conditions, not
autonomous achievements. Only an owned disposable Paper process receives setup
commands. Production is observed through the existing guarded health contract.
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

WORLD = 'lab_pilot_fixture_burrow'
PLAYER = 'PilotTest01'
DIMENSION = 'minecraft:' + WORLD
FEET = [19, 64, -59]
POCKET = [20, 62, -59]
POSITION = [19.50954, 62, -58.53016]


def commands():
    return [
        f'execute in {DIMENSION} run forceload add 8 -72 31 -46',
        f'execute in {DIMENSION} run fill 13 60 -65 26 63 -53 minecraft:dirt',
        f'execute in {DIMENSION} run fill 13 63 -65 26 63 -53 minecraft:grass_block',
        f'execute in {DIMENSION} run fill 13 64 -65 26 88 -53 minecraft:air',
        f'execute in {DIMENSION} run fill 19 62 -59 19 63 -59 minecraft:air',
        f'execute in {DIMENSION} run setblock 19 64 -59 minecraft:grass_block',
        f'execute in {DIMENSION} run setblock 19 64 -58 minecraft:grass_block',
        f'execute in {DIMENSION} run setblock 20 62 -59 minecraft:air',
        f'execute in {DIMENSION} run setblock 20 61 -59 minecraft:grass_block',
        f'execute in {DIMENSION} run fill 16 64 -59 16 66 -59 minecraft:oak_log',
        f'execute in {DIMENSION} run fill 15 67 -60 17 67 -58 minecraft:oak_leaves[persistent=true]',
        f'execute in {DIMENSION} run gamerule doDaylightCycle false',
        f'execute in {DIMENSION} run gamerule doMobSpawning false',
        f'execute in {DIMENSION} run weather clear',
        f'gamemode survival {PLAYER}',
        f'clear {PLAYER}',
        f'give {PLAYER} minecraft:dirt 1',
        f'give {PLAYER} minecraft:bone 1',
        f'give {PLAYER} minecraft:arrow 1',
        f'effect give {PLAYER} minecraft:instant_health 1 10 true',
        f'effect give {PLAYER} minecraft:saturation 1 10 true',
        f'execute in {DIMENSION} run tp {PLAYER} 19.50954 62 -58.53016 0 0',
    ]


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

    def native_player(require_online=True):
        state = host.control({'action': 'player', 'world': WORLD, 'player': PLAYER})
        if require_online and not state.get('online'):
            raise RuntimeError('Private fixture actor is unexpectedly offline')
        if state.get('online') and state.get('position', {}).get('world_uuid') != world_id:
            raise RuntimeError('Fixture actor left its verified private world')
        return state

    def dispatch(request):
        action = request.get('action')
        if action == 'setup':
            native_player()
            host.control({'action': 'fixture-time', 'world': WORLD, 'time': 6000})
            for command in commands():
                host.send(command)
            time.sleep(.3)
            state = native_player()
            report['setup_commands'].append(dict(commands=commands(), native_player=state, at=time.time()))
            return {'ok': True, 'native': state, 'world_uuid': world_id,
                    'feet': FEET, 'pocket': POCKET, 'position': POSITION}
        if action == 'inspect':
            return {'ok': True, 'native': native_player()}
        if action == 'offline':
            return {'ok': True, 'native': native_player(require_online=False)}
        raise ValueError('Unknown fixed private request')

    try:
        host.arm_deadline()
        host.prepare()
        realm = host.control({'action': 'create', 'world': WORLD, 'terrain': 'flat', 'seed': 20261130})
        world_id = realm['world_uuid']
        host.control({'action': 'admit', 'world': WORLD, 'player': PLAYER})
        report['world_uuid'] = world_id
        report['fixture_pid'] = host.process.pid
        actor = subprocess.Popen(['node', str(ROOT / 'scripts/verify_pilot_burrow_reconnect.cjs'),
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
            raise RuntimeError('Native burrow reconnect checks did not complete; inspect actor report')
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
    parser.add_argument('--output', default='logs/pilot-burrow-reconnect-native')
    parser.add_argument('--duration', type=int, default=240)
    args = parser.parse_args()
    if not 120 <= args.duration <= 300:
        parser.error('Duration must be 120–300 seconds')
    if not args.run:
        print(json.dumps(dict(fixture_only=True, world=WORLD, port=25571, heap_mib=512,
                              duration=args.duration, production_commands=False,
                              setup_is_autonomous_achievement=False, feet=FEET, pocket=POCKET)))
    else:
        run(ROOT / args.output, args.duration)

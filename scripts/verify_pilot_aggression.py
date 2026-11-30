"""Private Paper proof of explicit stronger night aggression.

Supplied terrain, equipment, monsters and resets are fixture setup, not earned
survival progress. All commands target the owned disposable Paper process.
Existing production lifecycle, memory and cleanup guards remain mandatory.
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

WORLD = 'lab_pilot_fixture_aggression'
PLAYER = 'PilotTest01'
DIMENSION = 'minecraft:' + WORLD
TAG = 'pilot_aggression_case'
SCENARIOS = {'burrow', 'zombie'}


def commands(scenario):
    if scenario not in SCENARIOS:
        raise ValueError('Unknown fixed aggression scenario')
    result = [
        f'execute in {DIMENSION} run forceload add -24 -24 24 24',
        f'execute in {DIMENSION} run kill @e[tag={TAG}]',
        f'execute in {DIMENSION} run kill @e[type=minecraft:item,x=-20,y=75,z=-20,dx=40,dy=24,dz=40]',
        f'execute in {DIMENSION} run fill -20 76 -20 20 79 20 minecraft:dirt',
        f'execute in {DIMENSION} run fill -20 80 -20 20 96 20 minecraft:air',
        f'execute in {DIMENSION} run gamerule doDaylightCycle false',
        f'execute in {DIMENSION} run gamerule doMobSpawning false',
        f'execute in {DIMENSION} run weather clear',
        f'gamemode survival {PLAYER}',
        f'clear {PLAYER}',
        f'effect give {PLAYER} minecraft:instant_health 1 10 true',
        f'effect give {PLAYER} minecraft:saturation 1 10 true',
    ]
    if scenario == 'burrow':
        result.extend([
            f'execute in {DIMENSION} run fill 0 78 0 0 79 0 minecraft:air',
            f'execute in {DIMENSION} run setblock 0 80 0 minecraft:dirt',
            f'execute in {DIMENSION} run setblock 0 80 1 minecraft:dirt',
            f'execute in {DIMENSION} run fill -6 80 0 -6 82 0 minecraft:oak_log',
            f'execute in {DIMENSION} run fill -7 83 -1 -5 83 1 minecraft:oak_leaves[persistent=true]',
            f'give {PLAYER} minecraft:dirt 1',
            f'give {PLAYER} minecraft:wooden_sword 1',
            f'execute in {DIMENSION} run tp {PLAYER} .5 78 .5 0 0',
            f'execute in {DIMENSION} run summon minecraft:skeleton .5 80 14.5 '
            f'{{NoAI:1b,PersistenceRequired:1b,Tags:["{TAG}"]}}',
        ])
    else:
        # Freeze only setup and the paired read-only profile comparison. A fixed
        # release operation then restores normal AI before native fighting.
        result.extend([
            f'execute in {DIMENSION} run tp {PLAYER} .5 80 .5 0 0',
            f'execute in {DIMENSION} run summon minecraft:zombie .5 80 -4.5 '
            f'{{NoAI:1b,PersistenceRequired:1b,Tags:["{TAG}"]}}',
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

    def native_player():
        state = host.control({'action': 'player', 'world': WORLD, 'player': PLAYER})
        if not state.get('online') or state.get('position', {}).get('world_uuid') != world_id:
            raise RuntimeError('Fixture actor left its verified private world')
        return state

    def dispatch(request):
        action = request.get('action')
        if action == 'setup':
            scenario = request.get('scenario')
            native_player()
            host.control({'action': 'fixture-time', 'world': WORLD, 'time': 18000})
            for command in commands(scenario):
                host.send(command)
            # Freeze the final assigned clock after doDaylightCycle=false has
            # actually been dispatched; the earlier setup may advance ticks.
            clock = host.control({'action': 'fixture-time', 'world': WORLD, 'time': 18000})
            if clock.get('time_of_day') != 18000 or clock.get('daylight_cycle') is not False:
                raise RuntimeError('Frozen native night clock did not verify')
            time.sleep(.25)
            state = native_player()
            report['setup_commands'].append(dict(scenario=scenario, commands=commands(scenario),
                                                time_of_day=18000, native_player=state, at=time.time()))
            return {'ok': True, 'native': state, 'world_uuid': world_id}
        if action == 'release-zombie':
            native_player()
            command = f'execute in {DIMENSION} run data merge entity @e[type=minecraft:zombie,tag={TAG},limit=1] {{NoAI:0b}}'
            host.send(command)
            report['setup_commands'].append(dict(action='release-zombie', commands=[command], at=time.time()))
            return {'ok': True, 'released': True, 'native': native_player()}
        if action == 'inspect':
            return {'ok': True, 'native': native_player()}
        raise ValueError('Unknown fixed private request')

    try:
        host.arm_deadline()
        host.prepare()
        realm = host.control({'action': 'create', 'world': WORLD, 'terrain': 'flat', 'seed': 20261130})
        world_id = realm['world_uuid']
        host.control({'action': 'admit', 'world': WORLD, 'player': PLAYER})
        report['world_uuid'] = world_id
        report['fixture_pid'] = host.process.pid
        actor = subprocess.Popen(['node', str(ROOT / 'scripts/verify_pilot_aggression.cjs'),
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
            raise RuntimeError('Native aggression checks did not complete; inspect actor report')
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
    parser.add_argument('--output', default='logs/pilot-aggression-native')
    parser.add_argument('--duration', type=int, default=240)
    args = parser.parse_args()
    if not 120 <= args.duration <= 240:
        parser.error('Duration must be 120–240 seconds')
    if not args.run:
        print(json.dumps(dict(fixture_only=True, world=WORLD, port=25571, heap_mib=512,
                              duration=args.duration, scenarios=sorted(SCENARIOS), production_commands=False)))
    else:
        run(ROOT / args.output, args.duration)

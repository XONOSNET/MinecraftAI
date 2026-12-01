"""Bounded private Paper checks of contact defense and a saved crater escape.

All terrain, health, mobs and resets are explicit fixture conditions. Native
actions must acquire their own results. No production command or checkpoint
operation is available. The shared fixture host retains its existing guards.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import uuid

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.pilot_fixture_host import Host, atomic_json, production_health

WORLD = 'lab_pilot_fixture_crater'
PLAYER = 'PilotTest01'
DIMENSION = 'minecraft:' + WORLD
TAG = 'pilot_crater_case'
GEOMETRY = ROOT / 'logs/pilot-crater-geometry.json'


def geometry_commands(geometry):
    if geometry.get('format') != 'saved-minecraft-block-runs-v1':
        raise ValueError('The recorded crater block-run format is required')
    bounds = geometry['bounds']
    low, high = bounds['min'], bounds['max']
    if (len(low) != 3 or len(high) != 3 or any(type(v) is not int for v in low + high) or
            any(a > b for a, b in zip(low, high)) or
            any(v < -128 or v > 128 for v in low + high) or
            (high[0]-low[0]+1)*(high[1]-low[1]+1)*(high[2]-low[2]+1) > 65000):
        raise ValueError('Recorded crater bounds exceed the fixed fixture budget')
    palette = []
    for state in geometry['palette']:
        name = state['Name']
        properties = state.get('Properties', {})
        if not re.fullmatch(r'minecraft:[a-z0-9_]+', name) or not isinstance(properties, dict):
            raise ValueError('Invalid recorded block name')
        if any(not isinstance(k, str) or not isinstance(v, str) or
               not re.fullmatch(r'[a-z0-9_]+', k) or not re.fullmatch(r'[a-z0-9_:-]+', v)
               for k, v in properties.items()):
            raise ValueError('Invalid recorded native block properties')
        suffix = '[' + ','.join(f'{k}={v}' for k, v in sorted(properties.items())) + ']' if properties else ''
        palette.append((name, name + suffix))
    if len(geometry['runs']) > 10000:
        raise ValueError('Too many recorded terrain runs')
    solid, final = [], []
    for row in geometry['runs']:
        if len(row) != 5 or any(type(v) is not int for v in row):
            raise ValueError('Invalid recorded terrain run')
        y, z, x0, x1, index = row
        if not (low[0] <= x0 <= x1 <= high[0] and low[1] <= y <= high[1] and
                low[2] <= z <= high[2] and 0 <= index < len(palette)):
            raise ValueError('Recorded terrain run is outside its scope')
        name, state = palette[index]
        command = (f'execute in {DIMENSION} run setblock {x0} {y} {z} {state}' if x0 == x1 else
                   f'execute in {DIMENSION} run fill {x0} {y} {z} {x1} {y} {z} {state}')
        # Establish support before plants, fluids and falling blocks. This does
        # not replace any source cell with an invented ramp or safety barrier.
        delayed = (name in ('minecraft:air', 'minecraft:water', 'minecraft:lava',
                           'minecraft:sand', 'minecraft:red_sand', 'minecraft:gravel') or
                   any(token in name for token in ('grass', 'fern', 'flower', 'leaves', 'vine')))
        (final if delayed else solid).append(command)
    return solid + final


def setup_commands(scenario, geometry):
    if scenario not in ('contact', 'crater'):
        raise ValueError('Unknown fixed crater scenario')
    commands = [
        f'gamemode spectator {PLAYER}',
        f'execute in {DIMENSION} run tp {PLAYER} .5 110 .5 0 0',
        f'execute in {DIMENSION} run forceload add -48 -80 16 16',
        f'execute in {DIMENSION} run kill @e[tag={TAG}]',
        f'execute in {DIMENSION} run kill @e[type=minecraft:item,x=-48,y=40,z=-80,dx=64,dy=72,dz=96]',
        f'execute in {DIMENSION} run gamerule doDaylightCycle false',
        f'execute in {DIMENSION} run gamerule doMobSpawning false',
        f'execute in {DIMENSION} run gamerule naturalRegeneration false',
        f'execute in {DIMENSION} run gamerule randomTickSpeed 0',
        f'execute in {DIMENSION} run weather clear',
        f'clear {PLAYER}',
        f'effect give {PLAYER} minecraft:instant_health 1 10 true',
        f'effect give {PLAYER} minecraft:saturation 1 10 true',
    ]
    if scenario == 'contact':
        commands.extend([
            f'execute in {DIMENSION} run fill -12 76 -16 12 79 12 minecraft:stone',
            f'execute in {DIMENSION} run fill -12 80 -16 12 96 12 minecraft:air',
            f'execute in {DIMENSION} run fill -1 80 -12 -1 82 1 minecraft:stone',
            f'execute in {DIMENSION} run fill 1 80 -12 1 82 1 minecraft:stone',
            f'execute in {DIMENSION} run fill 0 80 1 0 82 1 minecraft:stone',
            f'execute in {DIMENSION} run tp {PLAYER} .5 80 .5 180 0',
            f'execute in {DIMENSION} run summon minecraft:zombie .5 80 -1.5 '
            f'{{NoAI:1b,IsBaby:0b,CanPickUpLoot:0b,PersistenceRequired:1b,HandItems:[{{}},{{}}],'
            f'ArmorItems:[{{}},{{}},{{}},{{}}],Tags:["{TAG}"]}}',
        ])
    else:
        commands.extend(geometry_commands(geometry))
        landing = geometry['observed_landing']
        if landing != [-16, 54, -48]:
            raise ValueError('This proof has a fixed archived crater landing')
        commands.append(f'execute in {DIMENSION} run tp {PLAYER} -16 54 -48 180 0')
    commands.extend([f'gamemode survival {PLAYER}', f'effect clear {PLAYER} minecraft:instant_health',
                     f'effect clear {PLAYER} minecraft:saturation'])
    return commands


def run(output, duration):
    output = output.resolve()
    if not output.is_relative_to((ROOT / 'logs').resolve()):
        raise ValueError('Native proof must remain under ignored logs')
    output.mkdir(parents=True, exist_ok=True)
    geometry_bytes = GEOMETRY.read_bytes()
    geometry = json.loads(geometry_bytes)
    geometry_commands(geometry)
    atomic_json(output / 'geometry.json', geometry)
    host = Host(output / 'host.json', duration)
    actor = None
    channel = output / ('channel-' + uuid.uuid4().hex)
    channel.mkdir()
    report = dict(complete=False, fixture_only=True, world=WORLD, player=PLAYER,
                  started_at=time.time(), setup_is_autonomous_achievement=False, production_commands=False,
                  geometry_sha256=hashlib.sha256(geometry_bytes).hexdigest(), geometry_source=str(GEOMETRY),
                  controlled_conditions=dict(naturalRegeneration=False, randomTickSpeed=0,
                                             daylight_cycle=False, natural_mob_spawning=False), setup_commands=[])
    world_id = None

    def native_player():
        value = host.control({'action': 'player', 'world': WORLD, 'player': PLAYER})
        if not value.get('online') or value.get('position', {}).get('world_uuid') != world_id:
            raise RuntimeError('Fixture player left its exact owned private world')
        return value

    def dispatch(request):
        action = request.get('action')
        if action == 'setup':
            scenario = request.get('scenario')
            native_player()
            commands = setup_commands(scenario, geometry)
            for index, command in enumerate(commands):
                host.send(command)
                if index and index % 500 == 0:
                    report['production_last'] = production_health(host.production_pid)
            clock = host.control({'action': 'fixture-time', 'world': WORLD, 'time': 18000})
            if clock.get('time_of_day') != 18000 or clock.get('daylight_cycle') is not False:
                raise RuntimeError('The fixed private night clock did not verify')
            time.sleep(.25)
            state = native_player()
            command_file = output / ('setup-' + scenario + '.json')
            atomic_json(command_file, commands)
            report['setup_commands'].append(dict(scenario=scenario, command_count=len(commands),
                                                commands_file=str(command_file), native=state, at=time.time()))
            return {'ok': True, 'native': state, 'world_uuid': world_id}
        if action == 'release-contact':
            native_player()
            commands = [f'effect clear {PLAYER} minecraft:instant_health',
                        f'damage {PLAYER} 12 minecraft:generic']
            for command in commands:
                host.send(command)
            damaged = native_player()
            if abs(damaged['health'] - 8) > .01:
                raise RuntimeError('The native eight-health start did not verify')
            time.sleep(.65)  # Existing generic-damage immunity expires frozen.
            before = native_player()
            if abs(before['health'] - 8) > .01:
                raise RuntimeError('Fixture health changed before ordinary mob release')
            release = f'execute in {DIMENSION} run data merge entity @e[type=minecraft:zombie,tag={TAG},limit=1] {{NoAI:0b}}'
            host.send(release)
            report['setup_commands'].append(dict(action=action, commands=commands + [release],
                                                damaged=damaged, before_release=before, at=time.time()))
            return {'ok': True, 'native': before, 'released': True}
        if action == 'inspect':
            return {'ok': True, 'native': native_player()}
        raise ValueError('Unknown fixed private crater request')

    try:
        host.arm_deadline()
        host.prepare()
        realm = host.control({'action': 'create', 'world': WORLD, 'terrain': 'flat', 'seed': 20261130})
        world_id = realm['world_uuid']
        host.control({'action': 'admit', 'world': WORLD, 'player': PLAYER})
        report.update(world_uuid=world_id, fixture_pid=host.process.pid)
        actor = subprocess.Popen(['node', str(ROOT / 'scripts/verify_pilot_crater.cjs'), str(output), str(channel)],
                                 cwd=ROOT, stdout=(output / 'actor.log').open('w'), stderr=subprocess.STDOUT,
                                 creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        next_health, seen = 0, set()
        while actor.poll() is None:
            if host.stop_event.is_set() or time.monotonic() >= host.deadline:
                raise RuntimeError('Private crater fixture reached its bounded stop condition')
            if time.monotonic() >= next_health:
                next_health = time.monotonic() + 5
                report['production_last'] = production_health(host.production_pid)
            for request_path in sorted(channel.glob('*.request.json')):
                request = json.loads(request_path.read_text())
                key = request.get('id')
                if not isinstance(key, str) or not re.fullmatch(r'[0-9a-f]{32}', key):
                    raise ValueError('Invalid private fixture ticket')
                if key in seen:
                    continue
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
            raise RuntimeError('Native crater proof did not complete; inspect the actor report')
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
    parser.add_argument('--output', default='logs/pilot-crater-native')
    parser.add_argument('--duration', type=int, default=480)
    args = parser.parse_args()
    if not 300 <= args.duration <= 480:
        parser.error('Duration must be 300–480 seconds')
    if not args.run:
        print(json.dumps(dict(fixture_only=True, world=WORLD, port=25571, heap_mib=512, duration=args.duration,
                              scenarios=['eight-health-contact', 'recorded-crater'], production_commands=False)))
    else:
        run(ROOT / args.output, args.duration)

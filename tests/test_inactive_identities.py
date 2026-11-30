"""Reducing the live roster must not delete identities or their behavior rules."""
import json
import sqlite3

from lab.behavior import BehaviorRules
from lab.identities import Identities


def test_restart_with_four_preserves_eight_identities_and_inactive_overrides(tmp_path):
    database=tmp_path/'identities.sqlite'
    db=sqlite3.connect(database)
    db.execute('CREATE TABLE episodes(agent TEXT,success INT)')
    eight=Identities(db,8)
    eight.record('LabAI5','death','fixture-death')
    eight.record('LabAI6','spawn','fixture-spawn')
    original={name:eight.get(name) for name in eight.known_names()}
    path=tmp_path/'behavior.json'
    config={'version':1,'global':{},'bots':{
        'LabAI5':{'aim_pitch_deg_per_sec':165,'walk_yaw_deg_per_sec':510},
        'LabAI6':{'aim_pitch_deg_per_sec':195,'walk_yaw_deg_per_sec':570}}}
    path.write_text(json.dumps(config),encoding='utf-8')
    content=path.read_bytes()
    before=BehaviorRules(path,eight.known_names()).snapshot()
    db.close()

    db=sqlite3.connect(database)
    four=Identities(db,4)
    try:
        assert four.known_names()==[f'LabAI{i}' for i in range(8)]
        assert {name:four.get(name) for name in four.known_names()}==original
        after=BehaviorRules(path,four.known_names()).snapshot()
        assert after==before
        assert after['revision']==before['revision']
        assert after['config']['bots']==config['bots']
        assert path.read_bytes()==content
    finally:db.close()


def test_fresh_four_bot_install_only_knows_its_registered_identities():
    db=sqlite3.connect(':memory:')
    try:
        db.execute('CREATE TABLE episodes(agent TEXT,success INT)')
        assert Identities(db,4).known_names()==[f'LabAI{i}' for i in range(4)]
    finally:db.close()

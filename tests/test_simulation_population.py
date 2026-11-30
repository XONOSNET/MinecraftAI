"""Safety conditions for a saved population reduction, without starting services."""
import copy
import time

import pytest

from scripts.set_simulation_population import fresh, population, protected_pause


def test_population_preserves_other_configuration_and_rejects_invalid_counts():
    original = {'count': 8, 'episodes_per_agent': 3}
    assert population(original, 4) == {'count': 4, 'episodes_per_agent': 3}
    assert original['count'] == 8
    for count in [True, 0, 11, 4.5, '4', None]:
        with pytest.raises(ValueError):
            population(original, count)


def test_population_readiness_does_not_hide_an_unexpected_inactive_bot():
    now = time.time()
    state = {'agents': {f'LabAI{i}': {'connected': True, 'last_seen': now} for i in range(5)}}
    assert fresh(state) == {f'LabAI{i}' for i in range(5)}
    state['agents']['LabAI4']['last_seen'] = now - 30
    assert fresh(state) == {f'LabAI{i}' for i in range(4)}
    state['agents']['HomeAI01'] = {'connected': True, 'last_seen': now}
    assert len(fresh(state)) == 4


def test_resume_refuses_a_new_human_pause_or_changed_learning_intent():
    options = {'mission': 'first_night', 'night_level': 3}
    original = {'world_learning': {'phase': 'paused', 'phase_at': 100, 'enabled': False,
                                  'restore_pending': False, 'options': options},
                'server': {'ready': True, 'busy': False, 'desired_running': True, 'error': None},
                'mode': 'paused', 'curriculum': {'enabled': False}}
    assert protected_pause(original, 100, options)
    for section, field, value in [('world_learning', 'phase_at', 101),
                                  ('world_learning', 'restore_pending', True),
                                  ('world_learning', 'enabled', True),
                                  ('world_learning', 'options', {'mission': 'other'}),
                                  ('curriculum', 'enabled', True),
                                  ('server', 'desired_running', False),
                                  ('server', 'ready', False), ('server', 'busy', True),
                                  ('server', 'error', 'save failed')]:
        changed = copy.deepcopy(original)
        changed[section][field] = value
        assert not protected_pause(changed, 100, options), (section, field)
    changed = copy.deepcopy(original)
    changed['mode'] = 'teacher'
    assert not protected_pause(changed, 100, options)
    # The in-memory world stop retains its prior mode until the backend reload.
    # A later manual mode switch must be caught before saving/stopping Paper.
    original['mode'] = 'evaluate'
    assert protected_pause(original, 100, options, 'evaluate')
    original['mode'] = 'teacher'
    assert not protected_pause(original, 100, options, 'evaluate')

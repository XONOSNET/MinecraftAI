# Simulation population changes

`config/agents.json` controls the active startup population. Both the controller
and backend read it at startup. Merely kicking bots or restarting only the
controller leaves the scheduler expecting the old population. A smaller active
population must start a fresh matched comparison; do not score four against
an eight-bot reference.

All persisted identities remain registered when the active count decreases.
Names, serials, life events and per-bot behavior overrides for inactive bots
are preserved. Active count four runs LabAI0–LabAI3 and leaves LabAI4–LabAI7
offline. HomeAI01 is independent of this count and keeps its continuing world.

The bounded saved-restart operation defaults to waiting for a completed
comparison:

```powershell
.venv/Scripts/python.exe -m scripts.set_simulation_population --run --count 4 --after-round 596
```

For an operator-requested reduction that should interrupt the unfinished
comparison, explicitly add `--protected-now`. This discards that comparison as
a result, waits for unvalidated models to be restored, and starts a new
comparison after the roster change. It never promotes interrupted evidence.
Without `--run`, the command is read-only. Reports stay under ignored logs.

The operation preserves lesson/site/difficulty options, checks model and
optimizer fingerprints, protected checkpoint bytes, saved replay and all eight
existing identities. Minecraft must complete its ordinary world save and exit;
it is never force-killed. Only the owned backend and controller are then
replaced. The count file is changed after shutdown, not during an active run.
The existing LAN proxy and optional pilot service are independently owned.

A human pause, shutdown, changed sources or settings cancels the operation.
The launcher respects a new shutdown marker, and resume requires the same
protected pause timestamp. Startup verifies the expected active bots and
rejects unexpected inactive bots before starting learning. A fresh comparison
must report the intended controller revision and increasing elapsed time.
Failures after shutdown leave a report and a protected paused state for review.

This reduces bot activity and the chunks/entities they require; it does not
promise that Java immediately releases its previously committed heap. Check
actual RAM after restoration and ordinary play before adding more workload.

## Applied on November 30, 2026

The operator requested fewer simulation bots. The unfinished round 596 was
explicitly discarded as comparison evidence, protected restoration completed,
and Paper performed a normal saved shutdown. The verified startup has four
active identities, LabAI0–LabAI3, all reporting controller
`a7977a56e420af58`. Round 597 is a new progressing four-bot baseline under the
same Night 3/site/scenario/size options. LabAI4–LabAI7 remain registered but
offline. All eight durable names, serials and behavior overrides were retained.

`logs/population-four-20261130.json` records verified model/optimizer payloads,
protected checkpoint bytes, demonstrations, fresh telemetry and progressing
automatic learning. The new Paper PID is 132876; this operation required a
server/backend restart because the population is loaded at startup. The LAN
proxy was left running. HomeAI01 was separately reloaded and resumed with its
original world, identity and risk settings after its burrow correction.

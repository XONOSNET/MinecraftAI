# Persistent pilot evidence

November 25–26, 2026. This is controller-assisted continuing-life engineering,
not a learned-policy improvement result. The eight production learners remain
independent. Operational instructions and acceptance criteria are in
[persistent-pilot.md](persistent-pilot.md).

## Production baseline and isolation

The November 26 12:48 CST snapshot found Paper PID 143464 ready, all eight
production heartbeats younger than half a second, all eight trial reports on
controller `f399d8a9ddeca0fd`, comparison 569 in baseline, no pending model
restore, and comparison 568 retained. Automatic options were first-night,
Night 3, scenario 0, size 128, prepared and auto-progress enabled. System RAM
was 79.7%; F: had about 171 GiB free. No competing rollout/pilot worker was
found. The older November 25 snapshot and its scenario 2 are historical;
the deployment must preserve the actual boundary's current options.

All destructive checks used a separate cached Paper JVM, loopback 25571/8102,
512 MiB heap and one server CPU. Fixture worlds and actors were explicitly
named, with server-confirmed setup records. Houses, items and animal placement
in lifecycle fixtures are supplied conditions, not autonomous achievements.
The persistent production realm has no fixture supplies or reset operations.

The first 83.5% RAM preflight veto occurred before Java launched and was
retained. The fixture capacity budget was then explicitly fixed at RAM below
84% plus five GiB actually available, with an unchanged 89% running stop gate.
The prior idle fixture host stopped itself across a production restoration;
its report confirms JVM exit, closed Minecraft port and removed temporary
worlds. No production command was used by a native fixture.

## Native lifecycle checks

`logs/persistent-pilot-native-v8/report.json` completed all nine core checks:

| Check | Physical/server evidence |
| --- | --- |
| Disconnect/reconnect | Same world/player UUID, owned plot and unfinished intention |
| Controller restart | Reopened durable state and retained actual position/inventory |
| Stop during pending spawn inspection | Late acknowledgement did not reactivate the stopped resident |
| Private Paper process restart | Same world, home and one deposited chest item survived |
| Production-style global time command | Owned realm cancelled the command; native cancellation event and clock verified |
| Valid-bed death, then interrupted recovery | Native unforced bed registration, empty actual respawn inventory, retained recovery requirement, physical home arrival |
| Missing roof block | Actual replacement and one real plank consumed: 16 to 15 |
| Destroyed-bed death | Realm-spawn fallback, retained home, legitimate old-drop pickup, checked home return |
| Missing door and bed | Real axe/door crafting, sheep harvesting, replacement bed and native respawn confirmation |

The original complete core block used JAR
`96ce5c9cd0c0858d1d0f706736ab5df57df5955625d1bdde321ab316a758807e`.
Later fixture preparation provides four meals so an unrelated food target
cannot preempt the missing-wool test. That fixture-only change is recorded in
the setup output; it changes neither production supplies nor difficulty.

Failed or incomplete attempts remain separate:

| Evidence | Outcome and correction |
| --- | --- |
| Initial native setup | Extra memory precondition veto; no actor/world released |
| Core v2 | Native identity check refused a nonexistent Mineflayer `bot.uuid`; use authenticated protocol UUID |
| Core v3/v4 | Fixture preparation record overwritten by old controller's shutdown save; seed claims only after shutdown |
| Core v5 | Restart/storage checks passed; safe adjacent respawn location was mistaken for the bed block; now verify native BED event plus both real bed halves |
| Earlier resource layout | A supplied tree occupied realm spawn; relocated grid and verified spawn/headroom before admission |
| Core v6 | Nested native death event was mistaken for command acknowledgement; separate native-event and reply channels; fix stale telemetry getter |
| Core v7 | Legitimate pickup of older death drops violated an assumed empty inventory; record actual inventory and keep the separate verified empty-respawn case |
| Bounds v1/v2 | Fourth-meal preparation was not reliably acknowledged; explicit fixture supply now meets the prepared target |
| Bounds v3 | Blocked-entry cover passed. Wool stopped at 180 active seconds but another resource search prevented physical fallback; add durable fallback priority |
| Bounds v4 | Optimistic raw crafting did not produce the prepared axe; use existing server-authoritative crafting and read back the real output |
| Bounds v5 | Diagnosed wool repair was lost when home chunks unloaded; only 20.569 active search seconds accumulated before unrelated work/daytime cover interrupted it; retain the pending finite task |
| Bounds v6 | No start: the prior host had already yielded to production restoration and removed its token/worlds; host cleanup independently verified |

These are implementation and fixture diagnoses. They do not count as successful
continuing-world days or learning outcomes. Core v8's old recovery-duration
counter restarted on reconnect; current duration uses the original death
timestamp while keeping the independent navigation deadline unchanged.

The completed `logs/persistent-pilot-bounds-v7/report.json` then passed both
fresh bounded cases on the corrected policy. Blocked home access produced
verified dry, sealed temporary cover in 34.506 seconds while leaving the
unowned cobblestone obstruction intact. Missing wool retained its diagnosed
task after home chunks unloaded, deferred after **180.208 active seconds**, and
reached physically verified temporary shelter after **184.243 wall seconds**.
Health and food remained 20; no wool, replacement livestock or rescue was
supplied. Both fixture actors disconnected and their worlds unloaded/retired;
the host subsequently verified JVM/port/world cleanup.

The final fixture JAR is
`1253888223e631d18b7a6630766a74aae30f81b8c6b76b960f22dcaec6563f9c`.
This includes the explicit four-meal prepared loadout. Newer report files
include the exact pilot source fingerprints and shared controller revision.

`logs/persistent-pilot-native-final/report.json` repeated **all nine checks
successfully on the final policy** on November 26. Its stop race additionally
injected a rejected, obsolete spawn readback after a new connection became
ready; the stale failure could not disconnect the new session. The fixture
reported cleanup verified, and `logs/pilot-fixture-host-final.json` separately
verified the private JVM exited, its port closed, and temporary worlds were
removed before production installation.

## Unseeded natural-terrain acquisition

`logs/persistent-pilot-acquisition/report.json`: fixed seed 20261125,
`PilotTest04`, a fresh NORMAL terrain world, genuinely empty admission
inventory, zero supplied items/buildings, and a ten-minute work budget
(607.181 seconds including setup/cleanup). Mob spawning was disabled only in
this diagnostic fixture; it is not a hostile survival demonstration.

The bot selected a natural plot, harvested wood, placed a real workbench,
crafted wooden and stone tools and doors, mined at least 16 cobblestone,
smelted charcoal and made a torch kit. Samples observed 12 carried torches.
Floor and wall construction began. There were zero observed deaths and zero
rescues. At the budget boundary the enclosure was still incomplete and the
bot had entered emergency-cover work as night approached. That unfinished
fallback is not credited as verified shelter. Cleanup verified actor removal,
world unload/retirement and later private-host world deletion.

This establishes a real acquisition/construction path; it does not establish
an autonomously completed home or seven-day survival.

## Reproduction

Release checks passed: **877 JavaScript tests** with
`node --test --test-concurrency=2 tests/*.test.js`, and **577 Python tests** with
`.venv/Scripts/python.exe -m pytest -q`. The JavaScript concurrency limit bounds
test resource use; the complete project test set ran. Java 21 compilation and
dashboard script syntax also passed. These code checks are separate from
native outcomes and the continuing-world demonstration.

Build with `scripts/Build-PilotPlugin.ps1`. Launch the bounded host, read its
ignored descriptor's token-file path into `PILOT_FIXTURE_TOKEN_FILE`, then run
one verifier at a time:

```powershell
.venv/Scripts/python.exe -u -m scripts.pilot_fixture_host --run --duration 1800 --output logs/pilot-fixture-host.json
node scripts/verify_persistent_pilot_native.cjs logs/persistent-pilot-native
node scripts/verify_persistent_pilot_bounds.cjs logs/persistent-pilot-bounds
node scripts/verify_persistent_pilot_acquisition.cjs logs/persistent-pilot-acquisition
```

Use unused fixture names/suffixes for another block. The host's absolute limit
and production restore/memory guard may interrupt a block; record it as such.
Each verifier reports its own cleanup; the host separately verifies JVM/port
and temporary-world cleanup. Source fingerprints accompany the newer blocks.
Worlds, detailed logs, state files and JARs remain local.

## Continuing-world status

The protected installer is inert without explicit `--run` and
frozen source/artifact arguments. Optional `--prepare-world` creates or reuses
only the owned natural realm while production is protected and paused, before
resuming its fresh comparison. A preparation veto leaves production resumed
and reports the pilot as unprepared. It never admits or supplies a resident.

At 16:08 CST the user explicitly paused learning for this installation and
authorized necessary shutdowns. The verified pause was round 570,
`phase_at=1795730834.9760773`, disabled with no pending restore, healthy Paper
143464 and eight fresh bots. `--authorized-paused-phase-at` may use that exact
authorized window instead of waiting for another comparison. It does not issue
a redundant pause or accept a later, unrelated pause. All checkpoint/optimizer,
replay, identity, settings, LAN and restart verification still applies.

After verified installation, explicit pilot enablement starts `HomeAI01` and
the bounded read-only observer. Record actual observed ticks, interruptions,
physical goals, deaths, stalls and known interventions. Target 168,000 ticks;
do not count native bed calendar skips or disconnected intervals as elapsed
days. A full hostile continuing-world demonstration and its remaining limits
must be reported separately from fixtures and code tests.

Installation completed in the user-authorized paused window. The first
preflight cancelled before shutdown because PowerShell rounded the unquoted
pause timestamp; quoting the exact value passed the unchanged guard. The
verified rollout report is `logs/persistent-pilot-rollout.json`: checkpoint
tensors/optimizer/metadata, protected checkpoint bytes, replay, identities,
settings/options and the independent LAN proxy were unchanged. Paper changed
from PID 143464 to 134364 for the required plugin restart. Eight fresh bots
reported `f399d8a9ddeca0fd`; automatic learning resumed in progressing comparison
571 with the same Night 3/scenario 0/size 128/prepared/auto-progress options.

The natural realm was prepared **while production was paused**, in one bounded
creation attempt (about 1.6 seconds of broker time), with no actor admitted and
no items/buildings supplied. This kept world generation out of an active
comparison. Realm UUID: `8e07621d-5eba-498a-97b5-e5f77691066b`.

Initial pilot startup then exposed a transport issue: current Node fetch
ignored an explicit Host override and the narrow health endpoint correctly
returned 404. A direct `http://localhost:8000/fixture/health` URL returned 200.
The fix uses that actual authority, with a real HTTP-server regression rather
than a mocked header assumption. Only the pilot Node process restarted;
production Paper and bots stayed running. The startup timeout is retained in
`logs/persistent-pilot-milestone-startup-failed.json`; the verified recovered
state is `logs/persistent-pilot-milestone.json`.

By 16:24 CST `HomeAI01` was active with health/food 20, establishing its home,
and about **0.122 connected observed Minecraft days** recorded. No death,
rescue or completed home was claimed at that early checkpoint. The independent
four-hour read-only observer is running in
`logs/persistent-pilot-seven-days/`, targeting seven actual connected days. It
checks that the same world UUID remains in use. **At that checkpoint the seven-day
demonstration was incomplete.** Bed calendar skips, disconnected time, fixture supplies
and earlier test worlds are not counted toward it.

Next decision: use that continuing-world record to verify a genuinely acquired
usable home and identify the first recurring failure that prevents maintenance
or recovery. Do not infer long-term competence or neural improvement from the
prepared-fixture passes.

## Continuing-world result and burrow recovery correction, November 26

The bounded observer subsequently reached **7.003833 connected observed days**
in 8405.416 seconds. It retained the original world and identity, with zero
deaths, zero rescues and two observed connection interruptions. This did **not**
meet the useful-life acceptance goal: no usable home or completed goal existed.
Of 8463 active seconds, about 8202 were shelter watch. Clock survival alone is
not a successful autonomous-home demonstration.

Live inspection identified the recurring controller failure. The same normal
spiders stayed near the shaft; every visible spider within twelve blocks vetoed
departure even during daylight. Their native attack flag was clear, and loaded
body cells had sky light 12–13. A second defect prevented protected table/tool
preparation before the torch lesson milestone, despite the resident carrying
31 logs, seven planks, four sticks and a wooden axe.

The pilot now observes native spider disposition without hiding entities from
perception or collision checks. The opt-in requires a tracked 1.21.4 spawn and
versioned default metadata, no attack flag, clear weather, time 2000–10000,
loaded bright body cells and 4.5-block exposure clearance. Unknown observations,
close/attacking spiders, cave spiders and other hostiles retain the old guards.
Native metadata defaults and brightness were checked against the local exact
Paper 1.21.4 JAR (`9cd431f4b77d66a3bd565c01720dae617843684a363c4d9ad2eab590f8450819`).
Sampling stays inside the spider's 0.9-block body: the live wall-clinging spiders
touched a ceiling at y=72, and sampling exactly the top face initially mistook
that boundary for occupied solid terrain. A regression covers that actual pose.

A separate pilot-only bootstrap uses real recipes and a revalidated capped
pocket to install a workbench and craft a wooden pickaxe before the torch
milestone. It preserves the interrupted task, grants no milestones, persists
placement intent and backs off after 60 seconds or eight actions. Exit checks
still run first.

Reproduce the bounded private check with:

```powershell
.venv/Scripts/python.exe -m scripts.verify_pilot_burrow_recovery --run --duration 600 --output logs/pilot-burrow-recovery-native
```

The completed `logs/pilot-burrow-recovery-native-v6/owner-report.json` records six
passing native checks: matched old-helper refusal versus real opt-in exit and
log pickup (4.043-second exit, health 20); sealed cover at night; close-spider
refusal; cave-spider refusal; a native aggressive spider established at night
and frozen with its attack flag still set in daylight; and real table/pick
crafting followed by a successful exit. Geometry, starting supplies and test mobs
are explicitly supplied fixture conditions, not autonomous acquisition. The
512 MiB private JVM exited, its port closed and its disposable worlds were removed.

Earlier attempts remain local and separate: v1 omitted the task runtime in its
resumption harness; v2 could not establish native rain in the custom realm;
v3's floating log obstructed its pickup stance; v4 lost a file-channel response
to a Windows sharing violation; v5 did not establish the requested native
aggressive state. These are incomplete attempts. The final channel uses immutable
per-ticket files, and the final hostile control establishes real aggression
before changing to daylight. Rain refusal is unit-tested, not claimed as a
completed native rain scenario.

Verification: **925 JavaScript tests and 630 Python tests passed**. Reloading only
the resident preserved Paper PID **119540**, eight fresh production bots on
`f399d8a9ddeca0fd`, automatic learning and checkpoint file hashes. Production
does not enable the new spider observation. The live resident made its real
table and pick, left the original shaft and increased carried logs from **31 to
36**, remaining at health 20. It then sought a different refuge when a zombie
villager approached; that genuine encounter was retained. Subsequent departure
and longer home-building progress must be assessed separately. These are
controller recovery changes, not learned neural improvement.

The shoulder camera is now active for Xonosnet. The earlier verifier failure was
an incorrect effect registry key; `NightVision` fixes it. The fresh native
`logs/pilot-camera-native-recheck.json` confirms an attached display camera in
air, native viewer night vision, observer cleanup and unchanged production.

### Natural follow-through after the correction

The same resident left its second refuge at world time 2064, then resumed physical
travel and additional wood collection. Further departures and real gathering
are recorded in `logs/pilot-burrow-follow-through.jsonl`; the direct witnesses are
collected separately in `logs/pilot-burrow-follow-through-verification.json`.
This establishes repeated departure and useful work, not completed housing.
The native block used time 6000, a nine-block calm start and a 3.5-block close
control; later ceiling-contact and final clearance/window boundaries have focused
regressions and live observations. These are development checks, not a frozen
learning benchmark.

The bot eventually carried **41 logs**, but died to a spider at 22:07:14 CST
while returning through hostile terrain. Its actual spawn inventory was empty.
It died to another spider at 22:07:33, again respawning empty-handed at the same
realm spawn. After that death it built physically verified temporary cover in
**10.802 seconds**, retained home knowledge and resumed a useful recovery state.
No player teleport, item grant, mob removal, terrain reset or restored inventory
was used. The two deaths and dropped resources remain consequences in this world.

This separates the corrected daylight-spider deadlock from an unresolved hostile
encounter/cover-routing weakness. Later shelter waits explicitly identified a
visible skeleton and creeper; those real threats were not disabled. A complete
home and reliable long-term survival are still unproven. The next justified
controller study is to reproduce a fatal cover approach or premature departure
under a real attacker, using these traces, before changing combat difficulty or
equipment support. The seven-day clock result must not be relabeled a successful
home-maintenance run.

### Close-spider provocation correction

The follow-through also exposed a distinct selection defect: treating failed
exit clearance as hostility could make the generic defense path target a calm
spider nearby. A focused regression reproduces the old attack request. The
pilot now exposes separate calm-disposition and safe-exit observations; combat
selection and opening defense do not provoke a verified calm spider, while its
physical occupancy and the close departure refusal remain intact. Dry,
noncolliding grass is valid loaded body space; wet, hazardous, unknown or solid
cells cannot establish calm disposition.

The completed `logs/pilot-burrow-recovery-native-v7/owner-report.json` records all
seven native checks passing. Its added matched close-spider control confirmed a
real legacy attack and native health reduction, followed by zero attack requests
and unchanged mob health with the correction. The earlier night/close/cave/
aggressive refusal and real craft/exit checks still passed. The test mob's NoAI
setting isolates target provocation; it is not evidence of winning an actual
fight. Cleanup again verified the owned JVM, port and disposable worlds gone.
**937 JavaScript tests and 630 Python tests passed**, with focused follow-up
coverage for the final optional-hook compatibility guards. The two natural
deaths remain recorded; this controlled reproduction does not by itself prove
that both deaths were caused by provocation.

Final live check after that correction: the resident remained connected in the
same world, with **four deaths and three physically verified recoveries** recorded
overall. It was sealed for the night at roughly **0.33 health / 17 food**, and
the home was still unusable. This is a materially fragile pilot, not a completed
survival milestone. The specific deadlock, tool bootstrap and unnecessary attack
selection are fixed; broader encounter escape and sustained home construction
remain unproven. Paper 119540, eight fresh production bots on `f399d8a9ddeca0fd`,
their active automatic comparison and checkpoint hashes were preserved during
the pilot-only reload. The checkout's next-load controller fingerprint is
`8a5166763fce10b0`; no production bot reload is queued by this work.

### Post-death stale burrow operation

The next natural death exposed a separate lifecycle defect. At the first
read-only snapshot after death five, HomeAI01 was healthy with an empty native
inventory at realm spawn `[-16,69,-48]`, while the restored operation still
targeted the old sealing shaft at `[-28,72,-72]`, about 27 blocks away. The
burrow interrupt ran before the death-recovery priority. Once its physical
progress deadline expired, deferral changed the displayed phase to `gather`
without removing the remote operation. The snapshot already counted 264 stalls;
these were repeated retries of one stale operation, not 264 independent tasks.
The storm also overflowed the bounded event history. Raw evidence remains local
at `logs/pilot-gather-stall-before.json`.

The resident now snapshots interrupted work at death and restores a burrow
operation only near its actual execution location. A distant respawn or reload
discards that operation durably, records why, and retains home, ownership,
interrupted intent and actual inventory. Local approach and shaft stages remain
resumable; real footing, shell, support, inventory and exit guards still decide
whether any action is allowed. This does not remove the old shaft, death drops,
or other consequences, and it does not credit recovery merely for clearing state.

Four added regressions cover death while sealing, migration of the already
stalled saved state, all seven local post-approach shaft stages, and another
death during recovery. The complete suites passed: **941 JavaScript tests and
630 Python tests**.

The private Paper verifier is reproducible with:

```powershell
.venv/Scripts/python.exe -m scripts.verify_pilot_respawn_recovery --run --duration 300 --output logs/pilot-respawn-recovery-native
```

Its home, shaft, carried stock, test log and forced death are supplied fixture
conditions, not autonomous achievements. It requires native empty inventory,
retained home and recovery across a controller reload, a physical checked home
return, no new stall count, then real log excavation and inventory pickup.
Attempt v1 stopped on an invalid extra field in the setup request; the existing
acknowledgement guard correctly refused it. Attempt v2 observed the native
respawn but a verifier predicate awaited a void promise instead of testing that
the event had arrived. Both attempts are incomplete and verified JVM, port and
world cleanup. Attempt v3 completed the full path, returning home in **7.072
seconds**, then collecting one log at health 20; cleanup also passed. The final
verifier additionally refuses unsupported bed-registration claims and audits its
allowed controller requests. These checks concern controller recovery rather
than learned policy improvement or wilderness survival success.

The final strict-verifier v4 repeated that full path: **7.611 seconds** for
checked recovery, one genuine log pickup, health 20, one test death/respawn,
one physically verified recovery and zero stalls. Its
`logs/pilot-respawn-recovery-native-v4/owner-report.json` records source hashes
and confirms owned JVM exit, closed private Minecraft port and removed fixture
worlds. The supplied home makes this a lifecycle regression, not evidence that
the resident can already build or defend its own home reliably.

Live deployment reloaded only HomeAI01's Node supervisor. Paper PID **119540**,
the dashboard, all eight fresh production bots on `f399d8a9ddeca0fd`, automatic
comparison **574** and checkpoint file hashes were unchanged. The resident's
same world and identity were retained. The new source discarded the remote
operation and built and physically verified fresh temporary cover at realm
spawn with health **20**. Recovery count advanced from three to four; death
count remained five. The saved full recovery duration was **553.006 seconds**,
including the pre-fix stalled period, rather than an autonomous seven-second
live recovery. The retry counter stopped increasing at **2645**. Follow-through
at `logs/pilot-respawn-live-followthrough.json` records a deliberate sealed
night watch, not the old repeated `gather` exception. No bot teleport, inventory
grant, mob removal or terrain reset was used. The read-only bounded observer
remains active; this correction does not establish reliable home maintenance.

### Forty-day shelter loop and local harvesting capability

The subsequent baseline was a negative result: **40.62 observed days**, 18
deaths, 17 physically verified cover recoveries, zero completed goals and no
usable home. Of 14.15 active hours, **81.89%** were shelter watches, 7.25% work
and 10.86% travel. `logs/pilot-burrow-loop-before.json` retains that snapshot.
This is not evidence of successful autonomous survival or learned improvement.

Recorded progress exposed an additional controller defect. The four-log early
axe phase routed to the unfinished home's fixed workbench position before
crafting. The pilot also reset early capability to require both the home table
and an axe, so a genuine carried axe or another workbench did not resolve the
phase. Sixteen of 50 recorded `night_bootstrap` samples already carried an axe.
Long return failures wasted work periods before another night required cover.
An observed visible skeleton about 13 blocks from a prospective exit remained
an actual threat; no ranged-exposure, night, difficulty or survival guard was
removed to make the bot appear productive.

The pilot now recognizes an actual usable axe, clears stale early-tool work,
and owns a bounded local workbench/axe pipeline during safe daylight. Its
temporary bench uses genuine carried materials, visible supported placement,
loaded dry footing, player/ownership checks and native inventory confirmation.
It never walks to the old home to prepare that axe. Deferred preparation allows
actual hand harvesting rather than the legacy four-log handoff. Workbench
intent persists as an unverified claim. Protected burrow preparation now makes
a missing axe first, then a pick, instead of letting an existing pick suppress
axe preparation. No supplies or milestones are granted.

Complete verification passed: **957 JavaScript tests and 630 Python tests**.
The single bounded native block at
`logs/pilot-tool-bootstrap-native-v1/owner-report.json` passed all **eight**
cases, preserving the night/close/cave/aggressive-spider and calm-provocation
controls. Starting with supplied raw stock and no tools, the sealed case crafted
a genuine workbench, axe and pick and then exited. Starting on the surface with
only three supplied logs, the local case placed a bench and crafted an axe in
seven actions, about **5.36 seconds**, without moving to the supplied distant
home. Actual final inventory was one axe, three planks and two sticks, health
20. Supplied fixtures are not autonomous material acquisition. Owned JVM exit,
closed private port and removed fixture worlds were verified.

Reproduce with:

```powershell
.venv/Scripts/python.exe -m scripts.verify_pilot_burrow_recovery --run --duration 360 --output logs/pilot-tool-bootstrap-native
```

### Intermittent camera lag diagnosis

The reported camera catch-up had cleared before any performance deployment.
Ordinary-play observations found **20 TPS**, roughly **22–28 ms** average server
ticks with brief **112–116 ms** peaks, and camera worker intervals near **45–54
ms**. Its lifetime maximum gap was 1.32 seconds; that does not establish the
cause of a particular reported burst. A bounded local 40-second Java Flight
Recorder capture found about 45 ms total GC pauses and entity scan/tracking
hotspots, with no evidence of a sustained server tick-rate collapse during that
window. Earlier lag coincided with terrain restoration; that original episode
was not captured, so its cause is unproven. Raw profiles remain local at
`logs/server-lag-before.jfr`, `logs/server-lag-before-stack-audit.json` and
`logs/server-lag-recovered.json`. No performance restart, world/difficulty
change, reduced cleanup or speculative server tuning was applied. A future
recurrence warrants time-correlated camera-gap and native tick/restore evidence.

The next natural round transition supplied a separate restore window without
changing the server. Six low-rate samples covered **10.6–15.5%** restoration;
one reported **15.1 TPS / 48.2 ms** mean ticks while the camera worker intervals
remained **38–56 ms** and its lifetime maximum did not increase. A second
bounded 40-second local JFR capture during that restoration recorded about
24 ms total GC pauses. These observations support restore-time server pressure
as a source of delayed camera execution, rather than a demonstrated camera
worker stall in that window. They do not establish a fix or a controlled
comparison. Evidence is at `logs/server-lag-restore-window.json` and
`logs/server-lag-restore.jfr`. No Paper/backend restart or reduced cleanup was
introduced while the user reported the original lag had cleared.

The local-tool controller was deployed by reloading only HomeAI01. Paper PID
**119540**, main controller PID **117420**, all eight fresh training heartbeats,
automatic learning and checkpoint bytes were preserved. Stopped trial rows can
omit their controller fingerprint; all available fingerprints remained
`f399d8a9ddeca0fd`, with the same main runtime process. The new source initially
found a night watch with one dirt block, health 13.33 and 19 deaths, so that
observation alone did not prove new tool preparation or home construction.
The bounded live follow-through is recorded separately at
`logs/pilot-local-tools-followthrough/`.

That first ten-minute live follow-through **did not pass** the new-tool/useful-
gathering endpoint. The resident exited at dawn and obtained one log, then was
slain by a spider after another cover exit; the death count reached 20. The
native console records the death at 06:57:53. It recovered and continued taking
cover from visible creepers and pillagers, with no usable home or new axe.
The trace does not identify which spider or prove why the exit was judged safe.
Lowering threat thresholds is not supported by this outcome.

The same trace exposed an introduced preparation regression: its settling
check could pause a moving gatherer before checking whether it had enough wood
for the recipe chain. Two reproduction tests failed on that version. The
corrected order checks actual complete recipe materials before taking movement
ownership. Zero or one log cannot pause walking; three logs can initiate real
preparation. Unfunded waiting does not consume its budget, while funded settling
still times out after 60 seconds. All **960 JavaScript tests** pass; the complete
Python suite remains **630 passed**. The first live failure remains separate
from the successful supplied-material native crafting checks.

The final native block at
`logs/pilot-tool-bootstrap-native-v3/owner-report.json` passed **all nine cases**
with source hashes matching the corrected modules. Its empty-handed moving
gatherer was grounded and physically moving at approximately 0.070 blocks/tick:
preparation returned false, requested zero motor pauses, retained forward
control, and allowed another **0.825 blocks** of real movement without granting
items or starting a retry. The funded three-log recipe, protected two-tool
recipe and all prior threat controls still passed. Private JVM, port and world
cleanup passed. V2 remains an incomplete verifier attempt: one walking call
only aligned the bot, so the movement precondition never became true; its
cleanup passed, and V3 used repeated native walking supervision.

The correction was deployed by another pilot-supervisor-only reload; Paper,
the main eight-bot runtime, automatic learning and checkpoint bytes remained
unchanged. A fresh read-only observer at
`logs/pilot-local-tools-final-observer/` is bounded to three hours or seven
additional observed days, without resetting the continuing world or metrics.
No claim is made that the burrow loop or home-maintenance milestone is solved.

The next specific controller investigation is a previously hostile spider's
cover-to-daylight transition. Exact local Paper bytecode shows that
`MeleeAttackGoal.stop()` can clear the aggressive flag while retaining a normal
survival-player target; `SpiderAttackGoal.canUse()` can resume against that
target without a daylight check. Thus a clear current flag is not proof that
an earlier attacker forgot its target. The fatal live trace lacks attacker IDs
and metadata history, so it does not establish that this mechanism caused that
death. Reproduce that sequence in private Paper with per-entity metadata and
native damage-source diagnostics before changing the exit exception. Do not
weaken clearance or label this as a learned improvement from the current trace.

## Inventory-aware aggression, 2026-11-28

The operator explicitly requested accepting death when little is carried.
HomeAI01's pre-change record was 96 deaths, 96 respawns, 75 recoveries and zero
completed useful goals, with memory pressure intermittently suspending it.
Those continuing-world counters and consequences were preserved.

The opt-in adaptive controller classifies actual carried inventory, allows
bounded close defense with fists/basic equipment at low health, and permits
clear night work and physically checked burrow departures. Valuable loads
retain protection. The dashboard exposes the profile, wood threshold and live
reason. Production bots do not attach this opt-in hook. No model weights,
lesson criteria or difficulty changed.

Code validation: **988 JavaScript tests passed** with
`node --test tests/*.test.js`; **630 Python tests passed** with
`.venv/Scripts/python.exe -m pytest -q`. The 28 focused policy/integration tests
cover actual combat-helper dispatch, a newly acquired valuable load cancelling
an attack, stale shelter-watch state, close defense before eating, physical
burrow guards (including refusal to climb toward a creeper), default production behavior, persisted settings and HTTP input
validation. An initially failing food-priority reproduction was corrected:
only an opted-in disposable close encounter can preempt eating. Dashboard
inline JavaScript also parses successfully.

Native verification is **not complete**. Three separate owner attempts at
`logs/pilot-risk-native-v1/`, `-v2/` and `-v3/` were refused at preflight with
84.5%, 85.6% and 84.0% RAM respectively (launch requires strictly below 84%
and at least 5 GiB available). No private JVM, player, world or fight was
started; all three cleanup reports confirm closed process/port/world state.
The final attempt is also recorded in `logs/pilot-risk-native-window.json`.
Temporary Java free-heap ratios and explicit collection were tried without
restarting Paper. Original MinHeapFreeRatio=40 and MaxHeapFreeRatio=70 were
restored and independently read back. No permanent heap setting or weaker
fixture memory limit was introduced; further capacity retries were stopped.

Thus code checks establish opt-in routing and guard behavior, not successful
native fighting, improved survival or a completed home. The next native check
requires ordinary memory headroom and should exercise low-stakes defense,
valuable-load cover and refusal on wet footing using the published verifier.

Commit `b63e85a` was pushed and applied with a HomeAI01-supervisor-only reload.
The pilot reconnected with the same player/world UUID, enabled adaptive profile
and protected wood threshold of 16. Its served dashboard contains the new
controls. `logs/pilot-risk-live-reload.json` verifies unchanged Paper PID
119540, unchanged main controller PID 117420 and available production
fingerprints `f399d8a9ddeca0fd`, all eight fresh heartbeats, identical checkpoint
bytes and unchanged learning options with automatic learning active in round
591. The main controller was not reloaded; its later deployment must follow
the normal protected, same-source fresh-comparison procedure.

The live follow-up is **not a combat success**. Its actual bone, arrow and one
dirt classify as low stakes, but it remains inside the existing damaged burrow
at approximately [19.51, 62, -58.53]. The reported open supporting shell at
[20, 62, -59] blocks recovery before an exposure/attack decision. That physical
guard was preserved. No live resources, healing, teleport or artificial enemy
were supplied, and no improved completion or survival result is claimed.

## Burrow reconnect repair, 2026-11-30

The repeated refusal was a persistence defect: `trackedBurrow` omitted
`shellVerified` and the reserved side-pocket records. The saved HomeAI01 body
was [19.51, 62, -58.53], with feet/cap [19, 64, -59] and lip [19, 64, -58].
The reported breach [20, 62, -59] was actually a capped, dry side pocket with
intact exterior, floor and ceiling. Lost provenance made the normal shell
validator reject it, while repair required the omitted verification flag.
The pilot retried that same refusal at its 200 ms decision cadence; the
pre-fix snapshot records 167,248 deferred survival attempts.

Saves now preserve shell verification, exit/repair/cover notches and workstation
pockets. Legacy records may regain verification only while local and grounded,
with confirmed covers, body clearance and a complete dry supporting shell;
one geometrically closed pocket can be reconstructed. Unknown blocks, exposed
exterior, flooding, another gap or missing cover refuse that migration.
Late-arriving chunks are rechecked. An identical failed burrow operation gets
a maximum two-second retry delay, with no repeated defer/save writes during
that delay. Health, supplies, local terrain or nearby encounter changes retry
immediately; air escape always runs first.

Code checks: **999 JavaScript tests passed**. The full Python suite passed
**632 tests**, followed by **3 additional population-operation tests** after
that script was completed. Relevant focused pilot checks passed 68 tests.

Two private Paper blocks completed with all three checks passing and verified
process, port and world cleanup. V1 used a mirrored lip orientation and remains
separate at `logs/pilot-burrow-reconnect-native-v1/`. V2 used the actual recorded
lip at [19, 64, -58], preserved one carried dirt through geometric adoption and
an actual disconnect/rejoin plus durable-store reopen, then used ordinary
`PilotLife.tick()` to reclaim covers, climb out, resume `gather` and acquire a
native oak log. Exact timings and source fingerprints are in
`logs/pilot-burrow-reconnect-native-v2/owner-report.json`. Fixture health, food,
terrain, one dirt, bone, arrow and nearby tree were explicitly supplied setup;
this is controller recovery evidence, not autonomous acquisition from a
natural spawn or learned improvement. Production received no setup items,
teleport, healing or synthetic lesson credit.

```powershell
node --test tests/persistent-burrow-resume.test.js
.venv/Scripts/python.exe -m scripts.verify_pilot_burrow_reconnect --run --duration 240 --output logs/pilot-burrow-reconnect-native-v2
```

Use a new evidence directory for another attempt; do not overwrite these runs.

The live fix was loaded into only the independently paused pilot supervisor,
then enabled again after the operator-requested four-bot population restart.
HomeAI01 retained world/player UUIDs, its actual bone, arrow and one dirt,
96 deaths and all previous memory. The first live post-reload record at
`logs/pilot-burrow-first-live-after.json` confirms it rose from y62 to y64 and
returned to `gather`. No inventory, health or teleport command rescued it.

The separate 90-second live follow-through completed 19 samples and recorded
18.16 blocks of displacement from its first sample, subsequent checked burrows
for nearby creepers/skeletons and unchanged repeated-stall count 168,125. Health
fell from 8.33 to 4.93; no death or acquired log was observed in that window.
Thus the old stationary serialization failure is resolved in the live world,
but useful natural harvesting and sustained survival are still unproven.
Taking cover from observed monsters remains distinct from the repaired failure.
Evidence is `logs/pilot-burrow-live-followthrough.json`.

## Stronger night aggression, 2026-11-30

The operator requested more aggression at night. The previous adaptive profile
still refused distant ranged threats and mixed groups, and a separate legacy
low-health archer trigger could dig another burrow even after a work decision.
The explicit `aggressive` profile now permits low-stakes night work around
distant observed mobs, checked pursuit within 12 blocks and up to three nearby
supported monsters. It preserves valuable-load protection, normal movement and
native combat checks, and refuses opening a roof toward a nearby creeper.
The legacy re-burrow trigger and forced home night watch honor the new profile.
Adaptive remains the default for other saved controls; production bots have no
pilot hook and retain their existing behavior.

The first private attempt, `logs/pilot-night-aggression-native-v1/`, is a failed
run: its departure check found tick 18002 instead of assigned 18000, and the
original close fight spent its proposals turning rather than swinging. Setup
now freezes and confirms the clock after disabling its daylight cycle. A
focused regression supported a pilot-only close-strike proposal: for an already
reachable nonexplosive target the native helper can re-aim before striking.
No native reach, sight, equipment or cooldown check was removed.

V2 passed departure and recorded zombie health falling to zero during checked
swings, but failed its request-accounting requirement: an early `bot.attack`
wrapper was overwritten during plugin injection. It remains a failed verifier
attempt. The final recorder observes actual outgoing attack packets after
injection. V3 passed both cases: the resident physically left checked cover at
night despite a distant observed skeleton and resumed lesson movement; then an
empty-handed resident accepted the five-block zombie approach and requested a
native attack, with zombie health confirmed **20 → 19.06**. The observed window
had **zero player damage and zero deaths**. This is a short functional check,
not a full fight, benchmark, learned improvement or survival guarantee.

All three private attempts verified JVM, port and disposable-world cleanup.
Only the fixture received supplied geometry, time, monsters, health and items.
The skeleton was explicitly stationary for the exposure check; the zombie was
released to ordinary AI before fighting. Source hashes, setup and traces remain
local under `logs/pilot-night-aggression-native-v3/owner-report.json`.

Validation: **1,018 JavaScript tests** and **636 Python tests** passed. The
Python course tests now use the configured last active bot rather than an
inactive hardcoded LabAI7. The fixture lifecycle guard also requires exactly
the configured population (currently four); missing or extra bots still veto
launch, and all memory, restore, persistence and shutdown checks remain.

```powershell
node --test tests/*.test.js
.venv/Scripts/python.exe -m pytest -q
.venv/Scripts/python.exe -m scripts.verify_pilot_aggression --run --duration 240 --output logs/pilot-night-aggression-native-v3
```

Use a new output directory for a later reproduction.

Commit `1e03e9f` was pushed and applied by reloading only the HomeAI01 Node
supervisor and saving `profile: aggressive` through the pilot controls. Its
world/player scope and wood threshold were retained. The reload report
`logs/pilot-night-aggression-rollout.json` verifies unchanged Paper PID 132876,
unchanged main controller, four fresh production bots and continuing automatic
learning in round 600. Production bots still run cached controller
`a7977a56e420af58`; the new opt-in shared source fingerprint is
`dea3ee05750d842f` and requires the normal protected fresh comparison if a later
production rollout is requested. No production weights were trained or redirected.

The short live follow-through confirms the enabled profile and ongoing actual
observations. It also reports unchecked approach/withdrawal terrain and cover
seeking around y53–54 near world spawn. Those physical guards were preserved;
this observation is not proof of successful natural combat or home progress.
See `logs/pilot-night-aggressive-live-followthrough.json`. No live healing,
items, teleport or synthetic completion was supplied.

## Crater recovery and repeated contact defense, December 1, 2026

The user reported repeated deaths after spawning beside a zombie. Read-only
inspection found the realm spawn at [-16, 69, -48] above an open 15-block drop
onto stone at feet y54. The reachable crater bottom had 29 cells at y53–54
and no existing one-block ascent to y55. The initial report showed death 491;
the operator repair pause preserved 498 deaths, 497 respawns and zero useful
goals. The world and counters were not reset. Recorded terrain establishes the
trap but does not identify who or what originally excavated it.

The older attack eligibility required a checked walking/withdrawal lane. That
is inappropriate for a stationary native swing against an already reachable
attacker. The opt-in contact module separates those permissions: fresh
aggressive/low-stakes settings, actual inventory and a loaded dry collision-free
body plus known support are required, but an escape lane is not. It reuses the
native attack helper's aim, reach, sight, ownership and cooldown checks. A
serialized 50 ms contact lane prevents the 200 ms planner or the post-respawn
settling delay from withholding a ready hit. Empty-hand minimum delay is 500 ms;
unopted behavior and weapon delays remain unchanged. Threat interruption aborts
unfinished excavation and resumes its confirmed progress afterward.

The escape module plans all supports, removals and a loaded natural exit before
digging. In the saved crater it found 17 steps/removals (seven stone, nine dirt,
one grass), estimated 80.55 seconds with empty hands. Confirmed native mining
and walking preserve the original floors. The operation persists by owner/run
and revalidates after reconnect. Bounds are 20 rises, 64 removals, three replans
and 240 active seconds. Mid-leg movement is continued through a checked corridor
instead of turning back to the previous cell center. A previously completed
escape cannot suppress recovery from a later nonfatal trap at a higher altitude.

Native V1 crater recovery **passed**: 17 removals, grounded exit at y62 after
78.669 seconds, ten genuine dirt in inventory and resumed physical movement.
Hand-broken stone supplied no cobblestone. No home or lesson was credited.
The same block's original attack-interval gate failed: 21 attacks and 20 native
health decreases left the eight-health player alive, but knockback kept the
zombie out of reach between strikes, giving 1.016–1.950 second packet gaps.
This overall V1 failure is preserved rather than relabeled a pass.

V2's revised execution measurement was fixed before launch in
`logs/pilot-crater-native-v2-protocol.json`: record every sampled ready/in-range
opportunity, its native request latency and any invalidation, retain all raw
intervals, require at least three confirmed hits and never send faster than the
500 ms cadence. The eight-health empty-handed bot killed an ordinary released
20-health zombie with **22 requests and 22 confirmed decreases**, stayed at
eight health, and requested each observed valid opportunity within **0–4 ms**.
Natural regeneration was disabled only in the supplied private fixture; no
post-release healing or equipment was supplied. This is functional execution
evidence, not a learned or statistical survival claim.

V2 was **interrupted overall** during its later crater case when production
began terrain restoration. The existing lifecycle guard stopped the fixture
and verified process, port and world cleanup. V1 cleanup also passed. The
separate continuing production realm received no setup commands or rescue.
World geometry stays local at `logs/pilot-crater-geometry.json`; it is not a
public fixture asset or a policy input. The actor reads the replicated native
world through the same controller helpers.

Code checks passed **1,042 JavaScript tests** and **636 Python tests**. Relevant
checks cover repeated cadence, interrupted digging, state reload, changed or
unsafe routes, unsupported terrain, real confirmation and incremental movement.
HomeAI01 remains a controller-assisted resident: these experiences do not update
its neural weights; simulation specialist training is separate.

```powershell
node --test tests/*.test.js
.venv/Scripts/python.exe -m pytest -q
.venv/Scripts/python.exe -m scripts.verify_pilot_crater --run --duration 480 --output logs/pilot-crater-native-v3
```

The native command requires the local archived terrain artifact and an unused
evidence directory, and retains memory, lifecycle, restoration and cleanup gates.

The subsequent clean **V3 combined run passed both cases**. The released zombie
received 22 requests and 22 confirmed health decreases, died, and the player
remained at eight health with zero deaths. All 22 sampled valid ready-hit
opportunities requested an attack in 0–4 ms. This does not imply 500 ms landed
hits: knockback can move a target outside native reach between opportunities.
The crater case removed 17 actual blocks, reached its grounded exit at
`[-17.61, 62, -50.48]` in **79.025 seconds**, held ten genuinely acquired dirt
blocks and then resumed physical movement. No home or completed-goal credit was
awarded. Both cases had zero deaths. The owner verified private process exit,
closed Minecraft port and removed fixture worlds. Evidence is local at
`logs/pilot-crater-native-v3/{owner-report,report}.json`; these are functional
checks, not a randomized survival comparison. Production Paper and its four-bot
training process remained running throughout this clean check.

### Live deployment and follow-through

Commit `fd3fa83` was pushed and loaded by restarting only the owned, repair-paused
pilot process, then restoring its prior enabled intention. The same world UUID,
identity, saved state and aggressive-risk settings were retained. No item grant,
health command, teleport, mob deletion or checkpoint operation was used. The
rollout record is local at `logs/pilot-crater-live-rollout.json`.

The bounded follow-up sampled 34 times over 235.5 seconds with no failed reads.
HomeAI01 physically completed all 17 stair operations, recorded its first
verified crater exit and resumed movement. A later death left the excavated
route intact; subsequent recovery reused it through ordinary checked navigation.
One verified shelter recovery was also recorded. This is **not a survival-rate
success**: deaths rose from 498 to 502 during the window, completed useful goals
remained zero, and ranged attacks and a creeper explosion remained lethal. The
first post-deployment death was preceded by four projectile hits, rather than a
failure to request a reachable melee attack. Native damage/death events and
the full samples remain local in `logs/pilot-crater-live-native-events.json`
and `logs/pilot-crater-live-observation.json`. Further work should isolate
protection from ranged/explosive threats and verify usable cover before claiming
general continuing-life reliability.

Paper PID 132876 and the four-bot production controller PID 130984 stayed
unchanged. Production retained Night 3 options, round 604 automatic learning,
fresh bot telemetry and a running teacher trial. The source change was not
rolled into that cached training controller or used to redirect its models.

The pilot page now has a prominent **Over shoulder** reset preset, separate
**Apply camera settings**, and **Stop watching** controls. The existing camera
bridge still fixes the target to HomeAI01. Live verification restored Xonosnet
from side to shoulder view at distance/height three with night vision retained;
the session subsequently reported attached/following. No service restart was
needed for the page. The full JavaScript suite including three new UI interaction
checks passed **1,045 tests**. Local camera evidence is
`logs/pilot-camera-controls-live.json`.

### Pilot inventory and vital HUD

The existing local viewer renewed `request-Xonosnet`, but its snapshot still
dated from November 26: the four-bot controller published only its own bots and
the pilot had no publisher. Commit `21e9816` reuses the unchanged read-only
inventory publisher from a guarded, serialized 250 ms pilot timer. It publishes
only the verified live resident for fresh, attached operator camera requests.
Paused, ended, wrong-world/player, unready, memory-held and fixture cases are
suppressed; reconnects use the new native bot. No client installation or protocol
write was added.

All **1,049 JavaScript tests** passed, including real-publisher filesystem tests
of selected slots, inventory, health/food/air/XP, request authorization, reconnect,
pause/close and error isolation. The prior **636 Python tests** remained the
applicable unchanged-backend check. The owned pilot service alone was reloaded
with world, saved intent and risk settings preserved. Live evidence at
`logs/pilot-inventory-live-rollout.json` verified a HomeAI01 snapshot only
173 ms old, 46 player slots, selected hotbar slot zero, health 13.33, food 17,
air 20 and XP zero. A later read was 97 ms old with a carried item present.
Paper PID 132876, production PID 130984, four fresh bots and enabled automatic
learning remained intact. The same installed viewer's F7/F8 controls apply.

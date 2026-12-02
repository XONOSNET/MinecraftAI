# Persistent home pilot

### Camera controls

Open `http://127.0.0.1:8100/`, join Minecraft as your viewer player, then choose
**Over shoulder** to restore the rear camera at a three-block distance and
height. **Apply camera settings** uses the distance, height and Bright viewer
settings currently entered. **Stop watching** restores the viewer's previous
position and mode. These controls move the spectator camera only, and the page
loads updated controls on refresh without a bot or Minecraft restart.

The existing optional **AI Lab Observer** client profile also follows HomeAI01.
Its same hotbar, selected slot, health, food, air, XP and inventory panel are fed
from the resident's actual client state. Use **F7** to enable the viewer and
**F8** to pin the inventory, as for the training bots. This reuses the installed
observer; it does not require another mod. Only a fresh local request from a
Paper operator with an attached follow camera receives the selected bot's data.
Pilot publication stops while paused, disconnected, unverified or memory-held,
and isolated fixtures cannot publish into the live observer directory.

## First-release scope and acceptance protocol

The pilot is explicitly enabled and uses one identity, `HomeAI01`, in a separate
NORMAL Paper world named `lab_persistent_pilot`. It shares the existing JVM to
avoid the cost of a second server, but has its own terrain, storage, spawn,
clock and survival consequences. No trial reset or livestock replenishment
operates in that world. The first release uses the existing small house and
controller helpers; it is controller-assisted survival, not evidence of new
neural learning.

Initial inspection on November 25 found Paper PID 143464 ready with eight bots,
comparison 562 evaluating, and about 88.9% system RAM. No live rollout or
fixture worker was found. Production settings were Night 3, site 3, size 128,
with automatic progression enabled. The two unrelated edits in
`lab/dashboard_lan.py` and `scripts/verify_plot_flowers_native.cjs` are preserved.

### Acceptance checks fixed before destructive testing

1. State is bound to the actual world UUID, player UUID and identity. Interrupted
   writes recover; cross-world and stale concurrent writers are refused.
2. Disconnect/reconnect and controller restart retain the same home and
   unfinished intention. Position, inventory, routes and remembered structures
   are rechecked against the world.
3. A genuine bed interaction registers a native, non-forced respawn point.
   Death with a valid bed preserves the home record and uses actual post-respawn
   inventory. No items or recovery teleport may be supplied.
4. Destroying that bed results in the realm's world-spawn fallback. The bot
   performs a checked return or builds and physically verifies useful temporary
   shelter, then resumes a useful goal. A fallback message alone is insufficient.
5. A damaged access route or house component produces targeted real-material
   repair. Existing sound components are retained.
6. Unavailable resources, unsafe routes, repeated death and stalled actions
   cause bounded replanning and explicit backoff. Low health/hunger alone never
   ends the continuing life. Verified shelter watches are separate from stalls.
7. Production time commands do not reset the pilot clock. Pilot sleepers and
   fixture actors do not affect production's sleep quorum.
8. The continuing demonstration targets 168,000 connected, observed Minecraft
   ticks: seven actual 24,000-tick days at the ordinary server tick rate. Native
   bed skips are reported separately through the world day clock. No artificial
   time acceleration counts. Interruptions and unobserved intervals are recorded.

Destructive conditions use separate `lab_pilot_fixture_*` worlds and fixture
identities. Setup structures, supplied test items, forced test deaths and test
positioning are recorded as setup, not autonomous achievements. The continuing
world starts with vanilla player inventory and must acquire and craft its own
home, tools, food, storage and replacement materials.

The plugin preserves valid native bed spawns. For a missing bed it selects the
assigned realm's world spawn during the server respawn event, so the bot never
falls through into production's primary world. This is the realm's spawn rule;
there is no post-respawn home teleport or administrative `/spawnpoint` recovery.
Global command-driven time skips are cancelled only for owned pilot worlds.

No pilot infrastructure is enabled on a fresh installation until an explicit
start. Persisted prior enablement may resume the same continuing world after
service restarts. Resource pressure suspends the pilot rather than stopping
production training. Worlds, runtime state, logs and binaries remain local.

## Operation and durable records

The optional plugin is built with an already installed JDK and the project's
cached Paper API using `scripts/Build-PilotPlugin.ps1`. It is inert until an
explicit owned world is created or loaded. Installing its JAR and the Python
broker requires a saved, coordinated Paper/backend restart at a completed
comparison boundary. Do not hot-load it or interrupt an active comparison.

After installation, run `scripts/Start-PersistentPilot.ps1 -Enable`. Controls
are at `http://127.0.0.1:8100`. Start/resume retains the same world and identity;
Stop pauses only the resident and saves/unloads its realm when viewers permit.
`scripts/Stop-PersistentPilot.ps1` performs the same pause. Starting the service
without `-Enable` opens controls; on first use the resident remains disabled.
A previously enabled service reconnects after a controller/backend restart.
It respects an intentional lab shutdown and never starts production itself.

To watch, join the Minecraft server and click **Watch over shoulder** on the
pilot control page. The default rear shoulder framing is distance 3, height 3,
with personal spectator night vision enabled. It stays on `HomeAI01`; the eight
training bots are not in its cycle. Stop watching restores the viewer's starting
position and mode. The temporary night vision expires within 30 seconds; it
never lights terrain or changes the resident or monster spawning.

During a sealed underground shelter watch, the camera uses an exterior overhead
position verified against the resident's already-loaded terrain. The HUD explains
that the resident is underground. This shows the cover's surface, not through its
roof. Rear shoulder framing returns when work resumes. Unknown terrain cannot
provide an exterior camera position. The observer uses identity-scoped fresh
telemetry separate from production assignments and training; stale data waits
rather than switching to a training bot.

The manual first-person alternative remains `/gamemode spectator`,
`/tp xonosnet HomeAI01`, then `/spectate HomeAI01`; `/spectate` releases that view.
These controls move the human viewer only. The pilot's control
page shows its current priority, physical home checks, inventory, interruptions,
recovery counts and connected-day clock. Its controls are loopback-only.

After a death, the actual respawn position also determines which interrupted
operations can resume. A remembered burrow is an excavation operation rather
than a destination: sealing, repair and exit work resume only at the same local
shaft. A distant respawn discards that operation, retains home and interrupted
intent, and starts checked recovery with the actual remaining inventory. Local
reconnects retain shaft work and still require native footing, shell and exit
checks. No terrain or dropped items are removed by this memory correction.

Local data is stored in:

- `server/lab_persistent_pilot/`: persistent terrain and ordinary Minecraft
  consequences; player data is managed by Paper.
- `server/world/playerdata/<player UUID>.dat`: Paper's shared player record,
  including inventory, location and native bed spawn. A backup must preserve
  this together with the realm, plugin ownership record and pilot memory.
- `server/plugins/PersistentPilotWorlds/config.yml`: explicit world UUID,
  membership, initial admission and native bed-event claims.
- `data/persistent-pilot/control.json`: durable enablement and expected UUIDs.
- `data/persistent-pilot/<world UUID>/HomeAI01.json`: checksummed identity/world
  memory, owned blueprint, progress, interrupted work, routes and recovery
  evidence; an atomic journal and backup recover interrupted writes.
- `data/persistent-pilot/status.json` and `logs/persistent-pilot/`: current
  view and local event evidence. Do not commit these or the world.

The goal hierarchy is survival, actual death recovery, usable shelter, food,
essential tools, targeted repair and modest supplies. Missing resources back
off so another goal can proceed. Home blocks, bed, chest contents and mine
routes are claims rechecked against loaded terrain. Physical placement,
inventory acknowledgement and native bed evidence are required. Controller
recovery improvements are separate from PyTorch training; this resident does
not call the production assignment, training or demonstration APIs.

Before its first torch milestone, a resident in a physically verified sealed
burrow can craft a real workbench, wooden axe and pickaxe from carried wood. A capped
side pocket is checked before excavation and placement. Work uses an eight-action
or 60-second budget followed by a 60-second backoff, retains the exit and
interrupted task, and grants no lesson milestones. A clear exit takes priority.

During a checked daylight work period, the resident can also prepare its axe at
a visible nearby workbench or place a real temporary workbench using carried
materials. This local recipe pipeline never walks to the unfinished home,
excavates a bench cell, or changes home ownership. A carried usable axe completes
early tool preparation regardless of where it was made. Workbench intent is
durable and is checked against native blocks and inventory after reconnecting.
Preparation keeps the eight-action/60-second bound; ordinary hand harvesting
can continue during a deferred retry. Immediate threats and unsafe footing
preempt preparation, and no completed lesson or tool is inferred from memory.

The pilot also distinguishes a distant calm normal spider during a narrow bright
daylight window. This requires a tracked native 1.21.4 spawn, a clear attack flag,
loaded air around the spider with sky light at least 12, clear weather, time
2000–10000, and 4.5 blocks of clearance from both the bot and proposed exit.
It rechecks those observations every time. Close or aggressive spiders, cave
spiders, darkness, weather, missing data and every other hostile retain the
existing guards. This observation is explicitly enabled only by the resident;
the production bots keep their existing threat rules.

Calm disposition and exit clearance are separate. A verified calm spider nearby
is not selected or struck as a combat target; it can still physically block an
opening or fail the 4.5-block departure clearance. This avoids provoking a
daylight-neutral spider merely because it is close. Guarded combat still targets
aggressive spiders and other actual threats normally.

The initial admission location is setup, not a recovery achievement. Missing
bed respawns use the realm spawn rule. Recovery thereafter uses actual walking,
checked routes, nearby visible item retrieval when justified, and genuine
temporary shelter. The plugin exposes no live item grants, destructive setup,
home teleport or forced home spawnpoint operation. Fixture-only destructive
commands reject the continuing world's name and resident identity.

## Adaptive combat risk

HomeAI01 defaults to **Bold when carrying little**. It may defend itself with
basic tools, its actual held item or fists, including at low health or hunger,
and continue checked work at night when no threat is visible. Death and item
loss remain real. This is an explicit controller tradeoff, not neural learning.
The production training bots retain their existing risk policy.

The separately selectable **Aggressive, including nights** profile accepts
greater exposure when carried stakes are low. It continues work around distant
observed threats, approaches supported monsters within 12 blocks with basic
tools or fists, and tolerates up to three supported nearby monsters, including
mixed melee/ranged groups. Combat still needs checked approach and withdrawal
terrain, native reach/sight/cooldown and actual equipment. No extra hit range,
health, inventory or damage resistance is granted.

For an already close nonexplosive target, aggressive mode requests a ready
native swing before finishing a slow turn. The normal helper then aims at the
target and rechecks sight, reach, cooldown, ownership and actual equipment.
This is an explicit controller response; it does not change model weights.

That profile can leave a verified burrow at night while ordinary observed mobs
are at least six blocks away. Creepers require eight blocks of clearance
(twelve for a charged or fusing creeper); unsupported threats require twelve.
Closer supported nonexplosive encounters can be accepted as fights. A nearby
creeper still blocks opening the roof. Actual shell, covers, materials, water,
headroom and landing checks remain mandatory. A separate legacy low-health
archer trigger no longer starts another burrow after this explicit profile
has authorized work. A usable home also no longer forces a low-stakes resident
into a night watch while this profile authorizes work.

Carried progress changes that decision immediately. The default protected wood
load is 16 logs (or 64 planks); armor, mined metals, advanced or enchanted tools,
home equipment and substantial food, lighting, wool or stone reserves also
trigger protection. The pilot dashboard at `http://127.0.0.1:8100/` shows the
current assessment and lets the operator choose Conservative or adjust the wood
threshold from 4 to 64 logs. Apply changes without restarting or starting a
paused pilot. Settings are atomically stored in
`data/persistent-pilot/control.json`; loopback `POST /risk` accepts
`enabled`, `profile` (`aggressive`, `adaptive` or `conservative`) and `valuableLogs`.

Aggression still requires observed enemies, supported combat mechanics, loaded
dry footing and checked approach/withdrawal terrain. Groups, unsupported mobs,
dangerous ranged approaches and explosives near homes still cause retreat.
Creeper combat requires an actual weapon and a checked escape. Calm daylight
spiders are not deliberately provoked. Native aiming, sight, reach, cooldown,
movement, water and ownership checks remain in force. Sound burrow exits can
accept exposure when little is carried, while shell, materials, headroom and
landing checks remain mandatory. Valuable pickups and changed settings are
rechecked after a model proposal and before requesting an attack.

Focused regressions and the separate native fixture are:

```powershell
node --test tests/pilot-risk-policy.test.js tests/pilot-risk-integration.test.js
.venv/Scripts/python.exe -u -m scripts.verify_pilot_risk --run --duration 240 --output logs/pilot-risk-native
```

Use an unused output directory for each attempt. The fixture retains the
existing production lifecycle, memory and cleanup guards. Its supplied zombies,
health, inventory and terrain are test conditions, not autonomous achievements.

## Reproduction and observation

Focused checks are `node --test tests/persistent-*.test.js` and
`.venv/Scripts/python.exe -m pytest -q tests/test_pilot_gateway.py`.
The required complete project suites remain those in `AGENTS.md`.

The disposable native host is explicitly launched with:

```powershell
.venv/Scripts/python.exe -u -m scripts.pilot_fixture_host --run --duration 1800 --output logs/pilot-fixture-host.json
```

It uses cached local Paper, one inference/controller process, a 512 MiB Java
heap and one server CPU on private ports 25571 and 8102. Three ordinary-play
preflight samples must have RAM below 84% and at least five GiB available;
the continuing stop gate is 89%. Production lifecycle changes or terrain
restoration stop it. A Windows kill-on-close job and absolute deadline own only
its JVM. Its token path is in the ignored descriptor; do not print the token.

The lifecycle verifier uses the descriptor's token file in
`PILOT_FIXTURE_TOKEN_FILE` and an unused `PILOT_FIXTURE_WORLD` name:

```powershell
node scripts/verify_persistent_pilot_native.cjs logs/persistent-pilot-native
```

`scripts/verify_persistent_pilot_bounds.cjs` checks a blocked home entrance and
missing wool in separate prepared fixtures. `scripts/verify_persistent_pilot_acquisition.cjs`
performs a ten-minute natural-terrain acquisition check with an empty inventory
and no supplied building/resources. These are separate checks, not continuing
survival days. See [the evidence record](persistent-pilot-results.md) for actual
outcomes, incomplete attempts and limitations.

The fixture reports supplied setup, actual block/inventory/bed evidence, every
scenario and cleanup separately. An interrupted or failed run is not a pass.

Burrow memory includes verified shell and reserved closed-pocket records.
Reconnecting rechecks the live enclosure; legacy records can reconstruct one
physically closed dry pocket only with confirmed roof, lip, floor, body stance
and complete supporting shell. This preserves the real exit materials instead
of trying to patch a deliberately mined, still-enclosed pocket. Identical
failed burrow operations retry at most once per two seconds while observations
remain unchanged; immediate air escape and changed danger retain priority.

For the continuing demonstration, the read-only bounded observer is:

```powershell
.venv/Scripts/python.exe -u -m scripts.observe_persistent_pilot --hours 4 --output logs/persistent-pilot-seven-days
```

It never rescues, restarts or pauses the resident. It stops on seven connected,
observed Minecraft days, an intentional pilot pause, or its elapsed limit.
Seven clock days alone do not prove that all lifecycle acceptance checks passed.

## Contact defense and crater recovery

Aggressive, low-stakes residents have a separate stationary defense path for
visible nonexplosive attackers already within native reach. A blocked retreat
does not prevent that hit. The supervisor checks contact every 50 ms using the
same serialized action ownership as the ordinary 200 ms planner. Empty-hand
hits have a 500 ms minimum interval; weapon delays remain unchanged. Actual
range, sight, held equipment, safe loaded body/support and fresh carried value
are checked before and after native re-aim. A short knockback can retain attack
permission without granting any walking or jumping permission. Water/air
escape keeps priority. An incoming attacker can abort unfinished excavation;
its confirmed stair progress is retained for resumption.

After a trapped respawn, the pilot can plan a complete excavation staircase to
already loaded natural ground with a checked route toward its home approach.
It clears only approved earth or ordinary rock, preserves stair supports and
building ownership, and confirms actual digging and traversal. Empty hands may
slowly break stone to escape, with no cobblestone drop or tool assumed.
Recovery is bounded to 20 rises, 64 removals, three replans and 240 active
seconds. Hazards, unloaded cells or a changed exit require refusal/replanning.
The JSON operation is scoped to world/identity/run and persists with the other
continuing state. Reconnecting rechecks the physical world before resuming.

A verified crater exit resumes ordinary supply/home work and records an escape
outcome. It grants no home, bed, lesson or model-training credit. These are
controller recovery behaviors; the resident's open-world runs do not currently
update neural weights. The separate simulation owns specialist weight training.

### Gathering beyond a local loop

The resident now keeps a pilot-only gathering expedition record. After 30 seconds
without log acquisition while remaining within a 16-block local area, it selects
a loaded surface patch 24–72 blocks away, using the existing reversible travel
route checks. It retains that goal instead of switching targets every decision.
Arrival refreshes the resource scan; blocked patches are deferred for two minutes,
and visited patches are penalized. A leg has a 60-second active budget and a
15-second physical-progress bound. Real reachable harvesting, fulfilled supply
targets, water, active excavation, and survival still take priority. The record
survives a supervisor reopen and is visible as `life.gathering` on `/status`.

A completed crater escape no longer starts another escape merely because normal
surface travel descends one or two blocks below its exit. A substantial new fall
can still initiate checked recovery. This prevents an old home-directed escape
from repeatedly reclaiming ordinary gathering.

Verification: all 1,055 JavaScript checks passed, including committed destinations,
blocked-patch avoidance, real acquisition/arrival handoff, safety preemption,
unloaded/wet refusals, and completed-escape ownership. Only the pilot supervisor
was reloaded; Paper PID132876, the four training clients, world/player UUIDs,
aggressive settings, and production learning were preserved. The startup script
was retried with a process-scoped execution policy after Windows rejected its
first launch; the subsequent native world-rule check deferred once and then
connected normally. No inventories or terrain were supplied or edited.

The initial live follow-through moved beyond the observed local loop and then
entered night shelter at approximately [37.49,62,-119.50], health13.33, with no
additional observed deaths. It had not yet executed a gathering expedition or
collected a log: danger/shelter owned that interval. Wider gathering and resource
yield therefore remain unproven in the continuing world. Local ignored evidence
is in `logs/pilot-gather-*.json` and `logs/pilot-gather-js-checks.log`.

### Grounded respawn ledge recovery

A subsequent live stall had a different cause: HomeAI01 stood at approximately
[-15.79,54,-48.97], grounded and dry, overlapping an intact ledge while the cell
below its centre [-16,53,-49] was air. The strict footing check rejected that
centre, the risk policy retained cover, and refuge selection had no safe site.
The existing reversible route planner nevertheless proved a loaded walking
route through the old stairs. Crater excavation correctly returned no plan
because excavation was unnecessary.

During required post-death recovery only, the pilot now attempts a bounded
adjacent supported landing via that same route planner and ordinary walking.
It refuses water, airborne starts, active shelter/excavation, visible hostiles,
foreign plots, unloaded cells, and unsupported destinations. It neither fills
the hole nor fabricates footing. Once the centre is supported, normal recovery
and threat handling resume. Ordinary gathering does not use this exception.
The local-only `GET /diagnostics` endpoint reports nearby observed blocks,
footing and a bounded read-only route proof for future investigations.

All 1,058 JavaScript checks passed. After the pilot-only reload, the actual bot
left the edge, climbed from Y54 through Y57 and Y63 to Y67, and continued its
checked return with health13.33, food17 and deaths512 unchanged during the
initial follow-through. Paper132876, four fresh training bots and automatic
learning604 remained unchanged; the persistent world/player UUIDs and aggressive
risk settings were preserved. This proves recovery from the observed ledge,
not completed homebuilding, harvesting or improved survival rates. Diagnostic,
before/after and sampled live evidence remain local in `logs/pilot-footing-*`.

### Experience-based gathering and forest renewal

HomeAI01 now has a resident-local, tabular gathering value model. Executed
patch visits record positive log inventory changes, active gathering time,
damage, death and failed executed routes. The bounded, saved estimates influence
which already-loaded, reversible exploration destinations are tried next.
Proposed destinations and successful arrival earn no resource reward. Initial
inventory, reconnect gaps, consumption and shelter time do not count as gains
or empty gathering work. Estimates lose half their influence every thirty
minutes so regrowth and changed terrain remain discoverable. At most 128 patch
estimates and 64 recent outcomes are retained in the existing world/identity
scoped state. This is adaptive gathering memory, not neural weight training or
proof of improved survival. It cannot override movement or survival guards.

During safe daylight outdoor work, the resident makes bounded eight-second
pickup trips to visible naturally dropped saplings within ten blocks. Native
verified planting can use successive carried saplings without requiring another
log harvest between placements. The resident explicitly opts out of the old
18-health threshold; nearby hostiles, cover/mining work, water, foreign plots,
home buffers, tree spacing, unloaded cells and blocked growth space still
preempt planting. Failed placements receive no credit. Counters and unfinished
2x2 planting groups survive reconnects and deaths, but actual stock and sites
are always rechecked. No supplies, trees, leaves or crater repairs are created
by administration. Training callers keep their original planting defaults.

The resident dashboard shows recorded outcomes, remembered patches, verified
plantings and actual carried saplings. The in-game blue title contains only
identity, short activity and vitals. A separate visible detail title wraps long
explanations into numbered pages, changing every six seconds; the dashboard
keeps the full explanation. These display changes do not affect policy inputs.

Validation: 1,068 JavaScript checks and 639 Python checks passed, including
serialization, changed destination preference after real route failure, guarded
sapling collection, low-health resident planting, failed server verification,
and narrow HUD detail paging. These are regression checks, not evidence of
successful continuing-world reforestation or improved gathering yield.

The live reload also exposed a camera dependency: with training clients off,
no production assignment reported the viewer's native game mode. The resident
now includes its native player-list modes in camera-only telemetry. The camera
uses these fresh modes to preserve/restore the viewer without creating a
training client or using training assignments. Waiting for a viewer mode no
longer freezes the selected resident's status titles. No mode is guessed.

Live deployment verified resident revision `a4679e307daf3dc8`, Paper ready,
HomeAI01 connected in the same world/player UUID scope, aggressive risk settings
preserved, the camera following Xonosnet using native spectator-mode evidence,
and no fresh training clients with automatic training intentionally paused.
The in-game display was visually checked: short blue summary, numbered detail
line, and the continuing observed-day total were readable. One actual failed
route outcome had been recorded and survived the follow-up camera deployment;
this verifies experience retention, not improved resource yield. No saplings
were carried or planted at verification. Normal deaths after reconnection still
drop inventory; supplies were verified retained on the initial reconnect before
subsequent native deaths. The deployments used saved supervisor/server restarts
because the observer code runs in the Minecraft-owning service. Local before,
after and check records are in `logs/pilot-experience-*` and
`logs/pilot-camera-independent-before.json`.

The resident's `/step` implementation still executes `payload.teacher` from the
reference controller. Its patch-value learner does not edit neural tensors.
Editing production policy checkpoints alone would not change this resident's
actions until an explicitly evaluated neural decision path is connected.

### Committed distant wood searches

HomeAI01 no longer treats sixteen blocks of wandering as gathering progress.
After thirty seconds without wood acquisition or an actually reachable trunk,
it commits to a search direction about 192 blocks from its remembered home.
The smaller 144/96/64-block rings are fallbacks for bounded worlds that cannot
contain the outer ring. An unseen distant target is only a direction: movement
uses successive 16–40-block loaded-surface waypoints, each proved by the existing
reversible dry/checked-water route planner and foreign-plot/border guards.
Own-home transit is allowed; foreign plots remain excluded.

Arriving at a waypoint no longer triggers another thirty-second local search.
The same distant target carries through newly loaded areas. Reachable observed
wood or actual log acquisition yields to harvesting immediately; consumption
alone does not pretend gathering progress. A blocked leg tries another checked
waypoint; directions with no proved progress are deferred. Six active minutes
bound a distant search before another direction is chosen. Shelter, combat,
respawn recovery, water handling and mining exits retain priority. No world
border, supply, risk, home or training-population settings are changed.

The gathering status now exposes the distant search target, current distance
from home and furthest observed distance. All 1,071 JavaScript checks passed,
including a moving loaded-window fixture that continues past 128 blocks while
retaining one distant target, rejection of unloaded paths, and actual-inventory
handoff. This fixture is not evidence of production wood acquisition or survival.

Live revision `5ed5268ec5b84068` was verified after a pilot-only reload. Paper
PID113680 and the dashboard remained running, the same world/player UUIDs and
aggressive risk settings were retained, and all training clients/automatic
training stayed intentionally off. The native follow-through had not entered a
new distant expedition: repeated spawn-crater recovery and nearby combat still
preempted gathering. This is an unresolved live recovery constraint, not proof
of successful wider harvesting. The plugin's bedless respawn handler currently
selects the fixed realm spawn location; crater damage around that location
merits a separately tested native-ground respawn investigation. No terrain,
spawn settings, inventories, home claims or lesson criteria were altered here.
Local deployment evidence is in `logs/pilot-far-search-*.json` and the JavaScript
check log `logs/pilot-far-search-js-checks.log`.

### Exact-corner recovery and exhausted escape windows

A continuing-world stall at [-16,45,-48] had grounded body support on adjacent
stone while the centre floor was air. Local route start normalization broke an
equal horizontal-distance tie in favour of a lower cell in the hole. It now
prefers a supported cell at the actual standing height when horizontal distance
is tied; closer downhill landings retain their existing preference.

The pilot records footing restoration only after observing standable actual
feet near its requested landing. That new proof can grant an exhausted crater
operation one bounded time retry after its cooldown, with original route
revalidation and cumulative dig/replan caps preserved. An unchanged retry or a
reconnect alone earns no extra window. The optional diagnostics expose this
proof and the last native navigation report. All 1,073 JavaScript checks passed,
including the exact-corner regression and single-retry/cumulative-dig guards.

The first live follow-through showed that the footing guard could still veto
all recovery for a distant visible hostile. The pilot now permits an adjacent
checked landing with threats at least twelve blocks away only when every route
cell preserves clearance (within 0.25 block). Close threats continue to veto
this helper. Guard diagnostics expose actual threat distances, active mining
and resource columns. All 1,074 JavaScript checks passed after this follow-up.

Native follow-through confirmed the exact corner was released, including an
observed footing verification, but its old staircase no longer passed full
revalidation. A fresh loaded plan from the actual supported position required
one stone removal and five steps. The single footing retry now replans from
that position with only the remaining cumulative dig allowance; it does not
revive the stale path. A changed supported native position is rechecked after
reconnection instead of losing the evidence of progress. All 1,075 JS checks
passed. No extra retry is earned once the single recovery window is consumed.

A final handoff defect was visible after native completion: excavation ended at
Y47 where it connected to a proved existing walking route, but generic cover
policy reclaimed the still-underground bot before it walked the remaining
stairs. The pilot now retains bounded walking ownership to the checked surface
approach. It rechecks the full reversible route, excludes foreign plots and
uses the existing visible-threat clearance. Air/contact survival retains
priority; committed native jumps settle before the next route step. The walkout
has a ninety-active-second cap and earns no inventory, home or recovery credit.
All 1,078 JavaScript checks passed, including walking handoff, scope/loaded-route
refusal and budget limits.

Live revision `736753c0d2e2e23a` completed the five-step crater recovery with
one confirmed stone removal, then followed the existing stairs from Y48 through
Y55/Y61/Y67 to the surface approach near Y72. The measured walkout used about
42.8 active seconds; the sampled walkout death count remained1545. The walkout
flag completed and normal survival resumed. Subsequent nearby-hostile pressure
and deaths remain a separate survival issue; this trace is not proof of a
survival-rate improvement. Paper113680 stayed ready, world/player UUIDs and risk
settings were retained, and training remained intentionally paused/off. Local
native traces are `logs/pilot-corner-recovery-*.json` and
`logs/pilot-corner-walkout-*.json`; the full JS check log remains local.

### Bedless respawn over a destroyed spawn column

A native death loop repeatedly selected [-16,69,-48], fell to Y45 and died. The
plugin's fallback respawn handler had forced the original realm spawn location
without checking current support. Bedless respawns now select the nearest
checked natural-ground column within 24 horizontal blocks of the unchanged
spawn anchor. The feet are centred over supported soil/rock, with dry clear
headroom and a supported surrounding apron. Deep crater floors more than three
blocks below the original spawn height, liquids, falling materials, vegetation,
hazards and manufactured platforms are excluded. No blocks are placed, no
supplies or health are granted, and existing living/login positions are not
relocated. Valid native bed respawns remain untouched. If no checked site
exists, the player is disconnected with an explicit unavailable-ground report
rather than deliberately selecting another midair respawn.

A fixture-only `spawn_shaft` operation and a dedicated native verifier exercise
the failure without touching production terrain. The private host has an
explicit `--respect-training-pause` option: it accepts zero training clients
only with the durable stop marker and verified paused mode/learning, preserving
all lifecycle and memory gates. Its default roster checks remain strict.

The exact compiled plugin passed an isolated Paper check: native bed sleep and
respawn, bed destruction, a 25-block shaft under the original spawn, then three
successive bedless deaths. All three respawns landed on supported neighbouring
ground with 20 health, the original spawn anchor unchanged, and the shaft still
air. These are engineered test conditions, not autonomous survival gains. The
private server/worlds were shut down and removed. All 1,078 JS and 641 Python
checks passed. Build/native evidence stays local under `logs/pilot-safe-spawn-*`.

Production verification: the tested JAR (SHA256
`a14b2df7127709f98dead6e6a582ce90677e05eb4694eef0f427fd7015c1c7f3`)
was installed during a saved Paper restart while the dashboard stayed up. The
resident resumed in the same world/player UUID scope and retained aggressive
risk settings. Its saved falling position caused one last native fall, then the
new `realm_safe_ground` respawn event selected [-19.5,70,-50.5] with verified
support while the original anchor remained [-16,69,-48]. The sampled death
counter then held at1757 with20 health as the resident walked back to its home
area and onward to approximately [-13.30,69,-76.50]. This verifies removal of
the observed falling respawn loop, not general combat or survival improvement.
Paper154980 was ready, HomeAI01 connected, and all training clients/automatic
training remained intentionally off. Local before/after/fixture evidence is
under `logs/pilot-safe-spawn-*`; no world or binary artifact was published.

### Leaving an already breached resident refuge

A new live stall at approximately [85.49,61,-158.48] retained a hidden-refuge
claim after its owned roof was already air. Repeated bounded roof-repair errors
kept returning the resident to the same failed operation despite real carried
dirt and a work-permitting threat assessment. The pilot now selects the normal
reclaim/climb exit when that owned roof is already open, the actual shaft and
surrounding dry shell still verify, the body is centred on supported footing,
headroom and players are clear, no hostile is within twelve blocks, and actual
carried dirt covers the ascent. It refuses a genuine roof, hazardous or unknown surroundings,
fluids, missing inventory, workspaces, foreign plots and bounds violations.
No shelter completion or inventory is invented; existing native retrieval,
jump-placement, exit verification and task resumption execute the work.

Unrelated ambient entity motion no longer invalidates a failed-refuge retry
hold; native enclosure, footing, inventory, health and visible-threat identities
still do. A local-only diagnostic option avoids full home/crater route searches
when inspecting a distant stuck bot. All 1,080 JavaScript checks passed,
including exhausted-repair exit and unsafe-exit refusal regressions.

The native shell checker also ran during reclamation/climbing, where it rejected
harmless air even after an exit had been selected. Departure now uses an explicit
pilot-only, world/run/owner-scoped validation hook during those two stages. It
rechecks the original floor, centred body, dry loaded surroundings, people and
close threats on every step; ordinary teachers still require the original
sealed shell. Departure proof is retained across a reconnect and never counts
as a restored seal. The pilot uses the existing explicit exit-risk assessment,
which is separate from the ordinary stay-in-cover assessment. All 1,081 JS
checks passed, including night willingness and departure through dry air gaps.

Further native inspection showed that both roof and owned supporting lip were
air. Safe departure can be refused by hostiles visible from the surface but not
from the shaft bottom; the resident must then repair protection. A bounded
pilot-only support recovery now replaces the missing owned lip with actual
carried dirt, retaining an exit reserve. Only confirmed native support placement
reopens a roof-repair window. Unchanged refused placements stay bounded; a
later destruction of a previously confirmed support is a new physical breach.

A disposable Paper test dug a real two-block shaft, placed and removed real
cover, and began with an exhausted repair record. It confirmed restoration of
both lip and roof, then reopened the roof, made a dry side breach and completed
the normal dirt ascent. Health stayed20 and lesson milestones stayed empty.
The fixture supplies and placements were engineered test conditions, not
production achievements. The fixture world/server were closed and removed.
All 1,084 JS checks passed. The live resident was attacked before the first safe
exit and died; the stalled refuge was consequently discarded on native respawn.
The last live check showed actual gathering movement again with20 health. The
old refuge's recovery is not claimed as a live success. Native test evidence is
in `logs/pilot-breach-native/report.json` and its host cleanup report.

The post-respawn live check then exposed a separate movement hold: at
[2.30,61,-71.49], the resident held jump into a one-block step with zero velocity
and an ungrounded flag despite checked dry support. The pilot now detects that
specific sustained, uncommitted stationary jump, releases controls for700ms,
and lets actual physics settle. It never writes position, velocity or grounded
state. Repeated failures enter the existing per-crossing rejection mechanism so
routes can change. Moving/committed jumps, water, burrow work and excavation are
excluded. Focused checks cover release, exclusions and bounded edge rejection.

After deployment of the movement follow-up, the live resident left the held-jump
position [2.30,61,-71.49], regained actual grounding at Y62, and continued through
[7.67,63,-73.51] to [10.92,64,-71.46]. Health remained20 and the sampled death
counter stayed1793. This confirms release of the observed motion stall, not
improved survival or neural learning. All 1,087 JS checks passed. Paper154980,
the dashboard, world/player identities and risk settings were preserved; all
training clients and automatic training remained intentionally off. The native
fixture server/worlds were verified closed and removed. Local final telemetry
is `logs/pilot-breach-final-after.json`; native motion is
`logs/pilot-blocked-jump-live.json`.

### Resource departure after repeated respawns (December 1)

An unestablished resident no longer treats its remembered, unbuilt plot as a
post-respawn destination. After native dry footing and a work-safe exposure
assessment, it can resume gathering, retaining its distant search direction and
patch experience while discarding the obsolete walking leg. This records
`resource_bootstrap_resumed`, not a verified home, shelter recovery, or completed
goal. Established homes still retain their existing return/repair recovery.

Before optional contact combat, a low-stakes resident without an established
home can request a loaded, reversible departure route that increases distance
from every visible hostile. The same avoidance constraint reaches the walking
planner, and changed threats/terrain are checked before each action. No route
means ordinary defense and cover retain control. Air escape, active burrows,
excavation, committed jumps, unsafe footing and valuable supplies retain their
guards. Low health alone does not prevent the checked departure.

Live investigation also found an isolated pocket at [-6.59,61,-37.30] blocked
by a completed escape from an older, much lower location. A different isolated
stance now permits a new bounded staircase plan; ordinary surface movement or
unchanged completed footing does not reset its budget. The live resident
removed one real dirt/grass step, reached the checked exit [-8,63,-39], and then
moved to [-8.50,64,-46.44] with the new hostile-avoiding departure message.
Health remained 2.33 and deaths remained 1,862 during those samples. Inventory
contained one dirt, not building wood; completed goals remained zero. This
verifies that escape/departure sequence, not house completion, improved survival,
or neural learning.

All 1,093 JavaScript checks passed, including new recovery persistence,
no-false-success, low-health departure, changed-threat, blocked-route and stale
crater completion cases. Only the owned resident service was reloaded. Live
revision was `94f0846504b11f1a`; Paper PID154980 and the dashboard remained
running. Training clients and automatic training remained intentionally paused;
the resident world/player UUIDs and aggressive risk settings were preserved.
Local evidence: `logs/resource-departure-before.json`,
`logs/resource-departure-live.json`, and `logs/resource-departure-js-tests.txt`.

### Committed outward resource travel

The initial departure change still allowed broad combat/cover policy to run
before the gathering expedition unless a short evasive route was available.
The resident consequently remained near spawn. For an unestablished, low-stakes
resident, a checked gathering leg now runs before those broad choices, including
after a cover/retreat phase or respawn. Its existing distant search direction
persists; a missing route still yields to defense and shelter. Walking proof and
execution use the same hostile exclusion zones. Distant mobs no longer prohibit
an entire direction merely because walking there reduces their distance, while
close melee, explosive and ranged threats retain bounded clearance. Moving
threats invalidate a leg without declaring its entire resource patch depleted.

Priority travel performs actual loaded-tree scans every three seconds and yields
to reachable harvesting. It does not infer wood from reaching a search target.
A recent checked travel landing can finish through a brief airborne flag (at
most 1.5 seconds, with actual supported landing and threat checks), rather than
starting another burrow mid-step. Active burrows/excavations, water recovery,
valuable inventory and established-home behavior retain their existing owners.
No global risk preference or training behavior changed.

The full JS suite passed 1,098 checks, including priority over broad survival,
retained direction across successive legs, distant threat clearance, actual
resource sensing and bounded landing continuation. During the first live watch,
the resident moved from the spawn area through [-47.70,63,-7.86] to
[-112.50,62,2.51], reporting 106 blocks from its home site. Deaths remained 1,878
over that observed outward trip; health was 10.52 at its end. This is verified
travel, not verified wood acquisition, house completion or a survival-rate result.
The final landing/tree-scan changes were then reloaded with the resident's actual
local burrow and world state preserved. Local samples are in
`logs/committed-departure-live.json`, with checks in
`logs/committed-departure-js-tests.txt`.

### Incidental copper pickup blocking burrow departure

The resident was sealed at [175.43,67,-136.48], health20, carrying one copper
ingot plus incidental drops and no wood. The risk policy classified any metal
as a valuable mined load, so that single ingot disabled the configured aggressive
night departure. This was an inventory-policy hold, not failed native climbing.

One to seven ordinary copper ingots now remain low stakes; eight or more form a
protected reserve, including split stacks. Copper ores/raw copper/blocks, other
metals and gems, enchanted items, equipment and existing supply thresholds keep
their protection. The actual pickup is retained. This affects the resident's
opt-in policy only; ordinary training clients have no such hook. Creeper, loaded
footing, roof, real exit dirt and other physical departure guards are unchanged.

All 1,100 JS checks passed, including reserve boundaries, mixed stacks, protected
ores/equipment and a clear aggressive night departure with one ingot that still
refuses a nearby creeper. After reloading only the resident service, live revision
`73928b1c8b4339d9` opened/reclaimed its owned roof/lip, collected two real dirt,
climbed from Y67 to Y69 and resumed a checked wood-search leg about218 blocks
from its home site. Health remained20, deaths1921, and the copper was retained.
This confirms that departure, not wood acquisition or improved survival rates.
Evidence remains local in `logs/pilot-copper-burrow-before.json`,
`logs/pilot-copper-burrow-live.json` and `logs/pilot-copper-burrow-js-tests.txt`.

The remainder of that same live watch did not sustain survival: after the
verified full-health climb, health fell to18 during surface travel, followed by
death1922 and an actual respawn. The next sample showed resumed resource travel
without an active burrow, health14.17. The classification fix released the
observed shelter hold; it did not solve the subsequent surface survival failure.

### User-requested fresh woodland start (December 1)

The user explicitly requested restarting in a completely new area because the
old spawn region was depleted. This was an operator relocation, not autonomous
exploration or a lesson success. The existing persistent world and player UUIDs
were retained. A native biome search near [2048,2048] and spectator terrain survey
found a dry, naturally flat house clearing at [2087,69,2083]. Loaded native scans
verified198 log blocks across41 log-bearing columns within64 horizontal blocks;
the nearest was27.02 blocks from the site. No trees, items, pads or terrain were
created, and health, inventory, time and survival difficulty were not supplied
or reset.

The world's native fallback spawn and the resident's unbuilt house plan now
point to that clearing. Its boundary expanded from512 to8192 to include both
the preserved old area and fresh woodland; the controller still works within
its usual bounded240-block radius around the new spawn. Old site-specific routes,
refuge/mining operations, storage claims and incomplete construction intent were
archived locally and cleared from active planning so they cannot pull him back
to the crater. Gathering experience, replanting records, identity, risk settings,
historical counters and observed-day history were retained. The intervention is
explicitly counted as operator assistance, with no completed goal awarded.

Only the resident service was paused/restarted. Paper and the dashboard stayed
running; the other bots and automatic training stayed intentionally off. Temporary
operator/spectator access used for the requested survey was removed, survival
mode restored, and the resident resumed at the new location. Evidence and the
full prior state remain local in `logs/pilot-relocation-report.json`,
`logs/pilot-relocation-before.json`, `logs/pilot-relocation-final.json` and the
timestamped state archive named in the report. This verifies a supplied new
starting location with actual nearby wood, not autonomous material acquisition.

The first post-resume native telemetry did verify subsequent acquisition:
HomeAI01 carried two actual oak logs at [2095.10,70,2082.52], health20, with
the message `Collecting harvested wood at its actual height`. The house claim
remained at the new clearing and completed goals remained zero. World/player,
risk settings and gathering-memory update count matched the pre-relocation
record; Paper PID154980 was unchanged, with zero training bots and training off.

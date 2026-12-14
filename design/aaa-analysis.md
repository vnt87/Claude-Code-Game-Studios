# Basalt Crusade — Deep Analysis & AAA Roadmap

> Goal: grow `prototypes/basalt-crusade/` from a verified one-shot prototype
> into a **AAA-quality** mobile tactics game. "AAA" here means production
> value (animation, VFX, audio, polish), tactical depth, content volume and
> a retention loop — not photorealism.

---

## 1. Current-state scorecard

Assessed against the code as it stands (1,519 lines of JS, 14 Codex-generated
assets, zero console errors, full click-through verified).

| Pillar | Score | Where it stands |
|---|---|---|
| Core tactical loop | 6/10 | Select → move → attack works and reads well. One attack type, no statuses, no terrain effects, no objectives, greedy nearest-target AI with no telegraphing. |
| Content | 3/10 | 3 missions, 6 unit archetypes, one board size, one map family. |
| Meta progression | 4/10 | XP/levels, currency, unlock chain, persistence. No sinks, no gear, no promotion, no collection, no dailies. |
| Art & animation | 5/10 | Style is consistent and on-reference, but everything is a **static PNG**: no idle, attack, hit or death poses; no particles; no UI motion. |
| Audio | 2/10 | WebAudio blips only. No music, no per-action SFX, no settings. |
| UX & juice | 5/10 | Solid navy/gold panels and clear zones. No tutorial, no damage preview, no undo, no screen transitions, no reward count-ups. |
| Technical foundation | 6/10 | Clean vanilla JS, data-driven config, seeded RNG, merge-safe saves. But `battle.js` is a 536-line monolith mixing rules, AI, animation and drawing; screens are a string switch; abilities are per-type `if` chains. |
| Platform | 6/10 | DPR-aware portrait canvas, touch-friendly. Untouched on a real phone; no haptics, safe areas or store wrapper. |

**Verdict:** the prototype proves the loop and the look. What separates it
from AAA is (a) *feel* — motion, sound, feedback; (b) *depth* — the tactical
and meta systems the reference screenshots imply; (c) *volume* — content the
roadmap below sequences.

---

## 2. Gap analysis vs. the reference screenshots

Everything the screenshots show that the prototype does not yet have:

| Reference element | Implied feature | Status |
|---|---|---|
| Char screen: gear slots, item grid, "3/85" shards | Equipment + shard-based promotion | Missing |
| Char screen: ability icons, energy costs, star ranks | Richer ability kit per unit | Partial (1 ability each) |
| Battle: bridges, water, grass cover, ruins, lava | Terrain modifiers & blockers | Tiles exist, no effects |
| Battle: boss banner with icons/stats (Vindicta/Makhoteb) | Enemy leader panels, faction traits | Missing |
| Battle: action buttons top-right, move/attack arrows | Active-skill bar, facing | Partial |
| Campaign: "174/210" node progress, mirror campaigns | Star/node campaign map + hard mode | Missing (linear cards) |
| Dialogue screen with portrait + "TAP TO CONTINUE" | Story interludes between battles | Missing |
| Arena: "Honour Guard League", rating points, position | Async PvP league | Missing |
| Boss slain: guild raid tiers, damage dealt, crates | Guild/boss raid mode | Missing |
| Top bar: energy vials 100/100, multiple currencies | Energy + economy sinks | Partial (2 currencies, no sink) |

---

## 3. Improvement areas (by pillar)

### 3.1 Feel & juice — the biggest AAA lever
- **Procedural animation on the existing sprites** first: idle bob/breathe,
  attack wind-up + lean, hit squash + flash, death topple + fade, spawn
  drop-in. This alone converts ~80% of the "static" feeling for zero new art.
- **Frame/pose animation** second: extend the Codex pipeline to generate
  4–6 pose sheets per unit (idle/attack/hit/death) or move to Spine/DragonBones
  if the studio commits to animated rigs.
- **Particle VFX**: muzzle flash, plasma bolts with trails, impact sparks,
  slash arcs, lava embers, dust on footfalls, heal motes, death smoke.
- **Hit-stop** (30–60 ms freeze on connect), stronger shake falloff, crit
  flashes, kill-cam zoom on the finishing blow.
- **UI motion**: screen wipes between campaign/battle, ribbon sweep-in,
  reward count-ups, chest-opening reveal, button press states.
- **Ambient world motion**: parallax foliage vignette (screenshots 3/9),
  pulsing lava (already started), drifting embers, god rays.

### 3.2 Audio
- Per-action SFX set (footstep, melee, plasma, stomp, heal, death, boss roar,
  UI click/hover, victory/defeat stingers) replacing blips.
- Music: campaign theme, battle theme, boss theme; layered intensity that
  adds instruments as turn count rises.
- Settings: music/SFX volume, mute; haptics on mobile where supported.

### 3.3 Tactical depth
- **Statuses & modifiers**: cover (grass/ruins +DEF), burn (lava), rend,
  suppress, morale, regen auras — driven by a data table, not code per unit.
- **Terrain as a system**: chokepoints (bridges/water in screenshots 9/10),
  LOS blockers for ranged, deploy-zone rules per mission.
- **Combat richness**: crits, flanking bonus, overwatch reactions, damage
  preview tooltip before committing an attack, undo-move-before-attack.
- **Objectives beyond "slain all"**: hold N turns, escort, assassination,
  relay defense, boss raid with damage tiers (screenshot 8).
- **AI telegraphing**: show each enemy's intended move/attack range on its
  turn-start; threat heatmap toggle; difficulty tiers (Recruit/Veteran/Crusade).
- **Roster & roles**: tank / ranged DPS / sniper / support / summoner per
  faction; faction synergies (e.g. Necron/Ork/Chaos/Sororitas/Astra panels).

### 3.4 Content volume
- Campaign **node map with stars** and per-node modifiers (screenshot 4),
  mirror/hard variants, 3–4 biomes matching the references (forest, desert
  canyon, hive night, chaos wasteland).
- Story interludes: portrait dialogue cards between battles (screenshot 5).
- 12+ units across factions, 15+ missions, 3 boss encounters.

### 3.5 Meta, economy & live modes
- **Gear & items**: 3 equipment slots per unit + crafting mats (screenshot 1
  item grid); **shard promotion** ("3/85") raising star rank.
- **Crate opening** with reveal animation; shop as the currency sink;
  energy system gating runs (screenshot 4 vials).
- **Arena league**: async PvP with rating points and ladder position
  (screenshot 7) — replayable seeded battles make this cheap.
- **Guild/boss raid**: weekly tiered boss with damage scoreboard and crate
  rewards (screenshot 8).
- Dailies/first-win bonuses for the retention loop.

### 3.6 UX, onboarding & accessibility
- Interactive tutorial battle (first mission as guided steps).
- Tooltips everywhere (stats, abilities, terrain), battle log.
- Speed controls (1x/2x/auto) and an "end all remaining turns" safety.
- Settings screen: volume, language, colorblind palette, text scale.
- Save schema versioning + migration (today's merge helps but has no version).

### 3.7 Technical foundation (refactors that pay for the above)
- **Split `battle.js` (536 lines) into systems**: `turn-system`, `combat`
  (resolver + statuses), `ai`, `animator` (scheduler), `battle-view`.
  Communicate through a small **event bus** so VFX/audio subscribe without
  touching rules code.
- **Data-driven abilities**: abilities become effect lists
  (`[{type:'damage',mult:0.6,area:2}, {type:'status',...}]`) instead of
  per-type `if` chains — content then lands as JSON, matching the studio's
  `assets/data/**/*.json` convention.
- **Scene/state machine** replacing the string switch, with a transition
  manager (wipes, fades) — prerequisite for UI motion.
- **Asset pipeline**: atlas the 14 PNGs (they are ~2 MP each, ~30 MB total;
  downscale to 512–1024 px), lazy-load per screen, pool particles/floaters.
- **Determinism**: seeded RNG exists; extend to full battle replay/ghosts
  (needed for arena) and keep logic off `setTimeout` (template convention).
- **Localization**: string table now, languages later.
- **Growth path**: when the refactor lands, the template's natural next step
  is Vite + TypeScript with values in data files; if app-store/mobile-native
  becomes the goal, Godot 4 is the engine migration candidate (particles,
  animation rigging, export targets) — decide at the Phase 3 gate, not now.

---

## 4. Prioritized roadmap

Each phase ends at a "AAA gate" — a checkable quality bar.

### Phase 0 — Juice pass (highest perceived-quality jump, no new content)
Procedural unit animation, particles, hit-stop, screen transitions, SFX set,
music bed, reward count-ups, ambient motion.
**Gate:** a 30-second battle clip "feels premium" side-by-side with the
references; every action has sound + motion + feedback.

### Phase 1 — Tactical depth
Status system, terrain modifiers, crits/flank/overwatch, damage preview,
undo, AI telegraphs + difficulty tiers, 4 new units with roles, objective
variants, 6 new missions across 2 new biomes.
**Gate:** a battle where terrain, statuses and objectives all matter;
3 difficulty tiers beatable by the same squad.

### Phase 2 — Meta & story
Node-map campaign with stars, gear slots + crafting, shard promotion,
crates + shop sinks, energy, story interludes, tutorial battle, settings
(accessibility + audio), save versioning. Refactor battle.js into systems
and move abilities to data files **during** this phase.
**Gate:** a 2-hour session with a real progression curve and something to
spend currencies on; new units/abilities added as data, not code.

### Phase 3 — Live modes & scale
Arena league (async ghosts from seeded battles), guild/boss raid with
damage tiers, dailies, 12+ unit roster, 15+ missions, full biome set.
**Gate:** retention loop playable start-to-finish; content authoring is
data-only.

### Phase 4 — Production AAA & platform
Pose/rig animation pipeline (Spine or pose sheets via Codex), full score,
localization, perf pass (atlas, pooling, mobile), real-device QA, wrapper
(Capacitor) or Godot migration decision, store prep.
**Gate:** plays at 60 fps on a mid-range phone; store-ready build.

---

## 5. Decision points (need your call)

1. **Engine horizon** — stay on vanilla web canvas (fast iteration, current
   stack) vs. migrate to Vite+TypeScript at Phase 2 vs. Godot 4 at Phase 4
   for mobile-native export. *Recommendation: stay web now, decide at the
   Phase 3 gate with real content in hand.*
2. **Animation pipeline** — procedural-only (cheap, fast) vs. pose sheets
   via the existing Codex pipeline (medium) vs. Spine/DragonBones rigs
   (costly, most flexible). *Recommendation: procedural first, pose sheets
   for heroes in Phase 4.*
3. **AAA scope** — mobile-production-value (recommended, matches the
   references) vs. pushing toward 3D/pre-rendered backgrounds.
4. **Live-ops ambition** — arena + guild raids add real scope; cut them if
   the goal is a finished campaign game rather than a service game.
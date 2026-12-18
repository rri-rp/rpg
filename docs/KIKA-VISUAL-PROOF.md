# OUTLIERS Sprint 01 — Kika Visual Proof & Choreography Spec

Status: **spec for Director approval; no final art in this document.**
Scope: repo `rri-rp/rpg`, issue #1. Branch from `sprint-01-integration`, PR back to
`sprint-01-integration`. This document is written into staging for the parent to push;
it makes no GitHub writes itself.

## 0. Hard constraints (do not relitigate here)

- **Kit is approved and fixed.** Six actions: Impulse (basic), Bias, Inertia,
  Borrowed Motion, Current, Open Flow. Nothing in this spec invents, renames,
  re-prices, or re-balances an action. Where a number is needed for timing, it is a
  *presentation* number (ms, px), never a gameplay number.
- **Identity is not owned here.** Kika: small/fragile, brown skin, puffy curly brown
  hair, 02 outfit, no weapon. The identity master is owned by ChatGPT, issue #4.
  This spec lists the poses and reads that master must support; it does not redesign
  her, settle hairstyle/costume finals, or approve a look.
- **Outcome is independent of animation.** `engine.mjs` resolves the action and emits
  events; presentation only plays them back. If every animation below were deleted,
  the battle result, HP, energy, statuses, and turn order would be identical.
  `ui.mjs` is a temporary consumer of those events and `style.css` a temporary skin;
  neither is the visual system (see `VISUAL-SYSTEM.md`).
- **Stage (S01-02, locked):** 844×390 design viewport, ground line at 72% of stage
  height, heroes at x = 10 / 22 / 34%, enemies at 62 / 72 / 83 / 93%, center approach
  lane 42–58%, Kika ≈150px tall on stage, pose canvas 512×768 feet-anchored
  (bottom-center), timing ≤1.6s per action and ≤0.9s per basic.
- **Sequence grammar (every action):**
  anticipate → commit → travel → impact → return → resolve.
  Beats may be zero-length for stationary casts, but they may not reorder.

## 1. Event contract this spec consumes

Presentation reads only what `engine.mjs` emits. Event fields:

| Field | Meaning for presentation |
|---|---|
| `type` | Which beat set to play (e.g. damage, status applied/expired, initiative change, heal/regen, restriction). Presentation never infers a type the engine did not emit. |
| `actorId` | Who commits the pose / cast origin. |
| `targetId` | Impact anchor and persistent-status owner. For team/field actions the engine emits one event per affected unit; presentation staggers them (see Current / Open Flow) rather than inventing a group event. |
| `actionId` | Selects the row in §3 (pose, VFX keys, timing table). Unknown `actionId` → generic fallback (§7), never a crash and never a guessed effect. |
| `amount` | The numeral to render (damage / heal / magnitude). Rendered exactly as emitted; presentation does not round, sign-flip, or recompute it. Absent/zero amount → no numeral, VFX still plays. |
| `assignedTo` | Where a persistent effect/status is attached for its lifetime (may differ from `targetId` for transferred/anchored effects). Persistent visuals in §3 key off `assignedTo`; impact visuals key off `targetId`. |

Rules:

1. **Play in emitted order.** Presentation queues events and plays them sequentially;
   it does not sort, merge, or drop events to make a prettier sequence. The one
   allowed liberty is the fixed per-target stagger inside Current/Open Flow, which
   changes start offsets only, not order or outcome.
2. **Skip/speed never changes state.** 2× speed and tap-to-skip (enemy turns)
   compress or cut presentation beats only. State shown after resolve is always the
   engine's state, read fresh at resolve — never accumulated from animation.
3. **Persistent visuals are state, not animation.** Rings, bands, chevrons, and
   restriction indicators exist while the engine says the status exists and vanish
   on the expiry/consumption event. No timer in presentation removes them.
4. **Illegal/unaffordable actions emit no action event**, so they get no choreography:
   shake + caption reason only (see `VISUAL-SYSTEM.md` targeting states).

## 2. Pose needs (against the issue #4 identity master)

Canvas 512×768, transparent, feet anchored bottom-center, facing right as authored.
No blind mirroring where the 02 outfit/marking is asymmetric. On stage Kika renders
≈150px tall; relative scale is data, never baked into art.

| Pose key | Used by | Read it must carry at 150px |
|---|---|---|
| `idle` | default, return/resolve landing | Light, bounce-ready, fragile — weight high, guard low/open, empty hands visible. Must read *unarmored and unarmed* against Grit/Protocol silhouettes. |
| `basic` | Impulse commit/impact | Stationary hand thrust: one palm driven forward at chest height, other arm counterbalancing back, torso rotated into the push, feet planted (no step — see §3.1). Palm is the VFX origin anchor. |
| `cast` | Bias, Inertia, Borrowed Motion commit | Two-hand cast: both hands up/open, palms shaping an invisible current, head/eyes toward target side. One shared pose; the three actions are distinguished by VFX + target glyph, not by three near-identical poses. |
| `cast-sweep` | Current commit | One arm swept wide across the body toward her own team (leftward arc), torso open. Direction of the sweep is the meaning: flow across allies. |
| `cast-expansive` | Open Flow commit | Both arms thrown wide/up, chest open, whole-body expansion. Largest silhouette Kika ever makes — reserved for Open Flow so the field-wide read is unmistakable. |
| `sprint` (cycle) | melee approach/recovery grammar (§5) | 4-frame cycle minimum (contact / passing / contact-mirror / passing), forward lean, arms pumping, hair lagging behind motion. Kika herself does not sprint for her own kit (Impulse is stationary); the cycle is specified here because the grammar is shared and because Borrowed Motion's restriction must be readable against a sprinting foe (§3.4). If final art defers the cycle, §5 fallback applies. |
| `hurt` (optional) | impact reaction when Kika is target | Recoil/flinch. Fallback if absent: idle + white flash + 6px recoil tween. |
| `down` (optional) | defeated | Fallback if absent: idle desaturated + tilt, HP 0, ribbon chip greyed. |

Anchors presentation needs from the master/pose pack (normalized to the 512×768
canvas): `feet` (bottom-center), `chest` (impact/numeral), `palm` (Impulse/cast
origin), `head` (status icons, chevrons). If an anchor is missing, presentation
falls back to chest height at sprite center — it does not block on art.

## 3. Per-ability visual treatment

Timing beats are milliseconds from action start at 1×. Totals respect ≤900ms
(basic) and ≤1600ms (everything else). `travel` for Kika's kit is VFX travel —
she never leaves her slot for her own actions. That stillness is character: the
smallest body on stage moves other people's motion.

VFX keys are files under `assets/vfx/` as SVG (see manifest in `VISUAL-SYSTEM.md`):
`impact-burst`, `motion-swirl`, `pulse-ripple`, `chevron-light`, `chevron-drag`,
`damping-ring`, `constriction-bands`, `flow-wave`, `open-field`, `speed-lines`.
All are parameterised by color/scale/duration/anchor from data; no per-ability
animation code.

Icon keys are `assets/icons/kika-<action>.svg` (single glyph, orange/teal on navy;
label, cost, and numbers are UI text, never baked in):
`kika-impulse`, `kika-bias`, `kika-inertia`, `kika-borrowed-motion`,
`kika-current`, `kika-open-flow`.

### 3.1 Impulse — basic, stationary

- **Origin:** Kika's palm anchor, in her home slot (x = 10%). Feet planted; no
  approach, no sprint, no lane entry. This is the deliberate exception to melee
  grammar and must stay visually distinct from a Striker/Grit approach.
- **Trajectory:** a pale motion pulse (`pulse-ripple`, pale lavender-white, low
  opacity core) leaves the palm and travels in a straight line to the target's
  chest anchor. Slight downward arc is forbidden — straight reads as *pushed air*,
  arc reads as projectile.
- **Impact:** ripple expands across the target's torso (`pulse-ripple` scaled up,
  fading), small `impact-burst` only if `amount` is heavy per engine event;
  otherwise no burst — Impulse is pressure, not explosion. Target recoils 6px,
  damage numeral pops at chest.
- **Persistent:** none.
- **Timing:** anticipate 0–90 (ring under Kika, caption) → commit 90–200 (pose swap
  to `basic`, thrust) → travel 200–430 (pulse crosses stage; duration scales with
  slot distance, clamped 180–260ms so far targets don't feel laggy) → impact
  430–620 (ripple + numeral + recoil) → return 620–760 (pose back to `idle`,
  thrust arm settles) → resolve 760–850 (HP tween done, ribbon advances).
  **Total ≈850ms ≤ 900ms.**
- **Events:** damage event (`actorId`=Kika, `targetId`, `actionId=impulse`,
  `amount`) drives travel→impact; numeral = `amount` verbatim.

### 3.2 Bias — cast; Light (ally) / Drag (enemy)

One action, two target-side reads. The glyph direction is the entire meaning, so it
is never left to color alone.

- **Origin:** `cast` pose; `motion-swirl` blooms around Kika's hands (small,
  0.6× sprite width) to mark commit.
- **Trajectory:** a short chevron stream travels from Kika to the target —
  `chevron-light` pointing **up** for an ally, `chevron-drag` pointing **down**
  for an enemy. Chevrons move in their pointing direction as they travel, so even
  a frozen frame reads correctly.
- **Impact:** chevrons stack onto the target (three chevrons, staggered 60ms) and
  settle into the persistent state; no impact burst, no recoil — Bias changes
  *when* you move, it does not hit you. Turn-ribbon chip for the target slides to
  its new initiative position during impact (see `VISUAL-SYSTEM.md`).
- **Persistent:** a single small chevron glyph (up = Light, down = Drag) in the
  status row under the target's HP for as long as the engine holds the status,
  plus a faint matching tint on the ribbon chip. No full-body aura — at 7 units,
  auras become noise.
- **Timing:** anticipate 0–110 → commit 110–300 (`cast` + swirl) → travel 300–560
  (chevron stream) → impact 560–900 (stack + ribbon slide) → return 900–1080
  (`idle`) → resolve 1080–1200. **Total ≈1200ms.**
- **Events:** status-applied event with `assignedTo` = the biased unit; initiative
  change event drives the ribbon slide. Presentation does not compute the new
  order — it animates chips to the order the engine reports.

### 3.3 Inertia — cast + damping ring (ally/self)

- **Origin:** `cast` pose + `motion-swirl` as Bias (shared cast language).
- **Trajectory:** a soft ring (`damping-ring`, teal, broken/segmented stroke)
  travels to the ally (or blooms in place for self-target; travel beat = 0) and
  expands to encircle them at torso height.
- **Impact:** ring contracts once (a visible *settle*, like motion being absorbed)
  and locks to the unit. No numeral unless the engine emits one.
- **Persistent:** the damping ring stays around the unit, slowly rotating segment
  gaps, until the **eligible impact** consumes it: on that damage event the ring
  flashes, absorbs inward (contracts to chest anchor), and disappears *as part of
  that impact's beat* — the disappearance is the feedback that Inertia did its job.
  If it expires any other way, it fades over 300ms on the expiry event. Presentation
  never decides eligibility; it reacts to the consumption/expiry event.
- **Timing (apply):** anticipate 0–110 → commit 110–300 → travel 300–540 → impact
  540–820 (expand + settle) → return 820–1000 → resolve 1000–1120.
  **Total ≈1120ms.** Consumption adds no extra beat to the consuming action: ring
  flash/contraction runs inside that action's impact window (≤250ms overlay).
- **Events:** status-applied (`assignedTo` = ring owner); later, status-consumed or
  status-expired for the same `assignedTo` removes the ring.

### 3.4 Borrowed Motion — cast + constriction bands (foe)

- **Origin:** `cast` pose; `motion-swirl` here is drawn *inward* (spiral direction
  reversed vs Bias/Inertia) — she is taking motion, not giving it. Same asset,
  data parameter `direction: in`.
- **Trajectory:** `constriction-bands` (two/three horizontal bands) travel to the
  foe and snap shut around torso and legs in sequence (torso first, legs 80ms
  later).
- **Impact:** bands tighten once (scale 1.06 → 1.0, 120ms), target does a small
  checked-motion flinch (2px, not the 6px damage recoil — nothing hit them).
- **Persistent:** bands remain on the foe plus a **movement-special restriction
  indicator** in the status row (band glyph with a struck-through speed-lines
  mark) through the foe's next activation. Critical readability point: the
  restriction is on *movement specials*, not on acting or on the basic approach.
  Therefore (a) the indicator must not look like stun (no stars, no greyed ribbon
  chip — the foe still takes their turn), and (b) when that foe later makes a
  legal basic approach, it plays the plain sprint grammar of §5 with **no**
  `speed-lines` — the absence of speed lines is the visual proof the restriction
  is working, and a movement special attempted while restricted is rejected by
  the engine (shake + caption), never animated.
- **Timing:** anticipate 0–110 → commit 110–320 (inward swirl) → travel 320–580 →
  impact 580–920 (bands snap + tighten) → return 920–1100 → resolve 1100–1220.
  **Total ≈1220ms.** Bands/indicator clear on the engine's expiry event after the
  foe's next activation resolves — not on a presentation timer.
- **Events:** status-applied (`assignedTo` = restricted foe); expiry after that
  foe's next activation. The restriction indicator keys off the same status.

### 3.5 Current — sweep cast, allied team

- **Origin:** `cast-sweep` pose; the sweep arm is the origin. `flow-wave` (broad,
  low, horizontal wave band) spawns at Kika and rolls **left-to-right across the
  allied team only**, passing through each ally slot in order. It never crosses
  the center lane into enemy slots — the wave dying at the lane edge is the read
  that this is team-only.
- **Trajectory/impact:** as the wave front reaches each ally, that ally gets a
  brief upward chevron lift (`chevron-light`, single, small) and a **next-round
  initiative mark**: a small chevron badge appears on their ribbon chip (and a
  matching mini-mark in the status row) indicating the pending next-round effect.
  Per-ally stagger is the wave's travel, ~140ms per slot — allies are not hit
  simultaneously, the flow visibly *reaches* them.
- **Persistent:** initiative marks persist until the next round's order is set, then
  clear as the ribbon re-sorts on the engine's initiative event. No body aura.
- **Timing:** anticipate 0–120 → commit 120–340 (sweep) → travel 340–900 (wave
  crosses three hero slots) → impact 900–1180 (final ally lift + all marks set) →
  return 1180–1340 (`idle`) → resolve 1340–1480. **Total ≈1480ms ≤ 1600ms.**
  (If Kika is the only ally standing, travel shortens; total shrinks, never grows.)
- **Events:** one status/initiative-mark event per ally (`assignedTo` = each ally),
  played in emitted order with the wave stagger; a later round-start initiative
  event clears marks and re-sorts the ribbon.

### 3.6 Open Flow — expansive gesture, both squads

The biggest visual Kika owns, and the only one that touches everyone. It must read
as *field*, not as two Currents.

- **Origin:** `cast-expansive` pose; `open-field` blooms from Kika as a broad,
  translucent field that expands to cover **both squads** (full stage width,
  ground-hugging, ~45% stage height), then settles into a faint persistent wash
  for the effect's duration as reported by the engine.
- **Trajectory/impact:** the field front passes ally slots then enemy slots (it
  starts at Kika, x = 10%, so allies are reached first — geography, not favoritism).
  On contact each unit gets its **distinct initiative cue**: allies get the upward
  `chevron-light` lift, enemies get the downward `chevron-drag` press — same
  up/down language as Bias, so the player reads Open Flow's split effect with zero
  new vocabulary. Ribbon chips slide to the new order as each side's cues land.
- **Regen pulse:** on the engine's regen event(s), a soft upward pulse
  (`pulse-ripple` recolored teal-green, rising rather than expanding) plays on each
  affected unit with the heal numeral (`amount`, teal). Regen pulses are separate
  beats from the field bloom; presentation plays them when emitted (activation,
  round tick — engine's call), each ≤600ms, staggered 100ms per unit, and never
  blocks the active unit's action choreography beyond the resolve beat.
- **Persistent:** faint field wash + per-unit chevron marks (up ally / down enemy)
  in status rows and on ribbon chips until expiry; wash fades on the expiry event.
  The wash is capped at low opacity (≤18%) so HP numerals and targeting rings stay
  legible over it.
- **Timing (cast):** anticipate 0–140 → commit 140–420 (expansive pose, field
  spawn) → travel 420–980 (field front crosses both squads) → impact 980–1300
  (cues land, ribbon re-sorts) → return 1300–1440 → resolve 1440–1580.
  **Total ≈1580ms ≤ 1600ms** — this is the budget ceiling case; if playtest finds it
  long, cut travel, never the cue stagger (the stagger is the readability).
- **Events:** field/status-applied per unit (`assignedTo` each), initiative events
  for ribbon, regen events with `amount` for pulses. Presentation assumes nothing
  about who benefits from regen — it renders emitted events only.

## 4. Readability rules (all Kika actions, and the shared grammar)

1. **Direction is meaning.** Up = faster/ally-favored, down = slower/restricted.
   Never use chevrons decoratively; never flip them for variety.
2. **Color is redundant, never sole carrier.** Light teal / Drag orange-red is
   always paired with chevron direction; restriction pairs bands with the
   struck-speed-lines glyph; Inertia pairs ring shape with the status icon.
   The game must read in grayscale screenshots.
3. **Stillness vs motion.** Kika's kit = stationary body + traveling VFX.
   Melee = traveling body + contact VFX. A player should classify any action
   within the commit beat.
4. **One persistent glyph per status, in the status row**, max 4 shown, tap =
   tooltip (per S01-02). Body-attached persistents (ring, bands, field wash) are
   the exception and are reserved for Inertia, Borrowed Motion, Open Flow —
   the three whose *location on the body* is the information.
5. **Numerals only from `amount`.** No numeral for pure initiative/status effects;
   ribbon movement is that feedback. Heal/regen numerals teal, damage white
   (orange heavy), blocked/reduced grey with shield glyph.
6. **Caption names the effect in words** on commit ("Kika — Borrowed Motion:
   Striker's movement specials are restricted.") so first-time players learn the
   glyph language from text, then stop needing it.
7. **Nothing occludes HP.** VFX render below HP numerals/bars and below the turn
   ribbon; field wash below unit sprites' upper halves (see layer order in
   `VISUAL-SYSTEM.md`).

## 5. Melee sprint-to-target / action / recovery grammar (shared)

Applies to Grit (Combination/Uppercut), Striker (Strike/Rush/Power Strike),
Bulwark (Bash), and any future melee basic/special. Kika's Impulse is explicitly
**not** this grammar (§3.1).

1. **Anticipate (0–100ms):** actor ring + caption; actor turns to face target.
2. **Approach / sprint (100–380ms):** actor tweens from home slot into the center
   lane to target-adjacent x (target x ∓ 9% stage width; heroes stop left of the
   target, enemies right of theirs), playing the `sprint` cycle (4-frame loop,
   ~90ms/frame) with a slight forward lean and contact shadow tracking beneath.
   Ease-out arrival — decelerate into striking range, no overshoot past the target.
   - **Movement specials** (e.g. Rush) add `speed-lines` trailing the actor and a
     longer/faster travel (up to 340ms over a longer distance). **Basic approach
     has no speed lines, ever.** This contrast is load-bearing for Borrowed
     Motion (§3.4): restricted foe = plain sprint; unrestricted movement special
     = speed lines. Do not add speed lines to basics for juice.
   - Fallback if no sprint cycle exists for a unit: `idle` pose + lean + bob tween
     (2 cycles) along the same path/timing. Timing and destination do not change.
3. **Action / strike (380–620ms):** pose swap to `basic`/`power` at arrival
   (no pose swap mid-sprint), strike beat, `impact-burst` at the contact anchor
   (target chest/edge nearest actor), target recoil 6px away from actor, numeral.
4. **Recovery / return (620–880ms):** actor turns (or back-steps facing target for
   grapplers, §6) and sprints/tweens home on the same path, pose back to `idle`
   on arrival. No second strike, no lingering in the lane — the lane empties every
   action so the next actor's approach reads clean.
5. **Resolve (880–1000ms):** HP/status settle, ribbon advance.
   **Total ≈1000ms** for a melee special; melee **basics compress** approach to
   200ms and recovery to 180ms for **≈850ms ≤ 900ms**. Bulwark's larger sprite may
   use the full special timing even on Bash if the basic timing reads as teleporting
   mass — Director call, flagged in §8.

Collision rule: only one actor occupies the lane at a time (events play
sequentially, §1), so no lane arbitration is needed in presentation.

## 6. Grapple / ranged / support choreography summary

Full per-unit kits are other specs' business; the shared grammar is fixed here so
Kika's reads stay distinct from them.

- **Grapple (Grit Clinch/Pursuit/Overthrow):** melee approach (§5) → `power`
  clinch pose → grapple-lock ring + tether line actor↔target persists while the
  restriction holds; target pulled ~4% stage width toward Grit; recovery is a
  back-step home *facing* the target (he does not turn his back on a clinch).
  Overthrow: target arcs (rotation ±12°) to a displaced marker, lands with dust
  burst; ribbon chip slides to round end. Grapple persistents (tether) vs Kika's
  bands: tether connects two units, bands bind one — never interchangeable.
- **Ranged (Protocol Utility Pulse, Mender Pulse):** actor stays home (like Kika),
  `basic`/`power` pose, projectile tween ~180ms to target chest, burst on hit.
  Distinguished from Impulse by a visible projectile body and burst; Impulse is a
  pale pulse + ripple with no projectile and (usually) no burst. Guard-drone
  interception visibly redirects the projectile to the drone with a shield pulse.
- **Support / cast (Mender Repair/Reinforce, Bulwark Brace/Intercept, Protocol
  Emergency Override, deploys):** actor `power` pose at home, effect glyph blooms
  or travels to target(s); heal = teal numeral + sparkle; shield/guard = pip +
  number, not a body bubble (Inertia's ring is the only body bubble, so it can't
  be confused with generic shielding); deployables arc to their hover slot with a
  deploy ring and then idle-bob. Initiative-affecting support always animates the
  ribbon — same rule as Bias/Current/Open Flow.

## 7. Fallbacks & failure behavior

- Unknown `actionId`: generic cast — actor `power` pose (or `basic` if no power
  pose), `motion-swirl` at actor, `impact-burst` at target, numeral if `amount`
  present, 900ms total. Logs a console warning naming the `actionId`; never blocks
  the queue.
- Missing VFX/icon file: render nothing for that layer, keep timing beats (so
  pacing is identical), warn once per key. A missing asset must never stall a turn.
- Missing pose: `idle` + flash/recoil fallbacks per §2.
- Reduced motion / 2× / skip: beats scale or cut; persistent statuses, numerals,
  and final state always render. Skip lands on resolve state immediately.

## 8. Director approval gates & blockers

**Approval needed:**
1. Impulse as stationary pulse (no approach) vs any step-in — spec assumes fully
   stationary per approved kit description.
2. Shared `cast` pose for Bias/Inertia/Borrowed Motion (VFX-differentiated) vs
   three distinct cast poses — spec assumes shared, for art budget.
3. `cast-sweep` and `cast-expansive` as two additional poses beyond
   idle/basic/cast — spec assumes yes; collapsing them into `cast` would weaken
   Current vs Open Flow distinction.
4. Sprint cycle (4 frames) in Sprint 01 art scope vs lean+bob fallback (§5) —
   spec assumes cycle for melee units, fallback acceptable for proof.
5. Bulwark Bash timing exception (§5) if basic timing reads wrong at his scale.
6. Open Flow cast at ≈1580ms (near ceiling) vs trimming travel — spec keeps the
   cue stagger and flags total length for playtest.

**Blockers (not this spec's to clear):**
- Kika identity master (ChatGPT, issue #4) — poses in §2 cannot go to final art
  until it lands; this spec is written so it doesn't have to wait.
- Engine event names/`actionId` string values are engineering's to confirm against
  `engine.mjs`; §1 fixes the fields presentation consumes, and §3 uses kit names
  as the assumed IDs. If emitted IDs differ, only the mapping table changes.
- All gameplay numbers (amounts, costs, durations in activations/rounds) remain
  playtest calibration; nothing here sets them.

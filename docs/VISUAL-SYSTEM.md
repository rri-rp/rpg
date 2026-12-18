# OUTLIERS Sprint 01 — Visual System Spec (Level One)

Status: **spec for Director approval before final asset production.**
Scope: repo `rri-rp/rpg`, issue #1. Branch from `sprint-01-integration`, PR back to
`sprint-01-integration`. Written into staging for the parent to push; no GitHub
writes from here. Companion: `KIKA-VISUAL-PROOF.md` (choreography, per-ability
treatment, shared melee/grapple/ranged/support grammar).

Builds on the S01-02 visual foundation (concept screen v02 + asset spec) and does
not overturn it: 844×390 design viewport, ground line 72%, heroes x = 10/22/34%,
enemies 62/72/83/93%, center approach lane 42–58%, pose canvas 512×768
feet-anchored, ≤1.6s/action, ≤0.9s/basic, grammar
anticipate → commit → travel → impact → return → resolve.

## 0. Interface boundary

- `engine.mjs` owns state and emits events (`type`, `actorId`, `targetId`,
  `actionId`, `amount`, `assignedTo`). **Outcome is independent of animation** —
  presentation is a playback of emitted events, in emitted order, and re-reads
  engine state at resolve. Nothing in this system computes damage, order,
  eligibility, or expiry.
- `ui.mjs` is a **temporary consumer** and `style.css` a **temporary skin**. This
  spec defines the target system they will be replaced by / grown into: layer
  order, CSS variables, anchors, and HUD layout are specified so the replacement
  is a reskin-and-rewire, not a redesign. Temporary code should consume the same
  event fields and the same variable names (§8) so nothing learned in the proof is
  thrown away.
- No character or ability is redesigned here. Kika's identity master is ChatGPT,
  issue #4; her approved kit is fixed (see companion doc).

## 1. Stage geometry (locked inputs, restated for engineering)

| Parameter | Value |
|---|---|
| Design viewport | 844×390 CSS px, landscape, scale-to-fit, safe-area insets respected, rotate hint in portrait |
| Ground line | y = 72% of stage height (≈281px at 390); all units feet-anchored |
| Hero slots (x center) | 10% / 22% / 34% — Kika, Grit, Protocol Support |
| Enemy slots (x center) | 62% / 72% / 83% / 93% — Striker, Striker, Bulwark, Mender |
| Center approach lane | 42–58% of width; melee/grapple actors tween to target-adjacent x (target x ∓ 9%) and return; lane empties every action |
| 4v4 reserve | heroes 8/18/28/38%, enemies 62/72/82/92%, sprite height −12%; same ground line |
| Sprite heights on stage | Kika ≈150px, Protocol ≈165, Grit ≈185; Mender ≈145, Striker ≈160, Bulwark ≈215. Scale is data, never baked into art |
| Camera | Fixed. Optional 1.04× stage punch-in on power actions (180ms transform), presentation only; disabled under reduced-motion |
| Depth | Single plane, no stagger rows. Floor perspective only: lane markings converge, wall base ≈62% height |

Contact shadow: soft ellipse under each unit, navy-lavender, ≈70% sprite width,
tracks the unit during approach/recovery, scales down slightly at sprint apex bob.

## 2. Facility layers & palette

One reusable indoor training facility. Layered backdrop; future variants are a
palette/props swap on `bg-mid` + floor markings — geometry never changes.

| Layer (back→front) | Content | File | Budget |
|---|---|---|---|
| `bg-far` | Observation-window band, pale lavender glass, faint interior silhouettes, ceiling light strips | `assets/environments/training-facility/bg-far.webp` 1688×780 (2×) | ≤180 KB |
| `bg-mid` | Padded wall panels (warm greige), navy columns, orange wall stripes/chevrons, baseboard; alpha top edge | `assets/environments/training-facility/bg-mid.webp` | ≤180 KB |
| `floor` | Polished light floor, orange lane lines + hazard ticks marking slots and the 42–58% approach lane, soft reflections painted in (no runtime reflection) | `assets/environments/training-facility/floor.webp` | ≤150 KB |
| `fg` (optional) | Foreground column edges / floor-scuff vignette, alpha, `pointer-events: none` | `assets/environments/training-facility/fg.webp` | ≤60 KB |

Palette (from the Commons reference language; the Commons file is a character
lineup, not an environment — the facility is new design in that language, flagged
for Director confirmation in S01-02):

| Token | Hex | Role |
|---|---|---|
| greige | `#CFC8BC` | wall panels, floor base |
| navy | `#1E2A44` | columns, HUD surfaces, icon backing, text on light |
| safety orange | `#F26B1D` | lane lines, active/selection accents, enemy targeting |
| lavender | `#C9C4E4` | atmosphere, observation glass, Kika's pale pulse family |
| teal | `#1FA8A0` | ally accents, Light chevrons, heal/regen, Protocol identity |
| amber | `#F5A623` | Striker identity, heavy-numeral warning family |
| cyan | `#35B6E8` | Bulwark identity, shield/guard pips |

Lighting: flat even overhead, cel shading, one soft shadow direction (down-left),
no dynamic lights. Glow accents (visors, emitters, VFX) are the only emissives.
The stage must stay lighter/quieter than the units: no background element may use
safety orange at full saturation except lane lines and wall stripes, and none may
sit behind HP numerals at high contrast.

## 3. Loading screen behavior

- **What loads:** the Level One manifest (§7) — facility layers, pose packs for the
  six unit definitions, VFX SVGs, icons, portraits. Nothing else; no character
  select, no menu art in Sprint 01 scope. Direct start/restart.
- **Presentation:** facility `bg-far` + `floor` fade in first (they are the stage),
  navy overlay with the OUTLIERS wordmark treatment (text, not baked art, until a
  logo asset is approved), a thin orange progress bar, and a one-line caption
  ("Level One — training facility"). Units fade/slide into slots only when their
  pose pack is ready; a unit never pops in mid-battle.
- **Progress honesty:** bar reflects manifest items actually loaded (count-based is
  fine; byte-based if trivial). No fake minimum duration — if cached, loading may
  flash past in <300ms and that is acceptable; do not pad it. Conversely, never
  start the battle with a unit, icon, or VFX key missing: battle start waits for
  the full manifest or the failure path below.
- **Failure path:** a failed asset retries once; if it still fails, the battle may
  start with the documented fallbacks (missing pose → idle/flash, missing VFX →
  beats preserved with no render; see companion §7) and a caption-level warning in
  dev builds only. A loading failure must never soft-lock on the loading screen.
- **Restart:** restart reuses loaded assets (no re-download, no loading screen);
  units reset to slots, statuses/persistents clear, ribbon rebuilds from engine
  state. Loading screen appears on first entry and on hard refresh only.
- **Portrait:** rotate hint overlays the loading screen too — do not load-then-block.

## 4. Icon-first HUD layout

All HUD is DOM over the stage (not canvas), so text stays crisp and touch targets
are real. Layout at 844×390; everything scales with the stage scale-to-fit.

| Element | Placement | Spec |
|---|---|---|
| Turn ribbon | Top-center | Portrait chips in initiative order (§5). Active chip enlarged + orange ring; hero chips teal edge, enemy chips navy/red edge. Groups/scrolls if >8 chips; drones get no chip (no turns). |
| HP (per unit) | Above head, anchored to sprite | **Numeral always visible** + slim bar under it (green heroes / red enemies). Shield/guard as pip + number beside the bar. Status icon row under the bar, max 4, tap = tooltip. Name label only for active/targeted unit. Bar tweens 300ms on change; numeral updates at impact beat, not before. |
| Action bar | Bottom-center | **6 icon buttons, ≥56px touch targets** (56×56 minimum, 8px gaps), one per action of the active hero, in kit order (basic first). Energy cost badge on each button. Unaffordable = dimmed + cost in red. Selected = orange ring. Icons are single-glyph SVG (`assets/icons/<unit>-<action>.svg`); label/cost/numbers are UI text, never baked into the icon. |
| Energy pips | Directly under action bar | 10 pips, filled = current energy, spent-this-turn preview flashes on selection before confirm. Pip count is presentation of engine state; cap (10) is data, not hard-coded layout. |
| Caption | Bottom-left | Actor name + one line: instruction ("Kika — choose an action."), targeting prompt, effect explanation on commit, or rejection reason. Max two lines, never covers the action bar or a unit's HP. |
| Constructs strip | Bottom-right (Protocol only, when drones exist) | Drone mini-cards mirroring deployables: icon, HP numeral, expiry/charge pips. Drones also carry a mini-bar over their sprite and are independently targetable on stage. Drone ≠ Commons ≠ hero card. |
| Speed/skip | Top-right, small | 1×/2× toggle; skip appears during enemy turns. Both affect presentation only. |

Icon-first means: the action bar carries **no text labels by default**; the caption
names the selected/hovered action with cost and one-line effect. First-time
learnability comes from caption + tooltip (long-press / tap-and-hold on icon shows
name, cost, effect text without committing). If playtest shows icon-only fails,
adding micro-labels under icons is a Director decision (§9), not a silent change.

Enemy turns: action bar hides (or dims to inert), caption narrates, ribbon and HP
remain. No End Turn button — one action commits the turn; illegal commands are
rejected without cost (shake + caption reason).

## 5. Turn order presentation

- The ribbon is the single source of *displayed* order and it always shows the
  engine's order — presentation animates chips to engine-reported positions; it
  never computes initiative.
- **Advance:** after resolve, the acted chip slides out (or greys and moves to the
  round-end group), next chip enlarges with the orange ring, caption names the new
  actor. Round boundary: a brief "Round N" caption + ribbon re-sort animation;
  next-round initiative marks (Current) clear as the re-sort lands.
- **Initiative changes mid-round** (Bias, Open Flow): affected chips slide to their
  new positions during the action's impact beat, with the matching up/down chevron
  glyph flashing on the chip — same direction language as on-stage (up = sooner/
  ally-favored, down = later). Chips never teleport; if a chip must cross others,
  it slides over/under with a slight scale lift so the eye can track it.
- **Status on chips:** Light/Drag/Inertia/restriction mini-glyphs may badge the
  chip corner (same glyphs as the status row). Stunned/down chips grey out;
  Borrowed Motion's restricted chip does **not** grey (the unit still acts — only
  movement specials are restricted; greying would lie).
- **Displacement** (Overthrow): chip slides to round end as the sprite arcs.
- Numbers: no initiative numerals on chips in Sprint 01; order + glyphs carry it.
  (If playtest demands numbers, they come from engine state, added as text.)

## 6. Targeting states

Entered when an action is selected; exited on confirm, cancel, or rejection.

| State | Visual |
|---|---|
| Action selected | Button orange ring; caption switches to targeting prompt naming legal target side ("Choose an enemy." / "Choose an ally."); energy pips preview the spend. |
| Legal target | Pulsing ring at feet + HP numeral/bar emphasis. Ring color by side: **teal for ally-target, orange-red for enemy-target**. Self-target (Inertia) rings Kika herself teal. Team/field actions (Current/Open Flow) ring every affected unit at once — no per-unit picking. |
| Illegal target | Dimmed sprite treatment (desaturate ~30%, no ring), HP stays readable. Tapping an illegal target does not error-shake the stage; caption restates the legal side. |
| Hover/focus (pointer) | Ring brightens, caption previews target name + relevant status. Touch has no hover — first tap on a legal target **is** the confirm for basics and cheap actions. |
| Confirm | Tap legal target. Power actions ≥4 EN show an inline confirm chip near the target (cost + ✓/✕) before committing — threshold is data, flagged for playtest. On confirm, targeting visuals clear and choreography begins at anticipate. |
| Cancel | Tap selected action again, tap empty stage, or ✕ on confirm chip. Returns to action selection with energy preview cleared. Cancel never costs anything. |
| Rejected (engine) | If the engine rejects a command (unaffordable, restricted movement special under Borrowed Motion, illegal target), button/target shakes once, caption gives the reason in words, no energy spent, no choreography. Presentation never pre-rejects on its own logic beyond dimming — the engine is the authority, so a UI/engine disagreement surfaces as a rejection, not a silent no-op. |

Accessibility: targeting never relies on color alone — legal = ring + pulse +
emphasis, illegal = dim + no ring; ally/enemy ring colors pair with caption text.
Pulse rate ≤2Hz; reduced-motion replaces pulse with a static thick ring.

## 7. Asset manifest

Paths are the contract; engineering loads by key from data, and every action in
data references existing icon/VFX keys (validated pre-merge, §8). Budgets are caps,
not targets; Level One art total ≤2.0 MB inside the ≤2.5 MB game-chapter budget.

### 7.1 Environment

| Key | Path | Format / size | Budget |
|---|---|---|---|
| `bg-far` | `assets/environments/training-facility/bg-far.webp` | WebP 1688×780 | ≤180 KB |
| `bg-mid` | `assets/environments/training-facility/bg-mid.webp` | WebP alpha, 1688×780 | ≤180 KB |
| `floor` | `assets/environments/training-facility/floor.webp` | WebP alpha, 1688×780 | ≤150 KB |
| `fg` | `assets/environments/training-facility/fg.webp` | WebP alpha, 1688×780 | ≤60 KB |

### 7.2 Characters (512×768 transparent WebP, feet bottom-center, ≤120 KB/pose)

Keys: `kika`, `grit`, `protocol-support`, `common-striker`, `common-bulwark`,
`common-mender`. Path pattern `assets/characters/<key>/<pose>.webp`.
Portrait `assets/characters/<key>/portrait.webp` 256×256, ≤40 KB (derived crop
acceptable). Two Strikers share one definition/pack with distinct runtime IDs.

| Unit | Poses required | Optional |
|---|---|---|
| Kika | `idle`, `basic` (Impulse thrust), `cast`, `cast-sweep` (Current), `cast-expansive` (Open Flow) | `sprint` cycle (4 frames, shared grammar), `hurt`, `down` |
| Grit | `idle`, `basic` (Combination), `power` (clinch stance), `sprint` cycle | `hurt`, `down` |
| Protocol Support | `idle`, `basic`, `power` | `hurt`, `down`; drones below |
| Striker / Bulwark / Mender | `idle`, `basic`, `power` each; `sprint` cycle for Striker/Bulwark (melee), Mender stationary | `hurt`, `down` |

Deployables: `assets/deployables/<key>.webp`, 256×256 alpha, ≤60 KB each —
Protocol's three drones (Disruptor/Patch/Guard), distinct silhouettes + icon
badge, hover offset above/right of owner, idle bob in CSS.

Fallbacks (so art can land incrementally): missing `hurt` → idle + flash + 6px
recoil; missing `down` → desaturate + tilt; missing `sprint` → idle + lean/bob
tween on identical path/timing; missing pose entirely → idle. Timing never
depends on which fallback rendered.

### 7.3 VFX (SVG, `assets/vfx/<key>.svg`, ≤15 KB each, parameterised color/scale/duration/anchor)

| Key | Primary use |
|---|---|
| `impact-burst` | melee/ranged contact, heavy Impulse |
| `motion-swirl` | cast commit aura (Kika; `direction: in` for Borrowed Motion) |
| `pulse-ripple` | Impulse travel + target ripple; regen pulse (recolored, rising) |
| `chevron-light` | Bias-Light, Current lift, Open Flow ally cue (up) |
| `chevron-drag` | Bias-Drag, Open Flow enemy cue (down) |
| `damping-ring` | Inertia persistent ring + consumption flash |
| `constriction-bands` | Borrowed Motion persistent bands |
| `flow-wave` | Current team wave |
| `open-field` | Open Flow field bloom + persistent wash |
| `speed-lines` | movement specials only (Rush-class); never basic approach |
| `grapple-lock` | Grit clinch ring + tether (shared library) |
| `throw-arc` | Overthrow trajectory/dust (shared library) |
| `pulse-beam` | ranged projectile (Protocol/Mender) |
| `heal-sparkle` | heal/repair feedback |
| `shield-pulse` | guard-drone interception, shield feedback |
| `disrupt-arc` | Disruptor drone / disruption feedback |
| `deploy-ring` | deployable arrival |
| `status-lock` | stun/lock glyph over head |
| `impact-lettering` | comic POW-style glyphs, power hits, sparing |

The first ten are the Sprint 01 Kika-proof set; the rest are the shared library
the other units draw from. New VFX = new key + data reference; no per-ability
animation code. SVG preferred for glyph-like effects (crisp at any stage scale,
recolorable via `currentColor`/CSS variables); raster only if an effect truly
needs painted texture, with Director approval.

### 7.4 Icons (SVG, `assets/icons/<unit>-<action>.svg`, 128×128 viewBox, ≤10 KB each)

Single-glyph comic style, orange/teal on navy. 6 per hero, 3 per Common type
(shared across instances). Kika: `kika-impulse`, `kika-bias`, `kika-inertia`,
`kika-borrowed-motion`, `kika-current`, `kika-open-flow`. Status glyphs reuse the
action icon or its chevron/band/ring mark — one glyph vocabulary across action
bar, status row, and ribbon badges. Labels, costs, and numbers are UI text.

## 8. Integration notes for engineering

**Layer order** (back→front, one stacking context per band; z-index bands, not
ad-hoc values):

1. `bg-far` → 2. `bg-mid` → 3. `floor` → 4. field wash (`open-field` persistent,
≤18% opacity) → 5. contact shadows + targeting rings (ground plane) →
6. unit sprites (single plane; acting unit may lift one band during approach so it
passes *in front of* its target-adjacent position cleanly) → 7. body-attached
persistents (damping ring, constriction bands, grapple tether) →
8. traveling/impact VFX → 9. `fg` vignette → 10. HP numerals/bars/status rows +
damage numerals → 11. HUD (ribbon, action bar, pips, caption, constructs strip) →
12. loading overlay / rotate hint.

HP and HUD are never under VFX. Numerals pop above impact VFX.

**CSS variables** (define once on the stage root; temporary `style.css` should
already use these names so the skin swap is mechanical):

```css
:root {
  --stage-w: 844px;            /* design viewport; scaled to fit */
  --stage-h: 390px;
  --ground-y: 72%;             /* ground line */
  --lane-left: 42%;  --lane-right: 58%;
  --slot-hero-1: 10%; --slot-hero-2: 22%; --slot-hero-3: 34%;
  --slot-enemy-1: 62%; --slot-enemy-2: 72%; --slot-enemy-3: 83%; --slot-enemy-4: 93%;
  --greige: #CFC8BC; --navy: #1E2A44; --orange: #F26B1D; --lavender: #C9C4E4;
  --teal: #1FA8A0; --amber: #F5A623; --cyan: #35B6E8;
  --ally: var(--teal); --enemy: #E2483D; --active: var(--orange);
  --hp-hero: #3ECF6E; --hp-enemy: #E2483D; --heal: #2ED3A3;
  --touch-min: 56px;           /* action button floor */
  --beat-basic-max: 900ms; --beat-action-max: 1600ms; /* documentation values;
                                                          sequencer timings live in data */
}
```

**Anchors:** each unit element is positioned by feet (slot x, ground y) and
translated −50% horizontally; sprite height from data `scale`. Named anchors
(`feet`, `chest`, `palm`, `head`) are normalized offsets within the 512×768 pose
canvas, declared per unit in data, defaulting to chest = center at 55% height,
head = center at 88%, palm = chest offset toward facing. VFX and numerals attach
to anchors, never to raw pixels, so scale changes (4v4 −12%) need no VFX rework.

**Sequencer:** pose-swap + tween, no skeletal rigging. Consumes engine events in
order; per-action timing tables live in data (companion doc §3/§5 give the Kika
and shared-grammar values); speed toggle scales all beats; skip jumps to resolve
state read fresh from the engine. Unknown `actionId`/missing asset → documented
fallbacks, console warning, queue never stalls.

**Validation gate (scripted, pre-merge):** required poses exist per §7.2, alpha
present, canvas 512×768, feet-anchor row consistent, file sizes under caps, data
key = folder name, every action references existing icon/VFX keys, manifest total
≤2.0 MB. A red gate blocks merge; it does not get waived by deleting checks.

**Performance:** transform/opacity animation only (no layout thrash); SVG VFX
instantiated as DOM nodes with CSS-variable recolor; total concurrent VFX nodes
capped by design (sequential events) — Open Flow is the peak case (~7 cues + wash)
and must hold 60fps on a real iPhone in landscape before Sprint 01 closes. That
device test is a build-stage requirement, not verified by this spec.

## 9. Director approval gates & blockers

**Approval needed before final asset production:**
1. Facility composition/palette/layers (§2) — including confirmation that no
   separate Commons environment art exists beyond the character lineup.
2. Slot order + scale hierarchy (§1): Kika/Grit/Protocol left-to-right,
   Striker/Striker/Bulwark/Mender, Mender back-right.
3. Icon-first HUD (§4): no persistent text labels on the action bar; caption +
   long-press tooltip carry names. Micro-labels only if Director/playtest demands.
4. Loading screen treatment (§3): text wordmark, honest progress, no padded delay.
5. Confirm-chip threshold for power actions (≥4 EN, §6) and targeting color/ring
   language.
6. VFX as SVG-first (§7.3) and the ten-key Kika-proof set; icon style (§7.4).
7. Companion-doc gates: Impulse fully stationary, shared `cast` pose,
   `cast-sweep`/`cast-expansive` as extra poses, sprint cycle in scope,
   Open Flow ≈1580ms.

**Blockers (not this spec's to clear):**
- Kika identity master (ChatGPT, issue #4) gates final Kika poses; Protocol
  Support final chassis identity; Grit Character record/ID + exact-kit
  reconciliation (data entry, not art direction).
- Engine `actionId` string values and event `type` vocabulary to be confirmed
  against `engine.mjs`; this spec fixes fields consumed, kit names assumed as IDs.
- Staging/push path for these docs and assets (parent pushes; no unpublished
  content into the public repo without authorization).
- All gameplay numbers remain playtest calibration; real-iPhone landscape test
  required at build stage.

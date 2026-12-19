# Grit Level One review — issue #7

This change is stacked on the Sprint 01 reconciliation (PR #6). It changes
neither the Level One lineup nor Grit’s working HP, damage, or base energy costs.

- **Combination:** track same-target Rhythm and swap the action icon to Uppercut
  when that tracked target is legal. Uppercut keeps its independent stun gate.
- **Square Up:** telegraph/taunt mark, no hit or reposition. Existing eligibility
  against control recovery was left alone; answer needed if soft taunt should be
  permitted after hard control or if taunt alone should start hard-control recovery.
- **Clinch:** physical hold and target lean; BASIC ONLY is shown only while the
  actual restriction is active. After its consumption, HELD is a visual cue
  through Grit’s follow-up, not another restriction.
- **Pursuit:** quick approach/stance, no held-target lean or restriction. Allied
  Emergency Override still removes hostile impairments, not Grit’s voluntary
  commitment. Existing cleanse behavior for the other status keys is untouched.
- **Overthrow:** lift/throw/recover, turn-ribbon feedback from the engine event
  only when delay is newly applied; no movement of a logical combat slot.
- **Redline:** distinct beat, three remaining activations and fatigue cost
  feedback. A legal refresh starts three follow-ups without consuming one on
  the cast; no new restrictions, automatic turn, or cost changes.

## Reproduce

Run `node --test *.test.mjs` then `sh build.sh`. Serve `dist/` locally.
The default checkout uses development art. Authorized reviewers with the
private pack can pass `REVIEW_ART_DIR` to the build as described in README.
The private candidate uses the existing identity-faithful idle, stance, punch
and clinch assets; Uppercut, throw and Redline use pose motion and separate VFX,
not newly commissioned drawings. Do not copy the private WebPs to this repo.

Phone landscape smoke: `844 × 390` Chrome, all six actions, hold vs pursuit,
Uppercut upgrade, live-restraint Overthrow at 3 EN, Redline at 8 EN, Fatigue
visible with free basic still 0 EN, enemy KO, and clean Restart. Physical
iPhone Safari, shared art approval and independent assessment are pending.

For a short paired-motion check: on Round 1 put Kika's Inertia on Grit, choose
Clinch on Striker 1, and assign Protocol's Patch Drone to Kika. In the following
round use Kika's Bias on Striker 1 to delay its initiative. Inspect the target's
basic-only restriction and then whether Grit stays in the hold through his
follow-up. On a separate restart choose Pursuit instead and compare the free
opponent posture. Muse: report animation overlap, cue readability and the
difference between the two control states on the same commit.

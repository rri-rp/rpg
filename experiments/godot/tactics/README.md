# Tactical proof — #73 (experiment only)
The experiment uses Codex #70 shared.gd v1. The rule object takes the shared immutable encounter spec and unit records, then owns only its tactical state. "Operator 01" and "Common 01" are neutral placeholders; values are test-only, not approved character changes. No production campaign code, saves, or public review path is modified.

Entry: res://tactics/room.tscn, Control root. Call start(spec) after add_child; connect finished(result) before calling start. Hub owns new run IDs and restart. The room owns no storage. Victory occurs on extraction, defeat on all ally KO or visible safety bound, exit is abandoned. Each activation chooses one action (two-tile BFS movement, range-limited attack with conservative wall supercover, or defend). AI explicitly moves toward an attack cell, attacks, or defends; invalid action does not advance; refusal exposes Retry/Exit. Enemy positions are not personnel formations. 2v2 rule variants are test fixtures only; default scene is 1v1.

Tests:
```
godot --headless --path experiments/godot --script res://tactics/tactical_test.gd
godot --headless --path experiments/godot --script res://tactics/room_test.gd
```
Tests include invalid input immutability, wall collision/line of sight, differing ranges, actual UI button signals, terminal extraction (seven decisions from normal start), interrupted animation/exit, reset, and 200 seeded policy scenarios (100 each 1v1/2v2). Seedable test policies vary decisions; enemy tie-breaking is deterministic and not random. Guard is a neutral fixture rule, not a production balance decision. Defeat at 24 rounds is a safety bound, not a real-time timer; intentionally defensive policies can reach it. Tight fixture measured automated route ≈8.4s excluding human thinking; actual play duration, visual quality and browser export remain independently unverified until integration. Temporary prototype UI is a functional placeholder for Muse art. Character art, poses, custom VFX, and facility art must enter through the shared resolver and remain private until authorized.

Timeline: rules and room initially tested against a temporary exact #70 interface stub in a separate isolated Godot project; no tests against canonical shared.gd are claimed until rerun with exact #70 artifact.

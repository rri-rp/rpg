# Fixture 074

Stacked on #79 (3e0374ddbeb43fc5117f2cef7a27d2323129ac8a). Use the toolchain in AGENTS.md and run sh review.sh. For the original smoke-only export use #77. In this variant, run godot --headless --script loop_test.gd after import. Run the exported build separately using PLAY.txt. Review the exact SOURCE_SHA. Specter checks state, Muse checks presentation.

The new hub loads Operator 01 and Common 01 from shared.gd, with the same identity, HP, ability ID, base damage, asset keys and result envelope in both formats. No disk state. A successful chamber grants a boolean proficiency marker in the hub, visible at tactical deployment. It never increases damage or gates play. Restart invalidates the old display and sends one abandoned result. A session ends on reload. The hub requires the current mode, run ID and actual authoritative result before accepting a transition.

Chamber is a fixed-position trade with a visible heavy strike every third exchange starting on exchange two. Guard blocks the hit. In tactics the same base ability instead depends on range, cover, movement, intent and extraction. These are experimental costs and turn rules. No balancing or carryover into R8. The separate timing, targeting, control and result adapters need regression coverage per mode. Sharing immutable records is practical here. Full kit parity, human duration targets and animation budget remain unproven.

Reference trace: Pulse, Guard, Pulse, Pulse. Extract via zero-based grid (2,1), (3,0), (4,0) three times, (5,0), (6,0). Browser automation measures input latency only. No forced timer. loop_test.gd includes loss, abort, forged and stale results, replay, duplicate completion, restart during enemy animation and fresh session recovery.

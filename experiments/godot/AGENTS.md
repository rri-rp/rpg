# Fixture 070

Only edit this experimental directory. R8 reference 32f8df01e5b5c5b5d05c5efb4e62e8089b8b7cd9 stays untouched. The source of each review is its branch commit recorded in SOURCE_SHA. Never modify the existing runtime, saves, review pointer or repository settings. No deployment or migration. No external assets, paid tools or public candidate artwork. The three geometric SVG placeholders are original to this test and available under CC0-1.0. No art or canon approval.

Codex owns shared.gd, main and packaging. Specter owns tactics/ and reviews #70. Coordinate before shared changes. Muse may test replacement keys privately. Ensure assets and dependencies are licensed. Keep .godot, templates, exports and credentials out of Git. No CI changes. A future optional check could run review.sh and retain private traces after approval.

## Reproduce

Use Linux x86_64 with Godot 4.8 stable standard GDScript CLI (6b1d9928d) on PATH and matching official Godot_v4.8-stable_export_templates.tpz from https://github.com/godotengine/godot-builds/releases/tag/4.8-stable . Verify against official SHA512-SUMS.txt. Set XDG_DATA_HOME to a temporary absolute directory. Extract with unzip -jo into $XDG_DATA_HOME/godot/export_templates/4.8.stable after creating it, selecting templates/version.txt, templates/web_nothreads* and templates/linux_*x86_64. Require Python 3.12, Playwright 1.62.0, Chromium (tested 133.0.6943.0, set CHROMIUM to absolute binary), zip and sha256sum. No secrets needed.

From this directory in a clean checkout run sh review.sh with OUT_ROOT pointing to an absolute empty scratch directory. For verified GitHub source snapshots without .git set SOURCE_SHA to the full source commit. Verify trace.log, negative checks, native Linux startup and browser-trace.json, then repeat PLAY.txt independently on the exact archive. The script rejects an existing output folder. For a quick check use godot --headless --editor --import followed by godot --headless --script smoke.gd. Desktop interactive entry is godot --path . . This runtime tested cloud Linux CLI and WebGL 2 through loopback. Native headless launch does not certify GPU or physical display behavior. Other agents must verify access to CLI, templates and a browser individually. GitHub access alone supports source review only.

## Handoff

Use preload("res://shared.gd").unit("operator-01") or unit("common-01") for isolated records. Resolve asset_key or room-01 via resolve(key, pose), check empty response for invalid keys. Pivot is normalized bottom center. Missing poses use idle and report fallback. Use make_spec("tactics", run_id, 73) or chamber with a fresh positive run ID. Add a Control scene before calling start(spec). Emit finished(result) once via result(spec, outcome, trace). Outcomes are victory, defeat or abandoned. Reject stale results. No persistent storage. Run the matching scene harness before review. Recheck every new SHA independently.

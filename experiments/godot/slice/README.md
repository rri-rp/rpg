# Issue 81 illustrated vertical slice
Mechanical base is the byte-verified #80 exact source ab75bb2fe6e12f4b345cfd9f957f71b38bb37403. The original files and tests are untouched. This folder alone supplies a new presentation entry point. Run Godot 4.8 stable:
```
godot --headless --editor --import
godot --headless --script res://slice/slice_test.gd
godot --path . res://slice/hub.tscn
```
For a private export only, in a separate copy set project.godot run/main_scene to res://slice/hub.tscn, change config/name to OUTLIERS · Illustrated Trial, and add slice/*test.gd to exclude_filter in export_presets.cfg. Do not change original #80 source, update an existing public game pointer, or publish the candidate files.

Actual underlying tactical state is still rules from tactics/tactical_rules.gd. Chamber is the same chamber.gd immutable fixture. Buttons choose Move or Pulse; select highlighted tiles or character; Guard takes a turn. No grid when no mode chosen. Common AI remains deterministic; move path follows blocked-cell BFS. Each action uses one rules execute or chamber.choose when release reaches the contact event; pose, effects and target HP presentation are coordinated around timing. Generation cancels stale actions at restart and exit. Chamber's existing one-exchange trace carries both operator/response packets; UI reveals each hit at the corresponding visual event. The proficiency marker is a session flag, not stat progress.
Private assets overlay res://slice_art/. PNG canvases 640 x 600, anchored pixel (320,566); operator 497px standing height faces right, Common 473px standing height faces left. Files operator/common pose names idle/move/windup/release/hit/ko; room.png, obstacle.png, extraction.png, pulse.png, strike.png; WAV prefix pulse/strike/step/hit/guard. Existing placeholder badges only used when missing art, clearly labelled in that case. Stage keeps VFX and SFX independent. No embedded audio music. Art not included in public source; check private manifest separately.

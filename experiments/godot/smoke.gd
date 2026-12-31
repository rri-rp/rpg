extends SceneTree

const Shared = preload("res://shared.gd")
var events: Array = []

func _initialize() -> void:
	run.call_deferred()

func fail(message: String) -> void:
	printerr("FAIL ", message)
	quit(1)

func run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() == 1 and args[0].is_absolute_path():
		var file := FileAccess.open(args[0].path_join("LICENSES.txt"), FileAccess.WRITE)
		file.store_string(Engine.get_license_text()+"\n"+JSON.stringify(Engine.get_copyright_info(),"  ")+"\n"+JSON.stringify(Engine.get_license_info(),"  "))
		file.close()
	var scene: String = ProjectSettings.get_setting("application/run/main_scene")
	if "--missing-scene" in args:
		scene = "res://absent.tscn"
	if not ResourceLoader.exists(scene, "PackedScene"):
		fail("scene " + scene)
		return
	var assets := ["operator-01", "common-01", "room-01"]
	if "--invalid-asset" in args:
		assets.append("absent")
	for key in assets:
		var info := Shared.resolve(key)
		if info.is_empty() or not load(info.path) is Texture2D:
			fail("asset " + key)
			return
	var candidate := Shared.unit("operator-01")
	candidate.ability.damage = -1
	if Shared.unit("operator-01").ability.damage != 4 or not Shared.resolve("common-01", "missing").fallback:
		fail("record isolation")
		return
	var screen = load(scene).instantiate()
	screen.finished.connect(func(event): events.append(event))
	root.add_child(screen)
	await process_frame
	screen.action.pressed.emit()
	screen.complete()
	screen.restart.pressed.emit()
	screen.leave.pressed.emit()
	screen.restart.pressed.emit()
	screen.restart.pressed.emit()
	var expected := ["victory", "abandoned", "abandoned"]
	if events.size() != 3 or screen.sequence != 4:
		fail("run count")
		return
	for i in range(3):
		if events[i].outcome != expected[i] or events[i].run_id != i+1 or events[i].seed != 73:
			fail("result")
			return
	print("PASS fixture 70")
	quit(0)

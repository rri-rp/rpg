extends SceneTree
const Shared = preload("res://shared.gd")
var events := []
var checks := 0
var errors := 0

func _initialize() -> void:
	run.call_deferred()

func check(ok: bool, message: String) -> void:
	checks += 1
	if not ok:
		printerr("FAIL ", message)
		errors += 1

func run() -> void:
	var hub = load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	root.add_child(hub)
	hub.finished.connect(func(e): events.append(e))
	check(hub.phase=="hub" and not hub.marker,"initial")
	hub.launch("bogus")
	check(hub.active.is_empty(),"invalid mode")
	hub.inspect()
	hub.launch("chamber")
	var fake = Shared.result(hub.active,"victory",[])
	hub.accept_result(fake)
	check(not hub.marker and hub.phase=="chamber","forged result")
	hub.attack("invalid")
	check(hub.chamber.log.is_empty(),"illegal action")
	hub.attack("pulse")
	hub.restart()
	check(events.size()==1 and events[0].outcome=="abandoned" and not hub.marker,"restart")
	hub.accept_result(fake)
	check(hub.phase=="chamber" and not hub.marker,"stale callback")
	hub.attack("pulse")
	hub.attack("pulse")
	check(events.back().outcome=="defeat" and not hub.marker,"defeat")
	for i in range(2):
		hub.launch("chamber")
		for action in ["pulse","guard","pulse","pulse"]:
			hub.attack(action)
		check(hub.marker and events.back().outcome=="victory","earned")
		hub.accept_result(events.back())
		check(events.size()==3+i,"duplicate ignored")
	check(events[2].trace==events[3].trace,"replay")
	check(Shared.unit("operator-01").hp==12,"immutable")
	hub.launch("tactics")
	check(hub.marker and hub.room.rules.units[0].hp==12,"tactical deployment")
	hub.room.tiles[Vector2i(2,1)].pressed.emit()
	hub.restart()
	await create_timer(1.2).timeout
	check(events.size()==5 and hub.room.rules.round_index==1,"restart during animation")
	for p in [Vector2i(2,1),Vector2i(3,0),Vector2i(4,0),Vector2i(4,0),Vector2i(4,0),Vector2i(5,0),Vector2i(6,0)]:
		hub.room.tiles[p].pressed.emit()
		await create_timer(1.2).timeout
	check(hub.phase=="result" and events.size()==6 and events.back().outcome=="victory","extraction")
	hub.hub()
	check(hub.phase=="hub" and hub.marker,"hub")
	hub.queue_free()
	await process_frame
	var fresh = load("res://hub.tscn").instantiate()
	root.add_child(fresh)
	check(not fresh.marker,"new session")
	print("LOOP ",checks-errors,"/",checks)
	quit(1 if errors else 0)

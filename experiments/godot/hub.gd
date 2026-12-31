extends Control

signal finished(event: Dictionary)
const Shared = preload("res://shared.gd")
const Chamber = preload("res://chamber.gd")
const Room = preload("res://tactics/room.tscn")
const TEAL = Color("#66ead2")
const AMBER = Color("#ffac70")
const WHITE = Color("#f3f5f9")
const PALE = Color("#aec6da")
var sequence := 0
var active: Dictionary = {}
var marker := false
var phase := ""
var chamber
var room
var last: Dictionary = {}
var layer: Control
var epoch := 0

func _ready() -> void:
	finished.connect(func(e): print("RESULT ",JSON.stringify(e)))
	hub()

func screen(name_: String) -> void:
	epoch += 1
	if is_instance_valid(layer):
		layer.hide()
		layer.queue_free()
	layer = Control.new()
	add_child(layer)
	layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	phase = name_
	print("SCREEN ",phase," / ",sequence," / ",int(marker))

func caption(value: String, x: int, y: int, w: int, size: int, color: Color = WHITE) -> Label:
	var node := Label.new()
	node.position = Vector2(x,y)
	node.size.x = w
	node.text = value
	node.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	node.add_theme_font_size_override("font_size",size)
	node.add_theme_color_override("font_color",color)
	layer.add_child(node)
	return node

func button(text: String, x: int, y: int, width: int, callback: Callable, accent := false) -> Button:
	var b := Button.new()
	b.position = Vector2(x,y)
	b.size = Vector2(width,58)
	b.text = text
	b.add_theme_font_size_override("font_size",19)
	for key in ["normal","hover","pressed","disabled"]:
		var box := StyleBoxFlat.new()
		box.bg_color = Color("#126f64") if accent else Color("#283f55")
		if key == "hover":
			box.bg_color = box.bg_color.lightened(.13)
		box.set_corner_radius_all(7)
		b.add_theme_stylebox_override(key,box)
	var token := epoch
	b.pressed.connect(func():
		if token == epoch:
			callback.call())
	layer.add_child(b)
	return b

func art(key: String, center: Vector2, factor: float) -> void:
	var sprite := Sprite2D.new()
	sprite.texture = load(Shared.resolve(key).path)
	sprite.position = center
	sprite.scale = Vector2.ONE * factor
	layer.add_child(sprite)

func banner() -> void:
	caption("O U T L I E R S    /    TEST  74", 24,20,320,19,TEAL)
	caption("SESSION    /    " + ("PROFICIENCY  01" if marker else "UNMARKED"),880,20,360,19,AMBER)

func hub() -> void:
	screen("hub")
	art("room-01",Vector2(640,360),4.0/3)
	banner()
	caption("Operator trials",0,65,1280,40)
	art("operator-01",Vector2(640,331),1.55)
	caption("OPERATOR  01",0,457,1280,24,TEAL)
	caption("Inspect the operator, then try either format. Progress stays in this session.",0,543,1280,21,PALE)
	button("Inspect operator",166,605,300,inspect)
	button("Chamber",490,605,300,launch.bind("chamber"),true)
	button("Tactical deployment",814,605,300,launch.bind("tactics"))

func inspect() -> void:
	screen("inspect")
	banner()
	var u = Shared.unit("operator-01")
	art(u.asset_key,Vector2(640,215),1.3)
	caption(u.label,0,335,1280,40)
	caption("%d HP    /    %s    /    %d damage" % [u.hp,u.ability.id.capitalize(),u.ability.damage],0,402,1280,25,TEAL)
	caption("Chamber    •    Guard against heavy strikes. No movement.",0,462,1280,20,PALE)
	caption("Tactics    •    Range %d. Move around cover and reach extraction." % u.ability.range,0,506,1280,20,PALE)
	button("Hub",325,605,300,hub)
	button("Enter chamber",655,605,300,launch.bind("chamber"),true)

func launch(mode: String) -> void:
	if not active.is_empty() or mode not in ["chamber","tactics"]:
		return
	sequence += 1
	active = Shared.make_spec(mode,sequence)
	if mode == "chamber":
		chamber = Chamber.new(active)
		draw_chamber()
	else:
		screen("tactics")
		banner()
		button("Restart",545,4,190,restart)
		room = Room.instantiate()
		layer.add_child(room)
		room.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		room.offset_top = 68
		room.finished.connect(accept_result)
		room.start(active.duplicate(true))

func draw_chamber() -> void:
	screen("chamber")
	art("room-01",Vector2(640,360),4.0/3)
	banner()
	caption("Chamber    /    Exchange %02d" % (chamber.log.size()+1),0,70,1280,34)
	for row in [chamber.hero,chamber.enemy]:
		var x := 326 if row.id == active.operator_id else 954
		art(row.asset_key,Vector2(x,322),1.35)
		caption("%s    /    %d HP" % [row.label,row.hp],x-190,460,380,24,TEAL if x==326 else AMBER)
	var heavy: bool = chamber.intent()=="heavy"
	var damage: int = chamber.hero.ability.damage
	var strike: int = chamber.enemy.ability.damage
	caption("NEXT STRIKE",465,262,350,18,PALE)
	caption("Heavy   −%d" % (strike*3) if heavy else "Basic   −%d" % strike,465,300,350,30,AMBER)
	caption("Guard blocks the next hit",450,361,380,18)
	var line := "Pulse deals %d damage. Knock out the Common to earn one session marker." % damage
	if not chamber.log.is_empty():
		var prev = chamber.log.back()
		line = "Last exchange    /    Dealt %d    •    Received %d" % [prev.dealt,prev.received]
	caption(line,0,538,1280,21,PALE)
	button("Pulse   /   %d" % damage,136,605,240,attack.bind("pulse"),true)
	button("Guard",392,605,240,attack.bind("guard"))
	button("Restart",648,605,240,restart)
	button("Leave",904,605,240,abandon)

func attack(action: String) -> void:
	if phase != "chamber" or not chamber.choose(action):
		return
	if chamber.outcome != "":
		accept_result(chamber.result())
	else:
		draw_chamber()

func abandon() -> void:
	if active.is_empty():
		return
	if active.mode=="tactics":
		room.exit_button.pressed.emit()
	else:
		accept_result(chamber.result())

func restart() -> void:
	if active.is_empty():
		return
	var mode: String = active.mode
	abandon()
	launch(mode)

func accept_result(event: Dictionary) -> void:
	if active.is_empty() or event.get("run_id") != sequence or event.get("mode") != active.mode:
		return
	var expected: Dictionary = chamber.result() if active.mode=="chamber" else room.rules.result()
	if event != expected or event.get("outcome") not in ["victory","defeat","abandoned"]:
		return
	if active.mode=="chamber" and event.outcome=="victory":
		marker = true
	last = event.duplicate(true)
	active = {}
	screen("result")
	banner()
	caption(last.mode.to_upper()+"    /    RUN %02d" % sequence,0,159,1280,22,PALE)
	caption(last.outcome.capitalize(),0,230,1280,58)
	caption("Proficiency   01" if marker else "No session marker",0,345,1280,32,TEAL)
	caption("The marker never stacks or changes combat stats.",0,416,1280,20,PALE)
	button("Return to hub",166,605,300,hub)
	button("Replay",490,605,300,launch.bind(last.mode))
	button("Deploy to tactics",814,605,300,launch.bind("tactics"),true)
	finished.emit(last.duplicate(true))

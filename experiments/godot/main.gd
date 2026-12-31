extends Control

signal finished(result: Dictionary)
const Shared = preload("res://shared.gd")
const MINT = Color("#61ead1")
const PEACH = Color("#ffa875")
var spec: Dictionary
var closed := true
var sequence := 0
var status: Label
var action: Button
var restart: Button
var leave: Button

func label_at(value: String, x: float, y: float, width: float, size: int, color: Color) -> Label:
	var node := Label.new()
	node.position = Vector2(x, y)
	node.size.x = width
	node.text = value
	node.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	node.add_theme_font_size_override("font_size", size)
	node.add_theme_color_override("font_color", color)
	add_child(node)
	return node

func control_at(value: String, x: int, color: Color, callback: Callable) -> Button:
	var button := Button.new()
	button.position = Vector2(x, 448)
	button.size = Vector2(226, 58)
	button.text = value
	button.add_theme_font_size_override("font_size", 20)
	for key in ["normal", "hover", "pressed", "disabled"]:
		var box := StyleBoxFlat.new()
		box.set_corner_radius_all(7)
		box.bg_color = color.lightened(0.14) if key == "hover" else color
		if key == "disabled":
			box.bg_color = Color("#314453")
		button.add_theme_stylebox_override(key, box)
	button.pressed.connect(callback)
	add_child(button)
	return button

func art(key: String, x: float, y: float) -> void:
	var sprite := Sprite2D.new()
	sprite.texture = load(Shared.resolve(key).path)
	sprite.position = Vector2(x, y)
	add_child(sprite)

func _ready() -> void:
	art("room-01", 480, 270)
	label_at("O U T L I E R S     /     F I X T U R E   7 0", 0, 15, 960, 15, MINT)
	label_at("Signal check", 0, 41, 960, 34, Color.WHITE)
	for id in ["operator-01", "common-01"]:
		var row := Shared.unit(id)
		var x := 270 if id == "operator-01" else 690
		var color := MINT if x == 270 else PEACH
		art(row.asset_key, x, 229)
		label_at("%s   /   %d HP" % [row.label, row.hp], x-160, 299, 320, 20, color)
	label_at("PLACEHOLDERS", 365, 206, 230, 16, Color("#b2c9d9"))
	label_at("Seed 73", 365, 234, 230, 16, Color.WHITE)
	status = label_at("", 0, 397, 960, 20, Color.WHITE)
	action = control_at("Run check", 122, Color("#147467"), complete)
	restart = control_at("Restart", 367, Color("#31536c"), begin)
	leave = control_at("Exit fixture", 612, Color("#514151"), exit_fixture)
	finished.connect(func(event): print("RESULT ", JSON.stringify(event)))
	begin()

func begin() -> void:
	if not closed:
		close_run("abandoned", ["restart"])
	sequence += 1
	spec = Shared.make_spec("smoke", sequence)
	closed = false
	action.disabled = false
	leave.disabled = false
	status.text = "Run %02d    /    Ready to test the shared record" % sequence
	print("READY ", sequence)

func complete() -> void:
	close_run("victory", ["load", "resolve", "check"])

func close_run(outcome: String, trace: Array) -> void:
	if closed:
		return
	closed = true
	action.disabled = true
	status.text = "Run %02d    /    Check complete" % sequence
	finished.emit(Shared.result(spec, outcome, trace))

func exit_fixture() -> void:
	close_run("abandoned", ["exit"])
	status.text = "Fixture closed    /    Restart to enter again"
	leave.disabled = true
	print("EXIT ", sequence)

extends RefCounted

const Shared = preload("res://shared.gd")
var hero: Dictionary
var enemy: Dictionary
var log: Array = []
var outcome := ""
var spec: Dictionary

func _init(input: Dictionary) -> void:
	spec = input.duplicate(true)
	hero = Shared.unit(spec.operator_id)
	enemy = Shared.unit(spec.opponent_id)

func intent() -> String:
	return "heavy" if log.size() % 3 == 1 else "strike"

func choose(action: String) -> bool:
	if outcome != "" or action not in ["pulse", "guard"]:
		return false
	var next := intent()
	var damage: int = hero.ability.damage if action == hero.ability.id else 0
	enemy.hp = maxi(0, enemy.hp - damage)
	var incoming: int = enemy.ability.damage * (3 if next == "heavy" else 1)
	if action == "guard" or enemy.hp == 0:
		incoming = 0
	hero.hp = maxi(0, hero.hp - incoming)
	log.append({"action":action, "intent":next, "dealt":damage, "received":incoming,
		"hero_hp":hero.hp, "enemy_hp":enemy.hp})
	if hero.hp == 0:
		outcome = "defeat"
	elif enemy.hp == 0:
		outcome = "victory"
	return true

func result() -> Dictionary:
	return Shared.result(spec, outcome if outcome != "" else "abandoned", log)

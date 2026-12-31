extends RefCounted

const RECORDS = {
	"operator-01": {"id":"operator-01", "label":"Operator 01", "hp":12,
		"ability":{"id":"pulse", "damage":4, "range":3}, "asset_key":"operator-01"},
	"common-01": {"id":"common-01", "label":"Common 01", "hp":10,
		"ability":{"id":"strike", "damage":3, "range":1}, "asset_key":"common-01"}
}
const PATHS = {
	"operator-01":"res://assets/operator.svg",
	"common-01":"res://assets/common.svg",
	"room-01":"res://assets/room.svg"
}

static func unit(id: String) -> Dictionary:
	return RECORDS.get(id, {}).duplicate(true)

static func resolve(asset_key: String, pose: String = "idle") -> Dictionary:
	if not PATHS.has(asset_key) or not ResourceLoader.exists(PATHS[asset_key], "Texture2D"):
		return {}
	return {"path":PATHS[asset_key], "pivot":Vector2(0.5, 1), "fallback":pose != "idle"}

static func make_spec(mode: String, run_id: int, seed: int = 73) -> Dictionary:
	if mode not in ["smoke", "chamber", "tactics"] or run_id < 1:
		return {}
	return {"version":1, "mode":mode, "run_id":run_id, "seed":seed,
		"operator_id":"operator-01", "opponent_id":"common-01"}

static func result(spec: Dictionary, outcome: String, trace: Array) -> Dictionary:
	if outcome not in ["victory", "defeat", "abandoned"]:
		return {}
	var expected := make_spec(spec.get("mode",""), spec.get("run_id",0), spec.get("seed",73))
	if expected.is_empty() or spec != expected:
		return {}
	return {"version":1, "mode":spec.mode, "run_id":spec.run_id, "seed":spec.seed,
		"outcome":outcome, "trace":trace.duplicate(true)}

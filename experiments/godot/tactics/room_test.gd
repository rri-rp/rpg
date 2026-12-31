extends SceneTree
const Shared=preload("res://shared.gd")
const Room=preload("res://tactics/room.tscn")
var received:Array=[]
var fails:int=0
var checks:int=0
func check(value:bool,msg:String)->void:
 checks+=1
 if not value:
  fails+=1
  printerr("FAIL ",msg)
func _initialize()->void:
 call_deferred("_test")
func _test()->void:
 var host=Control.new()
 root.add_child(host)
 host.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 var room=Room.instantiate()
 host.add_child(room)
 room.finished.connect(func(result):received.append(result))
 room.start(Shared.make_spec("tactics",1,73))
 await process_frame
 check(room.tiles.size()==35,"35 tile controls")
 check(not room.defend.disabled,"initial controls")
 # Missing candidate pose/asset must retain readable text and not stop the room.
 room.rules.units[0].asset_key="nonexistent-fixture-asset"
 room._refresh()
 check(room.tiles[Vector2i(1,2)].icon==null and room.tiles[Vector2i(1,2)].text.contains("Operator 01"),"missing artwork falls back to identity text")
 room.rules.units[0].asset_key="operator-01"
 room._refresh()
 room.tiles[Vector2i(3,2)].pressed.emit()
 check(room.rules.trace.size()==1,"illegal tile does not mutate")
 room.tiles[Vector2i(1,0)].pressed.emit()
 check(room.busy and room.rules.units[0].pos==Vector2i(1,0),"move commits via UI")
 check(room.defend.disabled,"controls gated during enemy animation")
 await create_timer(1.3).timeout
 check(not room.busy and room.rules.round_index==2,"enemy completes and player resumes")
 room.defend.pressed.emit()
 room.exit_button.pressed.emit()
 await create_timer(1.1).timeout
 check(received.size()==1 and received[0].outcome=="abandoned","exit during animation only emits one abandoned result")
 var first_size=received[0].trace.size()
 check(room.rules.trace.size()==first_size,"stale enemy task cannot mutate exit")
 room.start(Shared.make_spec("tactics",2,73))
 check(room.rules.units[0].pos==Vector2i(1,2) and room.rules.round_index==1,"restart clears previous state")
 # Play a full seven-decision extraction from unmodified initial positions.
 var begin = Time.get_ticks_msec()
 for p in [Vector2i(2,1),Vector2i(3,0),Vector2i(4,0),Vector2i(4,0),Vector2i(4,0),Vector2i(5,0),Vector2i(6,0)]:
  room.tiles[p].pressed.emit()
  await create_timer(1.2).timeout
 print("UI full route wall time: ",Time.get_ticks_msec()-begin," ms (automated taps, not human duration)")
 check(received.size()==2 and received[1].outcome=="victory" and received[1].run_id==2,"result delivered to shared hub contract")
 room.exit_button.pressed.emit()
 check(received.size()==2,"exit after terminal cannot duplicate result")
 room.queue_free()
 await process_frame
 print("TACTICAL ROOM UI: ",checks-fails,"/",checks)
 quit(1 if fails else 0)

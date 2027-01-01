extends SceneTree
const Rules=preload("res://slice/duo_rules.gd")
const Shared=preload("res://shared.gd")
const Hub=preload("res://slice/hub.tscn")
const WIN="s 24 10 s 40 34 40 34 40 34 30 50 60"
const LOSS="20 24 50 34 50 34 34"
var total=0
var failed=0
func check(ok:bool,msg:String):
 total+=1
 if not ok:failed+=1;printerr("FAIL ",msg)
func _initialize():run.call_deferred()
func fresh():
 var r=Rules.new()
 var spec=Shared.make_spec("tactics",1)
 spec.mode="duo"
 r.start(spec)
 return r
func replay(script:String,expected:String):
 var r=fresh()
 for a in script.split(" "):
  if a=="s":
   check(r.lead(r.units[2].instance),"select ally")
   continue
  var t=Vector2i(int(a[0]),int(a[1]))
  var current_round=r.round_index
  check(r.execute("move" if r.at(t).is_empty() else "attack",t),"legal "+a)
  check(not r.can_lead() or r.round_index==current_round+1,"lead only available on new round")
  while r.active_enemy():
   var ai=r.actor()
   check(ai.hp>0 and r.enemy_step(),"living enemy response")
 check(r.outcome==expected,"result")
 check(not r.execute("defend") and not r.lead("p1"),"closed")
 for id in ["p1","p2","e1","e2"]:
  check(r.trace.any(func(e):return e.get("actor")==id and e.kind=="attack"),"distinct action "+id)
 check(r.trace.filter(func(e):return e.kind=="result").size()==1,"single terminal")
 return r.trace
func run():
 var r=fresh()
 check(r.units.size()==4 and r.units[2].move==3 and r.units[0].move==2,"movement")
 check(not r.can_attack(r.units[2],r.units[1]),"melee too far")
 check(not r.line_clear(Vector2i(2,2),Vector2i(4,2)),"blocked sight")
 check(r.line_clear(Vector2i(2,0),Vector2i(4,0)),"open lane")
 var before=r.units.duplicate(true)
 check(not r.execute("move",Vector2i(3,1)) and not r.execute("move",Vector2i(0,4)),"wall or occupied")
 check(not r.execute("attack",Vector2i(5,0)) and not r.lead("e1"),"illegal target")
 check(before==r.units and r.trace.size()==2,"unchanged")
 check(r.lead("p2") and r.reachable(r.actor()).has(Vector2i(2,3)),"three steps")
 check(replay(WIN,"victory")==replay(WIN,"victory"),"deterministic")
 replay(LOSS,"defeat")
 var hub=Hub.instantiate()
 root.add_child(hub)
 hub.launch("duo")
 var room=hub.room
 room.leads.p2.pressed.emit()
 check(room.rules.actor().instance=="p2","select button")
 room.request("move",Vector2i(2,4))
 check(room.busy,"in flight")
 hub.restart()
 await create_timer(.8).timeout
 check(hub.sequence==2 and hub.room.rules.trace.size()==2 and hub.room.rules.actor().instance=="p1","restart cancels animation")
 hub.room.abandon()
 check(hub.phase=="result" and hub.result_count==2 and not hub.marker,"exit and session")
 hub.queue_free();await process_frame
 print("DUO ",total-failed,"/",total)
 quit(1 if failed else 0)

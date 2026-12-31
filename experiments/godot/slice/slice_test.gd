extends SceneTree
const Hub=preload("res://slice/hub.tscn")
const Shared=preload("res://shared.gd")
var checks:=0
var failures:=0
var events:Array=[]
var hub:Control
func _initialize()->void:
 run.call_deferred()
func check(ok:bool,msg:String)->void:
 checks+=1
 if not ok:failures+=1;printerr("FAIL ",msg)
func wait_idle()->void:
 var elapsed=0
 while is_instance_valid(hub.room) and hub.room.busy and elapsed<150:
  await create_timer(.025).timeout
  elapsed+=1
func act(action:String)->void:
 hub.room.request(action);await wait_idle()
func tactical(kind:String,p:Vector2i)->void:
 hub.room.request(kind,p);await wait_idle()
func run()->void:
 hub=Hub.instantiate();hub.speed=12;root.add_child(hub)
 hub.finished.connect(func(event):events.append(event))
 check(hub.phase=="hub" and not hub.marker,"initial hub")
 hub.inspect();check(hub.phase=="inspect","inspect")
 hub.launch("bogus");check(hub.active.is_empty(),"invalid mode")
 hub.launch("chamber");check(hub.room.rules.hero.hp==12,"operator hp")
 hub.room.request("invalid");check(not hub.room.busy,"invalid action")
 hub.room.request("pulse")
 check(hub.room.rules.log.is_empty(),"damage not committed before anticipation")
 hub.room.request("pulse")
 await wait_idle()
 check(hub.room.rules.log.size()==1 and hub.room.rules.enemy.hp==6 and hub.room.rules.hero.hp==9,"single commit at contact")
 await act("guard");check(hub.room.rules.hero.hp==9,"guard blocks heavy")
 await act("pulse");await act("pulse")
 check(hub.phase=="result" and hub.marker and events.size()==1 and events[0].outcome=="victory","chamber win")
 hub.accept_result(events[0]);check(events.size()==1,"duplicate result rejected")
 hub.launch("tactics")
 check(hub.room.rules.units[0].hp==12 and hub.marker,"marker does not affect hp")
 check(hub.room.stage.highlights.is_empty(),"no permanent movement grid")
 hub.room.select("move")
 check(hub.room.stage.highlights.size()>0 and not hub.room.stage.highlights.has(Vector2i(3,1)),"legal movement only")
 var trace:int=hub.room.rules.trace.size()
 hub.room.request("move",Vector2i(3,1))
 check(hub.room.rules.trace.size()==trace,"blocked")
 hub.room.request("attack",Vector2i(5,2))
 check(hub.room.rules.trace.size()==trace,"out of range")
 hub.room.request("move",Vector2i(2,1))
 hub.restart()
 await create_timer(.15).timeout
 check(events.size()==2 and events[1].outcome=="abandoned","restart during animation")
 check(hub.room.rules.units[0].pos==Vector2i(1,2) and hub.room.rules.trace.size()==1,"new encounter clean")
 await tactical("move",Vector2i(2,1))
 check(hub.room.rules.round_index==2 and hub.room.rules.units[1].pos==Vector2i(4,1),"enemy move")
 await tactical("move",Vector2i(3,0))
 for p in [Vector2i(4,0),Vector2i(4,0),Vector2i(4,0)]:
  await tactical("attack",p)
 check(hub.room.rules.units[1].hp==0,"KO")
 await tactical("move",Vector2i(5,0))
 await tactical("move",Vector2i(6,0))
 check(hub.phase=="result" and events.size()==3 and events[2].outcome=="victory","extraction")
 check(hub.marker,"marker retained")
 hub.hub();check(hub.phase=="hub","hub return")
 hub.launch("chamber");await act("pulse");await act("pulse")
 check(hub.phase=="result" and events.back().outcome=="defeat","defeat")
 check(Shared.unit("operator-01").hp==12,"immutable source")
 print("SLICE 81 ",checks-failures,"/",checks,"; assets independently evaluated via manifest and rendered browser")
 hub.queue_free();await process_frame
 # Let the audio server drain stop/free commands even in accelerated headless tests.
 await create_timer(.3).timeout
 quit(1 if failures else 0)

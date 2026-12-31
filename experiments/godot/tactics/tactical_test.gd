extends SceneTree
const Rules=preload("res://tactics/tactical_rules.gd")
const Shared=preload("res://shared.gd")
var checks=0
var failures=0
func check(value:bool,msg:String)->void:
 checks+=1
 if not value:
  failures+=1
  printerr("FAIL ",msg)
func _initialize()->void:
 var r=Rules.new()
 r.start(Shared.make_spec("tactics",1,73))
 var initial=JSON.stringify(r.trace)
 check(not r.execute("move",Vector2i(3,2)),"blocked tile")
 check(not r.execute("move",Vector2i(5,2)),"occupied tile")
 check(not r.execute("move",Vector2i(6,4)),"outside movement allowance")
 check(not r.execute("attack",Vector2i(5,2)),"range")
 check(not r.execute("attack",Vector2i(0,0)),"empty target")
 check(not r.execute("attack",Vector2i(1,2)),"self target")
 check(JSON.stringify(r.trace)==initial and r.cursor==0,"invalid actions do not advance")
 check(not r.line_clear(Vector2i(2,1),Vector2i(4,1)),"wall blocks horizontal attack")
 check(not r.line_clear(Vector2i(2,0),Vector2i(4,2)),"wall blocks diagonal corner")
 check(r.line_clear(Vector2i(2,0),Vector2i(4,0)),"unblocked top alley")
 check(r.execute("move",Vector2i(1,0)),"legal approach")
 check(r.active_enemy() and r.enemy_step(),"AI advances")
 check(r.cursor==0 and r.round_index==2,"next activation")
 # Force representative range contrast and blocked line in otherwise legal isolated scenario.
 r.units[0].pos=Vector2i(2,0)
 r.units[1].pos=Vector2i(4,0)
 check(r.can_attack(r.units[0],r.units[1]),"ranged operator attacks distance two")
 check(not r.can_attack(r.units[1],r.units[0]),"melee cannot attack distance two")
 r.units[0].pos=Vector2i(2,1)
 r.units[1].pos=Vector2i(4,1)
 check(not r.can_attack(r.units[0],r.units[1]),"range without LOS is illegal")
 var win=0
 var defeat=0
 var cap=0
 var trace_win:Array=[]
 var trace_loss:Array=[]
 for mode in [false,true]:
  for seed in range(1,101):
   var sim=Rules.new()
   sim.start(Shared.make_spec("tactics",seed,seed),mode)
   var rng=RandomNumberGenerator.new()
   rng.seed=seed
   var actions=0
   while sim.outcome=="" and actions<200:
    var u=sim.actor()
    if sim.active_enemy():
     check(sim.enemy_step(),"AI action legal (seed %d)"%seed)
    else:
     var attack_targets=sim.units.filter(func(t):return sim.can_attack(u,t))
     var reach=sim.reachable(u).keys()
     if sim.legal_action("move",sim.EXIT):
      check(sim.execute("move",sim.EXIT),"extraction")
     elif not attack_targets.is_empty() and (seed%3!=0 or reach.is_empty()):
      check(sim.execute("attack",attack_targets[0].pos),"attack")
     elif not reach.is_empty() and seed%5!=0:
      if seed%3!=0:
       reach.sort_custom(func(a,b):return sim.distance(a,sim.EXIT)<sim.distance(b,sim.EXIT))
       check(sim.execute("move",reach[0]),"advance")
      else:
       check(sim.execute("move",reach[rng.randi_range(0,reach.size()-1)]),"varied approach")
     else:
      check(sim.execute("defend"),"defend")
    actions+=1
   check(sim.outcome in ["victory","defeat"],"bounded terminal %d"%seed)
   check(sim.trace.filter(func(e):return e.kind=="result").size()==1,"one result")
   if sim.outcome=="victory":
    win+=1
    if not mode and trace_win.is_empty():trace_win=sim.trace
   else:
    defeat+=1
    if sim.trace.back().reason=="test turn bound":cap+=1
    if not mode and trace_loss.is_empty():trace_loss=sim.trace
 check(not trace_win.is_empty() and not trace_loss.is_empty(),"different 1v1 outcomes")
 check(trace_win!=trace_loss,"different approaches have different traces")
 var f=FileAccess.open("user://tactical_trace.json",FileAccess.WRITE)
 f.store_string(JSON.stringify({"win":trace_win,"loss":trace_loss,"totals":{"victory":win,"defeat":defeat,"turn_cap_defeat":cap}}, "  "))
 f.close()
 r.abandon()
 r.abandon()
 check(r.outcome=="abandoned" and r.trace.filter(func(e):return e.kind=="result").size()==1,"abandon emits exactly one")
 r.start(Shared.make_spec("tactics",2,73))
 check(r.result().run_id==2 and r.outcome=="" and r.units[0].hp==12,"restart resets")
 print("TACTICAL TESTS: ",checks-failures,"/",checks,"; ",win," wins, ",defeat," defeats (",cap," safety-cap endings); 200 seeded 1v1/2v2 encounters")
 quit(1 if failures else 0)

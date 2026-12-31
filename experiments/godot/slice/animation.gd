extends RefCounted
var stage:Control
var owner:Node
var speed:=1.0
var generation:=0
var retreat:Dictionary={}
func _init(node:Node,screen:Control)->void:
 owner=node
 stage=screen
func cancel()->void:
 generation+=1
 retreat.clear()
 stage.fx={}
 if is_instance_valid(stage.player):stage.player.stop()
func alive(token:int)->bool:
 return is_instance_valid(owner) and owner.is_inside_tree() and not owner.is_queued_for_deletion() and generation==token
func wait_for(seconds:float,token:int)->bool:
 await owner.get_tree().create_timer(maxf(seconds/speed,.001)).timeout
 return alive(token)
func travel(id:String,to:Vector2,height:float,token:int)->bool:
 if not alive(token):return false
 var a:Dictionary=stage.actor(id)
 if a.is_empty():return false
 var from:Vector2=a.feet
 var h:float=a.height
 if absf(to.x-from.x)>4:stage.face(id,to.x-from.x)
 stage.set_pose(id,"move")
 stage.play("step")
 var tw=owner.create_tween()
 tw.tween_method(func(r:float):
  if alive(token):
   stage.set_feet(id,from.lerp(to,r),lerpf(h,height,r))
   stage.set_pose(id,"move" if r<.72 else "idle")
 ,0.0,1.0,.31/speed).set_trans(Tween.TRANS_SINE)
 if not await wait_for(.33,token):return false
 if not alive(token):return false
 stage.set_pose(id,"idle")
 return true
func prepare_strike(actor_id:String,target_id:String,kind:String,token:int)->bool:
 if not alive(token):return false
 var a:Dictionary=stage.actor(actor_id)
 var b:Dictionary=stage.actor(target_id)
 if a.is_empty() or b.is_empty():return false
 stage.face(actor_id,b.feet.x-a.feet.x)
 if kind=="strike" and not stage.tactical and absf(a.feet.x-b.feet.x)>a.height*.65:
  retreat[actor_id]=a.feet
  var attack_point:Vector2=b.feet+Vector2(signf(a.feet.x-b.feet.x)*a.height*.55,0)
  if not await travel(actor_id,attack_point,a.height,token):return false
 stage.set_pose(actor_id,"windup")
 if not await wait_for(.24,token):return false
 stage.set_pose(actor_id,"release")
 stage.play(kind)
 var direction=signf(b.feet.x-a.feet.x)
 var start:Vector2=a.feet+Vector2(direction*a.height*(.42 if kind=="pulse" else .50),-a.height*(.79 if kind=="pulse" else .68))
 var end:Vector2=b.feet+Vector2(0,-b.height*.58)
 stage.fx={"kind":kind,"start":start,"end":end,"progress":0.0}
 var tw=owner.create_tween()
 tw.tween_method(func(r:float):
  if alive(token):stage.fx.progress=r
 ,0.0,1.0,.22/speed)
 return await wait_for(.24,token)
func recover(actor_id:String,target_id:String,hp:int,token:int)->bool:
 if not alive(token):return false
 stage.set_hp(target_id,hp)
 stage.set_pose(target_id,"ko" if hp==0 else "hit")
 stage.play("hit")
 if not await wait_for(.29,token):return false
 stage.fx={}
 stage.set_pose(actor_id,"idle")
 if hp>0:stage.set_pose(target_id,"idle")
 if retreat.has(actor_id):
  var back:Vector2=retreat[actor_id];retreat.erase(actor_id)
  var a:Dictionary=stage.actor(actor_id)
  if not await travel(actor_id,back,a.height,token):return false
 return await wait_for(.1,token)
func guard(id:String,token:int)->bool:
 if not alive(token):return false
 var a:Dictionary=stage.actor(id)
 if a.is_empty():return false
 stage.set_pose(id,"windup")
 var at:Vector2=a.feet+Vector2(0,-a.height*.5)
 stage.fx={"kind":"guard","start":at,"end":at,"progress":1.0}
 stage.play("guard")
 return await wait_for(.25,token)
func clear_guard(id:String)->void:
 stage.fx={};stage.set_pose(id,"idle")
 if retreat.has(id):
  stage.set_feet(id,retreat[id]);retreat.erase(id)

func blocked_recover(actor_id:String,target_id:String,token:int)->bool:
 if not alive(token):return false
 var target:Dictionary=stage.actor(target_id)
 if not target.is_empty():
  var at:Vector2=target.feet+Vector2(0,-target.height*.56)
  stage.fx={"kind":"guard","start":at,"end":at,"progress":1.0}
 stage.play("guard")
 if not await wait_for(.25,token):return false
 stage.fx={};stage.set_pose(target_id,"idle");stage.set_pose(actor_id,"idle")
 if retreat.has(actor_id):
  var back:Vector2=retreat[actor_id];retreat.erase(actor_id)
  var a:Dictionary=stage.actor(actor_id)
  if not await travel(actor_id,back,a.height,token):return false
 return true

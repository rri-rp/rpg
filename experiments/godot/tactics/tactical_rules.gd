extends RefCounted
const Shared = preload("res://shared.gd")
const SIZE=Vector2i(7,5)
const BLOCKED=[Vector2i(3,1),Vector2i(3,2),Vector2i(3,3)]
const EXIT=Vector2i(6,0)
const DIRS=[Vector2i.RIGHT,Vector2i.DOWN,Vector2i.LEFT,Vector2i.UP]
const TURN_CAP=24
var spec:Dictionary
var units:Array[Dictionary]=[]
var trace:Array=[]
var round_index:int=1
var cursor:int=0
var outcome:String=""
var rng:RandomNumberGenerator=RandomNumberGenerator.new()

func start(input:Dictionary,two_by_two:bool=false)->void:
 spec=input.duplicate(true)
 units.clear()
 trace.clear()
 round_index=1
 cursor=0
 outcome=""
 rng.seed=int(input.seed)
 _add(Shared.unit(str(input.operator_id)),"p1","ally",Vector2i(1,2))
 _add(Shared.unit(str(input.opponent_id)),"e1","enemy",Vector2i(5,2))
 if two_by_two:
  _add(Shared.unit(str(input.opponent_id)),"p2","ally",Vector2i(1,3))
  _add(Shared.unit(str(input.operator_id)),"e2","enemy",Vector2i(5,3))
 _event("start",{"two_by_two":two_by_two})

func _add(data:Dictionary,id:String,side:String,pos:Vector2i)->void:
 var u=data.duplicate(true)
 u.merge({"instance":id,"side":side,"pos":pos,"max_hp":int(data.hp),"guard":false,"move":2},true)
 units.append(u)

func actor()->Dictionary:
 return {} if outcome!="" else units[cursor]

func active_enemy()->bool:
 return outcome=="" and actor().side=="enemy"

func at(p:Vector2i)->Dictionary:
 for u in units:
  if int(u.hp)>0 and u.pos==p:
   return u
 return {}

func distance(a:Vector2i,b:Vector2i)->int:
 return absi(a.x-b.x)+absi(a.y-b.y)

func in_bounds(p:Vector2i)->bool:
 return p.x>=0 and p.y>=0 and p.x<SIZE.x and p.y<SIZE.y

func available(p:Vector2i)->bool:
 return in_bounds(p) and not p in BLOCKED and at(p).is_empty()

func reachable(u:Dictionary)->Dictionary:
 var result:Dictionary={u.pos:0}
 var queue:Array[Vector2i]=[u.pos]
 while not queue.is_empty():
  var p=queue.pop_front()
  if int(result[p])>=int(u.move):continue
  for d in DIRS:
   var n=p+d
   if available(n) and not result.has(n):
    result[n]=int(result[p])+1
    queue.append(n)
 result.erase(u.pos)
 return result

# Conservative grid supercover: diagonal corner crossing is blocked by either touching wall.
func line_clear(a:Vector2i,b:Vector2i)->bool:
 var p=a
 var dx=absi(b.x-a.x)
 var dy=absi(b.y-a.y)
 var sx=signi(b.x-a.x)
 var sy=signi(b.y-a.y)
 var ix=0
 var iy=0
 while ix<dx or iy<dy:
  var lhs=(1+2*ix)*dy
  var rhs=(1+2*iy)*dx
  if lhs==rhs:
   if Vector2i(p.x+sx,p.y) in BLOCKED or Vector2i(p.x,p.y+sy) in BLOCKED:return false
   p+=Vector2i(sx,sy)
   ix+=1
   iy+=1
  elif lhs<rhs:
   p.x+=sx
   ix+=1
  else:
   p.y+=sy
   iy+=1
  if p in BLOCKED:return false
 return true

func can_attack(u:Dictionary,t:Dictionary)->bool:
 return not u.is_empty() and not t.is_empty() and t.side!=u.side and int(t.hp)>0 and distance(u.pos,t.pos)<=int(u.ability.range) and line_clear(u.pos,t.pos)

func legal_action(kind:String,target:Vector2i=Vector2i(-1,-1))->bool:
 if outcome!="":return false
 var u=actor()
 match kind:
  "move":return reachable(u).has(target)
  "attack":return can_attack(u,at(target))
  "defend":return true
 return false

func execute(kind:String,target:Vector2i=Vector2i(-1,-1))->bool:
 if not legal_action(kind,target):return false
 var u=actor()
 u.guard=false
 match kind:
  "move":
   var old=u.pos
   u.pos=target
   _event("move",{"actor":u.instance,"from":_coord(old),"to":_coord(target)})
  "attack":
   var t=at(target)
   var damage=int(u.ability.damage)
   if t.guard:
    damage=maxi(1,damage-2)
    t.guard=false
   var before=int(t.hp)
   t.hp=maxi(0,before-damage)
   _event("attack",{"actor":u.instance,"target":t.instance,"ability":u.ability.id,"damage":before-int(t.hp),"hp":int(t.hp),"ko":int(t.hp)==0,"from":_coord(u.pos),"to":_coord(t.pos)})
  "defend":
   u.guard=true
   _event("defend",{"actor":u.instance})
 if u.side=="ally" and int(u.hp)>0 and u.pos==EXIT:
  _finish("victory","extracted")
 elif not units.any(func(x):return x.side=="ally" and int(x.hp)>0):
  _finish("defeat","all allies down")
 else:
  _advance()
 return true

func _advance()->void:
 for i in range(units.size()):
  cursor=(cursor+1)%units.size()
  if cursor==0:round_index+=1
  if round_index>TURN_CAP:
   _finish("defeat","test turn bound")
   return
  if int(units[cursor].hp)>0:return
 _finish("defeat","no valid actor")

func _finish(value:String,reason:String)->void:
 if outcome!="":return
 outcome=value
 _event("result",{"outcome":value,"reason":reason})

func abandon()->void:
 _finish("abandoned","exited")

func result()->Dictionary:
 return {"version":1,"mode":spec.mode,"run_id":spec.run_id,"seed":spec.seed,"outcome":outcome,"trace":trace.duplicate(true)}

func _event(kind:String,data:Dictionary)->void:
 var e={"kind":kind,"round":round_index,"sequence":trace.size()}
 e.merge(data,true)
 trace.append(e)

func _coord(pos:Vector2i)->Array:
 return [pos.x,pos.y]

func intent(u:Dictionary)->Dictionary:
 if outcome!="" or u.is_empty():return {}
 var opponents=units.filter(func(a):return a.side!=u.side and int(a.hp)>0)
 if opponents.is_empty():return {"kind":"defend","target":Vector2i(-1,-1)}
 var valid=opponents.filter(func(t):return can_attack(u,t))
 if not valid.is_empty():
  valid.sort_custom(func(a,b):return int(a.hp)<int(b.hp) if a.hp!=b.hp else str(a.instance)<str(b.instance))
  return {"kind":"attack","target":valid[0].pos}
 # Find shortest legal route around obstacles to any cell from which an attack is legal.
 var visited={u.pos:0}
 var prev={}
 var queue:Array[Vector2i]=[u.pos]
 var goal:Variant=null
 while not queue.is_empty():
  var p=queue.pop_front()
  var hypothetical=u.duplicate(true)
  hypothetical.pos=p
  if opponents.any(func(t):return can_attack(hypothetical,t)):
   goal=p
   break
  for d in DIRS:
   var n=p+d
   if available(n) and not visited.has(n):
    visited[n]=int(visited[p])+1
    prev[n]=p
    queue.append(n)
 if goal!=null and goal!=u.pos:
  var p:Vector2i=goal
  while int(visited[p])>int(u.move):p=prev[p]
  if legal_action_for_move(u,p):
   return {"kind":"move","target":p}
 return {"kind":"defend","target":Vector2i(-1,-1)}

func legal_action_for_move(u:Dictionary,p:Vector2i)->bool:
 return reachable(u).has(p)

func enemy_step()->bool:
 if not active_enemy():return false
 var choice=intent(actor())
 if execute(choice.kind,choice.target):return true
 # No silent skip: explicit recoverable refusal, no committed mutation.
 return false

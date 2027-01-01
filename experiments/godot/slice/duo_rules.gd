extends "res://tactics/tactical_rules.gd"

# Keep the proof's two alternating pairs. Only choice of lead and deployment
# differ. The existing abilities, guard, AI, sight and terminal rules still apply.
func start(input:Dictionary,_pair:bool=true)->void:
 super.start(input,true)
 var starts=[Vector2i(1,1),Vector2i(5,4),Vector2i(0,4),Vector2i(5,0)]
 var names=["Pulse","Claw","Fist","Beam"]
 for i in units.size():
  units[i].pos=starts[i]
  units[i].label=names[i]
 units[2].move=3
 units[2].id="ally2"
 units[3].id="common2"
 _event("deployment",{"positions":starts.map(func(p):return _coord(p))})

func can_lead()->bool:
 return outcome=="" and cursor==0 and units[0].hp>0 and units[2].hp>0

func lead(id:String)->bool:
 if not can_lead() or id!=units[2].instance:return false
 var first=units[0]
 units[0]=units[2]
 units[2]=first
 _event("lead",{"actor":id})
 return true

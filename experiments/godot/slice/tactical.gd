extends Control
signal finished(event:Dictionary)
const Rules=preload("res://tactics/tactical_rules.gd")
const Stage=preload("res://slice/stage.gd")
const Anim=preload("res://slice/animation.gd")
const Style=preload("res://slice/style.gd")
var rules=Rules.new()
var paired:=false
var leads:Dictionary={}

func choose_lead(id:String)->void:
 if not paired or busy or not running or not rules.lead(id):return
 choice=""
 feedback.text="Lead changed. Each living operator acts once per round."
 _refresh()

var stage:Control
var animator:RefCounted
var busy:=false
var running:=false
var sent:=false
var choice:=""
var detail:Label
var state_label:Label
var objective_label:Label
var feedback:Label
var diagnostics:Label
var move_button:Button
var attack_button:Button
var defend_button:Button
var exit_button:Button
var restart_button:Button
var mute_button:Button
var debug_button:Button
var speed:=1.0
var diagnostic_on:=false
var muted:=false
signal restart_requested
signal mute_changed(value:bool)

func _ready()->void:
 stage=Stage.new();stage.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT);add_child(stage)
 stage.ground_pressed.connect(_on_ground)
 animator=Anim.new(self,stage)
 Style.label(self,"OUTLIERS  /  FIELD OPERATIONS",Vector2(28,12),440,23,Style.WHITE)
 state_label=Style.label(self,"",Vector2(28,47),550,16,Style.TEAL)
 objective_label=Style.label(self,"EXTRACT  /  Reach the green marker",Vector2(614,17),630,20,Style.TEAL,HORIZONTAL_ALIGNMENT_RIGHT)
 detail=Style.label(self,"",Vector2(614,47),630,16,Style.PALE,HORIZONTAL_ALIGNMENT_RIGHT)
 feedback=Style.label(self,"Select Move or Pulse.",Vector2(28,631),1215,15,Style.WHITE)
 move_button=Style.make_button(self,"MOVE",Vector2(28,655),Vector2(175,48),select.bind("move"),true)
 attack_button=Style.make_button(self,"PULSE  /  4",Vector2(216,655),Vector2(175,48),select.bind("attack"))
 defend_button=Style.make_button(self,"GUARD",Vector2(404,655),Vector2(175,48),_guard)
 restart_button=Style.make_button(self,"RESTART",Vector2(670,655),Vector2(145,48),func():restart_requested.emit())
 exit_button=Style.make_button(self,"EXIT",Vector2(825,655),Vector2(100,48),abandon)
 mute_button=Style.make_button(self,"SOUND ON",Vector2(935,655),Vector2(140,48),_mute)
 debug_button=Style.make_button(self,"INFO",Vector2(1085,655),Vector2(145,48),_diagnostic)
 diagnostics=Style.label(self,"",Vector2(28,90),1150,14,Style.PALE)
 diagnostics.visible=false

func start(spec:Dictionary)->void:
 animator.cancel()
 animator.speed=speed
 stage.mute=muted
 mute_button.text="SOUND OFF" if muted else "SOUND ON"
 running=true;sent=false;busy=false;choice=""
 paired=spec.mode=="duo"
 if paired:
  objective_label.text="EXTRACT  /  Either ally reaches the green tile"
  leads.p1=Style.make_button(self,"PULSE",Vector2(28,83),Vector2(174,45),choose_lead.bind("p1"))
  leads.p2=Style.make_button(self,"FIST",Vector2(211,83),Vector2(174,45),choose_lead.bind("p2"))
  diagnostics.position=Vector2(405,92)
 rules.start(spec)
 stage.blocked=Rules.BLOCKED
 stage.objective=Rules.EXIT
 stage.sync_tactics(rules.units)
 feedback.text="Choose Move to route around the barricades, or Pulse when you have line of sight."
 if paired:feedback.text="Pick your lead above. One action each, alternating with enemies. Clear a path to extraction."
 _refresh()

func _mute()->void:
 muted=not muted;stage.mute=muted
 mute_button.text="SOUND OFF" if muted else "SOUND ON"
 mute_changed.emit(muted)

func _diagnostic()->void:
 diagnostic_on=not diagnostic_on
 diagnostics.visible=diagnostic_on
 _refresh()

func select(which:String)->void:
 if busy or not running or rules.active_enemy():return
 choice=which if choice!=which else ""
 feedback.text="Select a highlighted destination." if choice=="move" else ("Select an orange Common within range." if choice=="attack" else "Select Move or Pulse.")
 _refresh()

func _on_ground(point:Vector2)->void:
 if not running or busy or rules.active_enemy():return
 if paired and choice=="":
  var picked=stage.actor_at(point)
  for v in rules.units:
   if v.instance!=picked:continue
   if v.side=="ally":choose_lead(picked)
   feedback.text="%s   /   Move %d   •   %s %d   •   Range %d"%[v.label,v.move,v.ability.id.capitalize(),v.ability.damage,v.ability.range]
  return
 if choice=="move":
  request("move",stage.tile_at(point))
 elif choice=="attack":
  var id=stage.actor_at(point)
  var u=rules.units.filter(func(a):return a.instance==id)
  var target:Vector2i=u[0].pos if not u.is_empty() else stage.tile_at(point)
  if paired:
   var tile:Vector2i=stage.tile_at(point)
   if rules.legal_action("attack",tile):target=tile
  request("attack",target)
 else:
  var id=stage.actor_at(point)
  if id=="p1":feedback.text="Operator: Pulse 4 damage, range 3, move 2 tiles. Guard reduces the next hit."
  if id=="e1":feedback.text="Common: Strike 3 damage, adjacent targets."

func _guard()->void:
 request("defend",Vector2i(-1,-1))

func request(kind:String,target:Vector2i)->void:
 if not running or busy or rules.active_enemy():return
 if not rules.legal_action(kind,target):
  feedback.text="Unavailable: choose a legal tile or visible enemy in range."
  return
 busy=true;choice=""
 _refresh()
 var token:int=animator.generation
 if not await _perform(kind,target,token):
  if animator.alive(token):
   busy=false;feedback.text="Action interrupted; restart to recover.";_refresh()
  return
 if not running or not animator.alive(token):return
 while running and rules.active_enemy() and animator.alive(token):
  var ai:Dictionary=rules.intent(rules.actor())
  if ai.is_empty():break
  feedback.text="Common responding: "+str(ai.kind).capitalize()
  if not await _perform(str(ai.kind),ai.target,token):
   if animator.alive(token):busy=false;feedback.text="Enemy action refused — restart.";_refresh()
   return
 if not running or not animator.alive(token):return
 busy=false
 _refresh()
 _finish_if_needed()

func _route(u:Dictionary,target:Vector2i)->Array[Vector2i]:
 var queue:Array[Vector2i]=[u.pos]
 var prev:Dictionary={u.pos:u.pos}
 while not queue.is_empty():
  var p:Vector2i=queue.pop_front()
  if p==target:break
  for d in Rules.DIRS:
   var n:Vector2i=p+d
   if not prev.has(n) and rules.available(n):
    prev[n]=p;queue.append(n)
 var result:Array[Vector2i]=[]
 if prev.has(target):
  var p:=target
  while p!=u.pos:
   result.push_front(p);p=prev[p]
 return result

func _perform(kind:String,target:Vector2i,token:int)->bool:
 if not animator.alive(token) or not running:return false
 if not rules.legal_action(kind,target):return false
 var u:Dictionary=rules.actor()
 var id:String=u.instance
 if kind=="move":
  var route:=_route(u,target)
  for p in route:
   if not await animator.travel(id,stage.ground(Vector2(p)),lerpf(165,215,float(p.y)/4),token):return false
  if not animator.alive(token) or not running:return false
  if not rules.execute(kind,target):return false
  stage.sync_tactics(rules.units)
  feedback.text="%s repositioned."%u.label
 elif kind=="attack":
  var target_u:Dictionary=rules.at(target)
  if target_u.is_empty():return false
  var enemy_id:String=target_u.instance
  var ability:String=str(u.ability.id)
  if not await animator.prepare_strike(id,enemy_id,ability,token):return false
  if not running or not animator.alive(token):return false
  # Authoritative impact: commit exactly once, when effect reaches target.
  if not rules.execute(kind,target):return false
  var hit:Dictionary={}
  for e in rules.trace:
   if e.kind=="attack" and e.actor==id:hit=e
  feedback.text="%s dealt %d damage."%[str(u.ability.id).capitalize(),int(hit.get("damage",0))]
  if int(target_u.hp)==0:feedback.text+="  Target down."
  if not await animator.recover(id,enemy_id,int(target_u.hp),token):return false
  stage.sync_tactics(rules.units)
 else:
  if not await animator.guard(id,token):return false
  if not running or not animator.alive(token) or not rules.execute(kind,target):return false
  animator.clear_guard(id)
  feedback.text="%s guarded."%u.label
 _refresh()
 return true

func _refresh()->void:
 var who:Dictionary=rules.actor()
 var available:=running and not busy and not rules.active_enemy() and not who.is_empty()
 move_button.disabled=not available
 attack_button.disabled=not available
 defend_button.disabled=not available
 stage.targets.clear()
 stage.highlights.clear()
 stage.attack_highlight=""
 if available and choice=="move":
  for p in rules.reachable(who):stage.highlights.append(p)
 if available and choice=="attack":
  for enemy in rules.units:
   if rules.can_attack(who,enemy):
    stage.attack_highlight=str(enemy.instance)
    if paired:stage.targets.append(enemy.instance)
 state_label.text="ROUND %02d  /  %s"%[rules.round_index,"OPERATOR TURN" if available else ("COMMON TURN" if rules.active_enemy() else "RESOLVING")]
 detail.text="Move 2  |  Pulse range 3  |  Guard"
 if paired and not who.is_empty():
  stage.active=who.instance
  for v in rules.units:
   if v.side!="ally":continue
   var btn:Button=leads[v.instance]
   btn.disabled=not available or not rules.can_lead() or who.instance==v.instance
   btn.text=v.label.to_upper()+("  KO" if v.hp<=0 else ("  NOW" if who.instance==v.instance else "  "+str(v.hp)+" HP"))
  state_label.text="ROUND %02d  /  %s  /  %s"%[rules.round_index,who.label.to_upper(),"YOUR TURN" if available else "RESOLVING"]
  detail.text="Move %d   |   %s %d   |   Range %d   |   Guard -2"%[who.move,who.ability.id.capitalize(),who.ability.damage,who.ability.range]
  if available:
   attack_button.text=who.ability.id.to_upper()+"  /  "+str(who.ability.damage)
   if choice=="attack" and stage.targets.is_empty():feedback.text="No clear shot. Check range and barricades, then move or guard."
 diagnostics.text="Trace events: %d  |  Fixture seed: %d  |  Missing candidate assets: %s"%[rules.trace.size(),int(rules.spec.get("seed",73)),", ".join(stage.missing)]
 stage.queue_redraw()

func abandon()->void:
 if not running:return
 animator.cancel();running=false;busy=false
 rules.abandon()
 _finish_if_needed()

func _finish_if_needed()->void:
 if not sent and rules.outcome!="":
  sent=true;running=false;animator.cancel()
  finished.emit(rules.result())

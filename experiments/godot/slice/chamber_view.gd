extends Control
signal finished(event:Dictionary)
signal restart_requested
signal mute_changed(value:bool)
const Chamber=preload("res://chamber.gd")
const Stage=preload("res://slice/stage.gd")
const Anim=preload("res://slice/animation.gd")
const Style=preload("res://slice/style.gd")
var rules:RefCounted
var stage:Control
var animator:RefCounted
var busy:=false
var running:=false
var sent:=false
var speed:=1.0
var muted:=false
var state_label:Label
var intent_label:Label
var feedback:Label
var pulse_button:Button
var guard_button:Button
var mute_button:Button
var exit_button:Button

func _ready()->void:
 stage=Stage.new();stage.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT);add_child(stage)
 stage.ground_pressed.connect(_inspect)
 animator=Anim.new(self,stage)
 Style.label(self,"OUTLIERS  /  CHAMBER",Vector2(28,12),480,24,Style.WHITE)
 state_label=Style.label(self,"",Vector2(28,47),600,16,Style.TEAL)
 intent_label=Style.label(self,"",Vector2(640,24),612,21,Style.AMBER,HORIZONTAL_ALIGNMENT_RIGHT)
 feedback=Style.label(self,"Pulse to attack; Guard heavy strikes.",Vector2(28,631),1215,16,Style.PALE)
 pulse_button=Style.make_button(self,"PULSE  /  4",Vector2(28,655),Vector2(220,48),request.bind("pulse"),true)
 guard_button=Style.make_button(self,"GUARD",Vector2(260,655),Vector2(220,48),request.bind("guard"))
 Style.make_button(self,"RESTART",Vector2(825,655),Vector2(130,48),func():restart_requested.emit())
 exit_button=Style.make_button(self,"EXIT",Vector2(965,655),Vector2(115,48),abandon)
 mute_button=Style.make_button(self,"SOUND ON",Vector2(1090,655),Vector2(162,48),_mute)

func start(spec:Dictionary)->void:
 animator.cancel();animator.speed=speed;stage.mute=muted
 mute_button.text="SOUND OFF" if muted else "SOUND ON"
 rules=Chamber.new(spec)
 running=true;busy=false;sent=false
 stage.sync_chamber(rules.hero,rules.enemy)
 _refresh()

func _inspect(point:Vector2)->void:
 if busy:return
 var id=stage.actor_at(point)
 if id=="p1":feedback.text="Operator 01: Pulse deals 4 damage. Guard prevents the next hit."
 elif id=="e1":feedback.text="Common 01: Basic strike 3; heavy strike 9 every third exchange."

func _mute()->void:
 muted=not muted;stage.mute=muted
 mute_button.text="SOUND OFF" if muted else "SOUND ON"
 mute_changed.emit(muted)

func request(action:String)->void:
 if busy or not running or action not in ["guard","pulse"]:return
 busy=true;_refresh()
 var token:int=animator.generation
 if action=="pulse":
  if not await animator.prepare_strike("p1","e1","pulse",token):return
 else:
  if not await animator.guard("p1",token):return
 if not running or not animator.alive(token):return
 # Existing chamber rule commits one exchange at contact; health is displayed
 # independently at the corresponding operator and enemy animation events.
 if not rules.choose(action):
  animator.clear_guard("p1");busy=false;_refresh();return
 var result:Dictionary=rules.log.back()
 if action=="pulse":
  feedback.text="Pulse connected  /  %d damage"%result.dealt
  if not await animator.recover("p1","e1",int(rules.enemy.hp),token):return
 if int(rules.enemy.hp)>0:
  feedback.text="Common  /  "+str(result.intent).capitalize()
  if not await animator.prepare_strike("e1","p1","strike",token):return
  if int(result.received)>0:
   if not await animator.recover("e1","p1",int(rules.hero.hp),token):return
  else:
   feedback.text="Guard blocked the strike."
   if not await animator.blocked_recover("e1","p1",token):return
 if not running or not animator.alive(token):return
 stage.sync_chamber(rules.hero,rules.enemy)
 busy=false
 feedback.text="Exchange complete  /  dealt %d  •  received %d"%[result.dealt,result.received]
 _refresh()
 if rules.outcome!="":_finish()

func _refresh()->void:
 state_label.text="EXCHANGE %02d  /  %s"%[rules.log.size()+1,"RESOLVING" if busy else "YOUR ACTION"]
 intent_label.text="NEXT STRIKE  /  "+("HEAVY  9" if rules.intent()=="heavy" else "BASIC  3")
 pulse_button.disabled=busy or not running
 guard_button.disabled=busy or not running

func abandon()->void:
 if not running:return
 running=false;animator.cancel()
 _finish()
func _finish()->void:
 if sent:return
 sent=true;running=false;animator.cancel()
 finished.emit(rules.result())

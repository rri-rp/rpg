extends Control
signal finished(result:Dictionary)
const Rules=preload("res://tactics/tactical_rules.gd")
const Shared=preload("res://shared.gd")
var rules=Rules.new()
var grid:GridContainer
var status:Label
var detail:Label
var feed:Label
var defend:Button
var exit_button:Button
var retry:Button
var tiles:Dictionary={}
var running:bool=false
var sent:bool=false
var epoch:int=0
var busy:bool=false
var intent_target=Vector2i(-1,-1)

func _ready()->void:
 var base=ColorRect.new()
 base.color=Color("#141e28")
 base.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 base.mouse_filter=Control.MOUSE_FILTER_IGNORE
 add_child(base)
 var pad=MarginContainer.new()
 pad.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 for side in ["left","right","top","bottom"]:pad.add_theme_constant_override("margin_"+side,20)
 add_child(pad)
 var layout=VBoxContainer.new()
 layout.add_theme_constant_override("separation",12)
 pad.add_child(layout)
 var heading=Label.new()
 heading.text="OUTLIERS  /  TACTICAL TRIAL    •    EXTRACTION"
 heading.add_theme_font_size_override("font_size",28)
 heading.add_theme_color_override("font_color",Color("#f47c3c"))
 layout.add_child(heading)
 status=Label.new()
 status.add_theme_font_size_override("font_size",20)
 layout.add_child(status)
 var body=HBoxContainer.new()
 body.size_flags_vertical=Control.SIZE_EXPAND_FILL
 body.add_theme_constant_override("separation",20)
 layout.add_child(body)
 grid=GridContainer.new()
 grid.columns=7
 grid.size_flags_horizontal=Control.SIZE_EXPAND_FILL
 grid.size_flags_vertical=Control.SIZE_EXPAND_FILL
 grid.add_theme_constant_override("h_separation",3)
 grid.add_theme_constant_override("v_separation",3)
 body.add_child(grid)
 for y in range(5):
  for x in range(7):
   var p=Vector2i(x,y)
   var b=Button.new()
   b.custom_minimum_size=Vector2(88,70)
   b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
   b.size_flags_vertical=Control.SIZE_EXPAND_FILL
   b.add_theme_font_size_override("font_size",15)
   b.expand_icon=true
   b.icon_alignment=HORIZONTAL_ALIGNMENT_CENTER
   b.vertical_icon_alignment=VERTICAL_ALIGNMENT_TOP
   b.pressed.connect(_select.bind(p))
   grid.add_child(b)
   tiles[p]=b
 var aside=VBoxContainer.new()
 aside.custom_minimum_size.x=280
 aside.add_theme_constant_override("separation",12)
 body.add_child(aside)
 detail=Label.new()
 detail.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 detail.add_theme_font_size_override("font_size",17)
 aside.add_child(detail)
 feed=Label.new()
 feed.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 feed.add_theme_font_size_override("font_size",18)
 feed.size_flags_vertical=Control.SIZE_EXPAND_FILL
 aside.add_child(feed)
 defend=Button.new()
 defend.text="DEFEND  /  reduce next hit"
 defend.custom_minimum_size.y=48
 defend.pressed.connect(_defend)
 aside.add_child(defend)
 retry=Button.new()
 retry.text="Retry enemy turn"
 retry.custom_minimum_size.y=48
 retry.hide()
 retry.pressed.connect(_retry)
 aside.add_child(retry)
 exit_button=Button.new()
 exit_button.text="EXIT TEST"
 exit_button.custom_minimum_size.y=48
 exit_button.pressed.connect(_exit)
 aside.add_child(exit_button)
 if get_parent()==get_tree().root: start(Shared.make_spec("tactics",1,73))

func start(spec:Dictionary)->void:
 epoch+=1
 sent=false
 busy=false
 running=true
 retry.hide()
 rules.start(spec)
 feed.text="Find an opening around the barricade. Reach the marked extraction tile."
 _refresh()

func _select(p:Vector2i)->void:
 if busy or not running or rules.active_enemy():return
 if rules.legal_action("attack",p):_act("attack",p)
 elif rules.legal_action("move",p):_act("move",p)
 else:feed.text="Not a legal destination or target. Use a highlighted tile."

func _defend()->void:
 if running and not busy and not rules.active_enemy():_act("defend",Vector2i(-1,-1))

func _act(kind:String,p:Vector2i)->void:
 if not rules.execute(kind,p):return
 busy=true
 _show_latest()
 _refresh()
 var token=epoch
 await get_tree().create_timer(0.32).timeout
 if not is_inside_tree() or token!=epoch:return
 await _drive(token)

func _drive(token:int)->void:
 while rules.active_enemy() and token==epoch:
  var ai=rules.intent(rules.actor())
  feed.text="COMMON INTENT: "+str(ai.kind).to_upper()
  _refresh()
  await get_tree().create_timer(0.38).timeout
  if not is_inside_tree() or token!=epoch:return
  if not rules.enemy_step():
   feed.text="Enemy action refused. No state was committed. Retry or exit."
   retry.show()
   busy=false
   _refresh()
   return
  _show_latest()
  _refresh()
  await get_tree().create_timer(0.32).timeout
  if not is_inside_tree() or token!=epoch:return
 busy=false
 _refresh()
 _finish_if_needed()

func _retry()->void:
 if not running or busy or not rules.active_enemy():return
 retry.hide()
 busy=true
 await _drive(epoch)

func _exit()->void:
 if not running:return
 epoch+=1
 busy=false
 rules.abandon()
 _finish_if_needed()

func _finish_if_needed()->void:
 if rules.outcome!="" and not sent:
  sent=true
  running=false
  status.text=rules.outcome.to_upper()+"  •  TRIAL COMPLETE"
  feed.text="Result: "+str(rules.trace.back().get("reason",""))
  _refresh()
  finished.emit(rules.result())

func _show_latest()->void:
 var event=rules.trace.back()
 if event.kind=="result" and rules.trace.size()>1:event=rules.trace[rules.trace.size()-2]
 match event.kind:
  "move":feed.text=str(event.actor).to_upper()+"  •  REPOSITION   "+str(event.from)+" → "+str(event.to)
  "attack":
   feed.text=str(event.actor).to_upper()+"  •  "+str(event.ability).to_upper()+"    −"+str(event.damage)+" HP"+("  /  KO" if event.ko else "")
   var p=Vector2i(event.to[0],event.to[1])
   var tw=create_tween()
   tiles[p].modulate=Color(1.7,0.7,0.5)
   tw.tween_property(tiles[p],"modulate",Color.WHITE,0.35)
  "defend":feed.text=str(event.actor).to_upper()+"  •  GUARD UP"

func _refresh()->void:
 var u=rules.actor()
 var ready=running and not busy and not u.is_empty() and not rules.active_enemy()
 var reach=rules.reachable(u) if ready else {}
 var ai=rules.intent(u) if rules.active_enemy() else {}
 if not u.is_empty() and rules.outcome=="":
  status.text="ROUND %02d   /   %s TURN"%[rules.round_index,str(u.label).to_upper()]
 detail.text="OBJECTIVE\nReach the extraction square.\n\n"
 for a in rules.units:
  detail.text+=str(a.label)+"  %d/%d HP"%[a.hp,a.max_hp]+("  • GUARD" if a.guard else "")+"\n"
 detail.text+="\nTEAL: legal movement\nORANGE: legal attack\nRange and walls limit Pulse; Common must approach."
 if not ai.is_empty():detail.text+="\n\nEnemy plans: "+str(ai.kind)
 defend.disabled=not ready
 for p in tiles:
  var b:Button=tiles[p]
  var a=rules.at(p)
  b.icon=null
  var color=Color("#354451") if (p.x+p.y)%2==0 else Color("#2a3945")
  var label=""
  if p in rules.BLOCKED:
   color=Color("#101b24")
   label="▥\nBARRICADE"
  elif p==rules.EXIT:
   color=Color("#aa6237")
   label="⇥\nEXTRACT"
  if reach.has(p):color=Color("#216462")
  if not a.is_empty():
   color=Color("#315875") if a.side=="ally" else Color("#74424a")
   if ready and rules.can_attack(u,a):color=Color("#b85735")
   label=("%s\n%d HP"%[a.label,a.hp])
   var asset=Shared.resolve(str(a.asset_key),"idle")
   var asset_path=str(asset.get("path",""))
   if not asset_path.is_empty() and ResourceLoader.exists(asset_path,"Texture2D"):
    b.icon=load(asset_path) as Texture2D
  b.text=label
  b.disabled=not ready
  for state in ["normal","hover","pressed","disabled","focus"]:
   var style=StyleBoxFlat.new()
   style.bg_color=color.lightened(0.14) if state=="hover" else color
   style.set_border_width_all(2)
   style.border_color=Color("#ef864b") if (ready and not a.is_empty() and rules.can_attack(u,a)) or p==rules.EXIT else Color("#526371")
   if state=="focus":style.border_color=Color("#ffffff")
   b.add_theme_stylebox_override(state,style)
  b.add_theme_color_override("font_disabled_color",Color("#e6edf1"))

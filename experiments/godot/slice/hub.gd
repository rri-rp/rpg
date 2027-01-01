extends Control
signal finished(event:Dictionary)
const Shared=preload("res://shared.gd")
const Stage=preload("res://slice/stage.gd")
const Style=preload("res://slice/style.gd")
const Tactical=preload("res://slice/tactical.tscn")
const Chamber=preload("res://slice/chamber_view.tscn")
var sequence:=0
var active:Dictionary={}
var marker:=false
var phase:=""
var room:Control
var layer:Control
var last:Dictionary={}
var epoch:=0
var speed:=1.0
var muted:=false
var result_count:=0

func _ready()->void:
 hub()

func screen(name_:String)->void:
 epoch+=1
 if is_instance_valid(layer):
  layer.hide()
  layer.queue_free()
 layer=Control.new()
 add_child(layer)
 layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 phase=name_

func background(show_operator:bool=true)->Control:
 var stage=Stage.new()
 stage.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 layer.add_child(stage)
 stage.mouse_filter=Control.MOUSE_FILTER_IGNORE
 stage.tactical=false
 if show_operator:
  stage.sync_chamber(Shared.unit("operator-01"),Shared.unit("common-01"))
  stage.actors.resize(1)
  stage.actors[0].feet=Vector2(910,583)
  stage.actors[0].height=430.0
 return stage

func hub()->void:
 screen("hub")
 background()
 Style.label(layer,"OUTLIERS  /  TRAINING FACILITY",Vector2(28,24),850,24)
 Style.label(layer,"SESSION / "+("PROFICIENCY 01" if marker else "UNMARKED"),Vector2(840,24),412,20,Style.TEAL,HORIZONTAL_ALIGNMENT_RIGHT)
 var panel=ColorRect.new();panel.color=Color(.035,.065,.09,.82);panel.position=Vector2(28,147);panel.size=Vector2(575,397)
 panel.mouse_filter=Control.MOUSE_FILTER_IGNORE;layer.add_child(panel)
 Style.label(layer,"FIELD\nQUALIFICATION",Vector2(52,171),520,48)
 Style.label(layer,"Solo practice or paired extraction.",Vector2(54,311),500,25,Style.TEAL)
 Style.label(layer,"Complete chamber practice, then\ndeploy through the tactical course.",Vector2(54,365),500,21,Style.PALE)
 Style.label(layer,"Session marker never changes combat stats.",Vector2(54,462),510,17,Style.PALE)
 Style.make_button(layer,"CHAMBER",Vector2(28,650),Vector2(260,55),launch.bind("chamber"),true)
 Style.make_button(layer,"TACTICAL DEPLOYMENT",Vector2(301,650),Vector2(315,55),launch.bind("tactics"))
 Style.make_button(layer,"INSPECT",Vector2(629,650),Vector2(180,55),inspect)
 Style.make_button(layer,"2v2  /  GRID TRIAL",Vector2(822,650),Vector2(430,55),launch.bind("duo"),true)

func inspect()->void:
 screen("inspect");background()
 Style.label(layer,"OUTLIERS  /  PERSONNEL",Vector2(28,24),800,24)
 var u=Shared.unit("operator-01")
 var panel=ColorRect.new();panel.color=Color(.035,.065,.09,.90);panel.position=Vector2(35,150);panel.size=Vector2(595,402);panel.mouse_filter=Control.MOUSE_FILTER_IGNORE;layer.add_child(panel)
 Style.label(layer,"OPERATOR 01",Vector2(56,179),550,42,Style.WHITE)
 Style.label(layer,"HEALTH 12  /  RANGE 3  /  MOVE 2",Vector2(57,250),550,22,Style.TEAL)
 Style.label(layer,"PULSE · 4 damage\nGUARD · Mitigate the next attack\nTactical deployment · Reach extraction",Vector2(57,305),555,23,Style.PALE)
 Style.make_button(layer,"RETURN",Vector2(28,650),Vector2(260,55),hub)
 Style.make_button(layer,"CHAMBER",Vector2(300,650),Vector2(260,55),launch.bind("chamber"),true)

func launch(mode:String)->void:
 if not active.is_empty() or mode not in ["chamber","tactics","duo"]:return
 sequence+=1
 active=Shared.make_spec("tactics" if mode=="duo" else mode,sequence)
 if mode=="duo":active.mode="duo"
 screen(mode)
 room=(Chamber if mode=="chamber" else Tactical).instantiate()
 if mode=="duo":room.rules=preload("res://slice/duo_rules.gd").new()
 room.speed=speed;room.muted=muted
 layer.add_child(room)
 room.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 room.finished.connect(accept_result)
 room.restart_requested.connect(restart)
 room.mute_changed.connect(func(value):muted=value)
 room.start(active.duplicate(true))

func restart()->void:
 if active.is_empty() or not is_instance_valid(room):return
 var mode:String=active.mode
 room.abandon()
 launch(mode)

func accept_result(result:Dictionary)->void:
 if active.is_empty() or result.get("run_id")!=sequence or result.get("mode")!=active.mode:return
 if not is_instance_valid(room) or result!=room.rules.result():return
 if result.get("outcome") not in ["victory","defeat","abandoned"]:return
 if active.mode=="chamber" and result.outcome=="victory":marker=true
 last=result.duplicate(true)
 active={}
 result_count+=1
 screen("result")
 background(false)
 var panel=ColorRect.new();panel.color=Color(.035,.065,.09,.91);panel.position=Vector2(270,140);panel.size=Vector2(740,396);panel.mouse_filter=Control.MOUSE_FILTER_IGNORE;layer.add_child(panel)
 Style.label(layer,last.mode.to_upper()+"  /  RUN %02d"%sequence,Vector2(280,180),720,22,Style.PALE,HORIZONTAL_ALIGNMENT_CENTER)
 Style.label(layer,last.outcome.to_upper(),Vector2(280,240),720,61,Style.TEAL,HORIZONTAL_ALIGNMENT_CENTER)
 Style.label(layer,"PROFICIENCY 01" if marker else "NO SESSION MARKER",Vector2(280,347),720,25,Style.WHITE,HORIZONTAL_ALIGNMENT_CENTER)
 Style.label(layer,"Review-only training state. No campaign progress.",Vector2(280,420),720,19,Style.PALE,HORIZONTAL_ALIGNMENT_CENTER)
 Style.make_button(layer,"RETURN TO HUB",Vector2(28,650),Vector2(300,55),hub)
 Style.make_button(layer,"REPLAY",Vector2(342,650),Vector2(260,55),launch.bind(last.mode))
 Style.make_button(layer,"DEPLOY TO TACTICS",Vector2(616,650),Vector2(320,55),launch.bind("tactics"),true)
 print("SLICE RESULT ",JSON.stringify(last))
 finished.emit(last.duplicate(true))

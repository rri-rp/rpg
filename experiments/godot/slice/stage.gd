extends Control
signal ground_pressed(point:Vector2)
const ROOT="res://slice_art/"
const Shared=preload("res://shared.gd")
const TEAL=Color("#5fe6bc")
const ORANGE=Color("#f28b4f")
var actors:Array[Dictionary]=[]
var art_cache:Dictionary={}
var tactical:=true
var blocked:Array=[]
var objective:=Vector2i(6,0)
var highlights:Array[Vector2i]=[]
var targets:Array[String]=[]
var active:=""
var attack_highlight:=""
var mode:=""
var fx:Dictionary={}
var missing:Array[String]=[]
var bg:Texture2D
var mute:=false:
 set(value):
  mute=value
  if value and is_instance_valid(player):player.stop();player.stream=null
var player:AudioStreamPlayer
var t:=0.0

func _ready()->void:
 mouse_filter=Control.MOUSE_FILTER_STOP
 bg=texture("room")
 player=AudioStreamPlayer.new()
 add_child(player)

func texture(key:String)->Texture2D:
 if art_cache.has(key):return art_cache[key]
 var path=ROOT+key+".png"
 var tex:Texture2D=null
 if ResourceLoader.exists(path,"Texture2D"):
  tex=load(path) as Texture2D
 if tex==null and not missing.has(key):missing.append(key)
 art_cache[key]=tex
 return tex

func fallback(key:String)->Texture2D:
 var id="operator-01" if key=="operator" else "common-01"
 var d=Shared.resolve(id)
 if d.is_empty():return null
 return load(d.path) as Texture2D

func pose_tex(a:Dictionary)->Texture2D:
 var tex=texture(a.key+"_"+a.pose)
 if tex==null:tex=texture(a.key+"_idle")
 if tex==null and a.key in ["ally2","common2"]:tex=texture(("operator" if a.key=="ally2" else "common")+"_idle")
 if tex==null:tex=fallback(a.key)
 return tex

func ground(cell:Vector2)->Vector2:
 var depth=cell.y/4.0
 var spacing=lerpf(106.0,147.0,depth)
 return Vector2(640+(cell.x-3.0)*spacing,328.0+cell.y*65.0)

func cell_polygon(cell:Vector2i)->PackedVector2Array:
 var a=Vector2(cell)
 var out=PackedVector2Array()
 for delta in [Vector2(-.45,-.43),Vector2(.45,-.43),Vector2(.45,.43),Vector2(-.45,.43)]:
  out.append(ground(a+delta))
 return out

func tile_at(point:Vector2)->Vector2i:
 var result=Vector2i(-1,-1)
 for y in range(5):
  for x in range(7):
   var c=Vector2i(x,y)
   if Geometry2D.is_point_in_polygon(point,cell_polygon(c)):result=c
 return result

func actor_at(point:Vector2)->String:
 var copy=actors.duplicate()
 copy.sort_custom(func(a,b):return a.feet.y>b.feet.y)
 for a in copy:
  if int(a.hp)<=0:continue
  var rect=Rect2(a.feet-Vector2(a.height*.48,a.height*.96),Vector2(a.height*.96,a.height))
  if rect.has_point(point):return str(a.id)
 return ""

func _gui_input(event:InputEvent)->void:
 if event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.pressed:
  ground_pressed.emit(event.position)
  accept_event()

func sync_tactics(units:Array)->void:
 tactical=true
 var next:Array[Dictionary]=[]
 for u in units:
  var old=actor(str(u.instance))
  var key="operator" if u.id=="operator-01" else "common"
  if u.id in ["ally2","common2"]:key=u.id
  var a={"label":u.label,"id":str(u.instance),"key":key,"side":str(u.side),"hp":int(u.hp),"max_hp":int(u.max_hp),
  "feet":ground(Vector2(u.pos)),"height":lerpf(165.0,215.0,float(u.pos.y)/4.0),"pose":"idle","flip":false}
  if int(u.hp)==0:a.pose="ko"
  if not old.is_empty():a.flip=old.flip
  next.append(a)
 actors=next
 queue_redraw()

func sync_chamber(hero:Dictionary,enemy:Dictionary)->void:
 tactical=false
 actors=[
  {"id":"p1","key":"operator","side":"ally","hp":int(hero.hp),"max_hp":12,"feet":Vector2(355,563),"height":370.0,"pose":"ko" if int(hero.hp)<=0 else "idle","flip":false},
  {"id":"e1","key":"common","side":"enemy","hp":int(enemy.hp),"max_hp":10,"feet":Vector2(930,563),"height":370.0,"pose":"ko" if int(enemy.hp)<=0 else "idle","flip":false}]
 queue_redraw()

func actor(id:String)->Dictionary:
 for a in actors:
  if a.id==id:return a
 return {}

func set_pose(id:String,pose:String)->void:
 var a=actor(id)
 if not a.is_empty():
  a.pose=pose
 queue_redraw()

func face(id:String,direction:float)->void:
 var a=actor(id)
 if not a.is_empty():a.flip=(direction>0 if a.key in ["common","common2"] else direction<0)

func set_feet(id:String,point:Vector2,height:float=-1)->void:
 var a=actor(id)
 if not a.is_empty():
  a.feet=point
  if height>0:a.height=height
 queue_redraw()

func set_hp(id:String,hp:int)->void:
 var a=actor(id)
 if not a.is_empty():a.hp=hp
 queue_redraw()

func _exit_tree()->void:
 if is_instance_valid(player):
  player.stop()
  player.stream=null

func play(key:String)->void:
 if mute:return
 if player.playing:player.stop()
 player.stream=null
 var path=ROOT+key+".wav"
 if ResourceLoader.exists(path,"AudioStream"):
  player.stream=load(path)
 else:
  # deterministic small synthesized UI sound, not music
  var rate=22050
  var count=int(rate*.14)
  var bytes=PackedByteArray()
  bytes.resize(count*2)
  for i in range(count):
   var time=float(i)/rate
   var freq=lerpf(660.0 if key=="pulse" else 350.0,130.0,float(i)/count)
   var val=int(sin(TAU*freq*time)*4700.0*(1.0-float(i)/count))
   bytes.encode_s16(i*2,val)
  var stream=AudioStreamWAV.new()
  stream.format=AudioStreamWAV.FORMAT_16_BITS
  stream.mix_rate=rate
  stream.data=bytes
  player.stream=stream
 player.play()

func _process(delta:float)->void:
 t+=delta
 queue_redraw()

func _ellipse(center:Vector2,radius:Vector2,color:Color)->void:
 var pts=PackedVector2Array()
 for i in range(32):
  var angle=float(i)*TAU/32
  pts.append(center+Vector2(cos(angle)*radius.x,sin(angle)*radius.y))
 draw_colored_polygon(pts,color)

func _bg()->void:
 if bg!=null:
  draw_texture_rect(bg,Rect2(Vector2.ZERO,Vector2(1280,720)),false)
 else:
  draw_rect(Rect2(0,0,1280,720),Color("#172a3a"))
  draw_colored_polygon(PackedVector2Array([Vector2(0,280),Vector2(1280,280),Vector2(1280,720),Vector2(0,720)]),Color("#354d5c"))
  for x in range(7):
   var anchor=Vector2(640+(x-3)*190,720)
   draw_line(Vector2(640+(x-3)*95,280),anchor,Color("#526975"),2)
  draw_rect(Rect2(70,85,1140,134),Color("#263e4f"))
  for i in range(6):draw_rect(Rect2(100+i*180,110,155,74),Color("#152430"))
 # restrained contrast bars, stage remains dominant
 draw_rect(Rect2(0,0,1280,79),Color(0.025,0.055,0.08,.88))
 draw_rect(Rect2(0,623,1280,97),Color(0.025,0.055,0.08,.94))

func _obstacle(p:Vector2i)->void:
 var feet=ground(Vector2(p))
 var tex=texture("obstacle")
 if tex!=null:
  draw_texture_rect(tex,Rect2(feet-Vector2(61,81),Vector2(122,88)),false)
  return
 # recognizable industrial reinforced low barricade; hard edges and hazard stripe
 _ellipse(feet,Vector2(60,14),Color(0,0,0,.32))
 var face=Rect2(feet-Vector2(48,67),Vector2(96,63))
 draw_rect(face,Color("#253b47"))
 draw_rect(face.grow(-4),Color("#5e7881"))
 draw_rect(Rect2(face.position+Vector2(8,10),Vector2(80,12)),Color("#23323b"))
 for i in range(6):
  var x=face.position.x+8+i*14
  draw_colored_polygon(PackedVector2Array([Vector2(x,feet.y-58),Vector2(x+7,feet.y-58),Vector2(x+14,feet.y-46),Vector2(x+7,feet.y-46)]),Color("#e5a944"))
 draw_colored_polygon(PackedVector2Array([face.position,face.position+Vector2(10,-8),face.position+Vector2(106,-8),face.position+Vector2(96,0)]),Color("#9aacaf"))
 draw_rect(Rect2(feet-Vector2(55,7),Vector2(110,8)),Color("#152a34"))

func _extraction()->void:
 var c=ground(Vector2(objective))
 var poly=cell_polygon(objective)
 draw_colored_polygon(poly,Color(0.1,.73,.53,.20))
 var path=poly.duplicate();path.append(poly[0])
 draw_polyline(path,Color("#8be4b2"),2.0,true)
 var tex=texture("extraction")
 if tex!=null:draw_texture_rect(tex,Rect2(c-Vector2(36,40),Vector2(72,46)),false)
 else:
  draw_line(c+Vector2(-18,5),c+Vector2(0,-11),TEAL,4,true)
  draw_line(c+Vector2(0,-11),c+Vector2(18,5),TEAL,4,true)
 if actors.size()==4:c+=Vector2(0,-84)
 draw_rect(Rect2(c+Vector2(-36,12),Vector2(72,20)),Color(0.025,.065,.08,.90))
 draw_string(ThemeDB.fallback_font,c+Vector2(-33,27),"EXTRACT",HORIZONTAL_ALIGNMENT_LEFT,-1,13,TEAL)

func _actor(a:Dictionary)->void:
 var p:Vector2=a.feet
 var h:float=a.height
 _ellipse(p+Vector2(0,2),Vector2(h*.24,h*.055),Color(0,0,0,.4))
 if active==a.id and a.hp>0:
  _ellipse(p+Vector2(0,2),Vector2(h*.28,h*.07),Color(.32,.96,.8,.65) if a.side=="ally" else ORANGE)
 if attack_highlight==a.id or a.id in targets:
  _ellipse(p+Vector2(0,4),Vector2(h*.27,h*.07),Color(1,.40,.15,.6))
 var tex=pose_tex(a)
 if tex!=null:
  var candidate=tex.get_width()==640 and tex.get_height()==600
  var canvas_h=h*(600.0/(497.0 if a.key=="operator" else 473.0)) if candidate else h
  var w=canvas_h*float(tex.get_width())/maxf(float(tex.get_height()),1.0)
  var pivot=(566.0/600.0) if candidate else 1.0
  var target=Rect2(Vector2(-w*.5,-canvas_h*pivot),Vector2(w,canvas_h))
  var breathe=1.0+sin(t*3.2+(1.2 if a.key=="common" else 0.0))*.008 if a.pose=="idle" and candidate else 1.0
  draw_set_transform(p,0.0,Vector2(-1 if a.flip else 1,breathe))
  draw_texture_rect(tex,target,false,Color(1,1,1,.92 if int(a.hp)==0 else 1.0))
  draw_set_transform(Vector2.ZERO)
  if not candidate:
   draw_string(ThemeDB.fallback_font,p+Vector2(-56,-h-12),"ART FALLBACK",HORIZONTAL_ALIGNMENT_LEFT,-1,13,Color("#ffbb8b"))
func _actor_hud(a:Dictionary)->void:
 if int(a.hp)<=0:return
 var p:Vector2=a.feet
 var h:float=a.height
 var col=TEAL if a.side=="ally" else ORANGE
 var gw=100.0 if tactical else minf(100,h*.58)
 # Draw labels after physical obstacles; in tactics, small high-contrast nameplates
 # sit above the standing silhouette and cannot be eclipsed by a barricade.
 var base=p+Vector2(-gw*.5,-h-23 if tactical else 11)
 draw_rect(Rect2(base-Vector2(4,4),Vector2(gw+8,24)),Color(.025,.045,.06,.86))
 draw_rect(Rect2(base,Vector2(gw,5)),Color(.21,.26,.30))
 draw_rect(Rect2(base,Vector2(gw*float(a.hp)/float(a.max_hp),5)),col)
 var str_hp="%s  %d/%d"%["OPER" if a.side=="ally" else "COMMON",a.hp,a.max_hp]
 if actors.size()==4:
  str_hp="%s  %d/%d"%[a.label.to_upper(),a.hp,a.max_hp]
  if a.id==active or a.id in targets:draw_rect(Rect2(base-Vector2(5,5),Vector2(gw+10,26)),col,false,2)
 draw_string(ThemeDB.fallback_font,base+Vector2(2,18),str_hp,HORIZONTAL_ALIGNMENT_LEFT,-1,13,Color("#f5f3ee"))

func _effect()->void:
 if fx.is_empty():return
 var start:Vector2=fx.get("start",Vector2.ZERO)
 var end:Vector2=fx.get("end",Vector2.ZERO)
 var kind:String=fx.get("kind","pulse")
 var progress:float=fx.get("progress",0.0)
 var col=TEAL if kind=="pulse" else ORANGE
 if kind=="pulse":
  var stop=start.lerp(end,progress)
  var d=(stop-start).normalized()
  var n=d.orthogonal()
  var jag=PackedVector2Array([start,start.lerp(stop,.25)+n*9,start.lerp(stop,.48)-n*8,start.lerp(stop,.74)+n*6,stop])
  draw_polyline(jag,Color(col,.25),22,true)
  draw_polyline(jag,col,7,true)
  draw_polyline(jag,Color("#f6ffee"),2.5,true)
  for i in range(4):
   var corner=stop-d*(18+i*9)+n*(1 if i%2==0 else -1)*(8+i*4)
   draw_line(corner,corner-d*14,col,2.0,true)
 elif kind=="strike":
  var d=(end-start).normalized()
  var n=d.orthogonal()
  var c=start.lerp(end,progress)
  draw_colored_polygon(PackedVector2Array([c-d*58+n*6,c+d*12-n*16,c+d*36+n*12,c-d*46+n*22]),Color(col,.8))
  draw_line(c-d*30,c+d*29,Color.WHITE,4,true)
 elif kind=="guard":
  var pts=PackedVector2Array([end+Vector2(-45,-39),end+Vector2(0,-62),end+Vector2(45,-39),end+Vector2(36,16),end+Vector2(0,44),end+Vector2(-36,16),end+Vector2(-45,-39)])
  draw_polyline(pts,Color("#93e8f9"),4,true)
 if progress>=.95 and kind!="guard":
  for i in range(10):
   var a=float(i)*TAU/10
   var d=Vector2(cos(a),sin(a))
   draw_line(end+d*12,end+d*(28+12*sin(float(i)*3.8)),col,3,true)
  var tex=texture(kind)
  if tex!=null:
   draw_texture_rect(tex,Rect2(end-Vector2(48,48),Vector2(96,96)),false)

func _draw()->void:
 _bg()
 if tactical:
  if actors.size()==4:
   for y in range(5):
    for x in range(7):
     var rim=cell_polygon(Vector2i(x,y))
     rim.append(rim[0])
     draw_polyline(rim,Color(.04,.13,.16,.33),1.6,true)
  _extraction()
  for cell in highlights:
   var poly=cell_polygon(cell)
   draw_colored_polygon(poly,Color(.15,.86,.66,.22))
   var path=poly.duplicate();path.append(poly[0])
   draw_polyline(path,TEAL,2,true)
  var items:Array=[]
  for p in blocked:items.append({"kind":"wall","p":p,"y":ground(Vector2(p)).y})
  for a in actors:items.append({"kind":"actor","a":a,"y":a.feet.y})
  items.sort_custom(func(u,v):return u.y<v.y)
  for x in items:
   if x.kind=="wall":_obstacle(x.p)
   else:_actor(x.a)
 else:
  for a in actors:_actor(a)
 _effect()
 for a in actors:_actor_hud(a)

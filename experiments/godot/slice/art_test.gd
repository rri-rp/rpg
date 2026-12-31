extends SceneTree
const Stage=preload("res://slice/stage.gd")
const Shared=preload("res://shared.gd")
var passes:=0
var fails:=0
func _initialize()->void:
 run.call_deferred()
func check(ok:bool,msg:String)->void:
 if ok:passes+=1
 else:fails+=1;printerr("FAIL ",msg)
func run()->void:
 var stage=Stage.new();root.add_child(stage)
 check(stage.bg!=null,"room")
 for key in ["operator","common"]:
  var previous:Texture2D=null
  for pose in ["idle","move","windup","release","hit","ko"]:
   var tex=stage.texture(key+"_"+pose)
   check(tex!=null and tex.get_width()==640 and tex.get_height()==600,key+" "+pose)
   check(tex!=previous,key+" pose object distinct")
   previous=tex
 for key in ["pulse","strike","hit","guard","step"]:
  check(ResourceLoader.exists("res://slice_art/"+key+".wav","AudioStream"),key+" sound import")
 for key in ["obstacle","extraction","pulse","strike"]:
  check(stage.texture(key)!=null,key+" art")
 for y in range(5):
  for x in range(7):
   var p=Vector2i(x,y)
   check(stage.tile_at(stage.ground(Vector2(p)))==p,"tile center "+str(p))
 stage.sync_chamber(Shared.unit("operator-01"),Shared.unit("common-01"))
 stage.face("p1",1);check(not stage.actors[0].flip,"operator faces right")
 stage.face("e1",-1);check(not stage.actors[1].flip,"common faces left")
 stage.face("e1",1);check(stage.actors[1].flip,"common turns right")
 stage.mute=true;stage.play("pulse");check(not stage.player.playing,"mute")
 print("PRIVATE ART ",passes,"/",passes+fails)
 stage.queue_free();await process_frame
 quit(1 if fails else 0)

extends RefCounted
const WHITE=Color("#efeee9")
const TEAL=Color("#75e6c2")
const AMBER=Color("#ffa16a")
const PALE=Color("#9ab5be")
static func label(parent:Node,s:String,p:Vector2,w:float,fs:int,color:Color=WHITE,align:int=HORIZONTAL_ALIGNMENT_LEFT)->Label:
 var l=Label.new();l.text=s;l.position=p;l.size.x=w;l.horizontal_alignment=align
 l.add_theme_font_size_override("font_size",fs);l.add_theme_color_override("font_color",color)
 l.mouse_filter=Control.MOUSE_FILTER_IGNORE;parent.add_child(l);return l
static func make_button(parent:Node,s:String,p:Vector2,sz:Vector2,action:Callable,accent:bool=false)->Button:
 var b=Button.new();b.text=s;b.position=p;b.custom_minimum_size=sz;b.size=sz
 b.add_theme_font_size_override("font_size",20)
 for key in ["normal","hover","pressed","disabled","focus"]:
  var box=StyleBoxFlat.new();box.bg_color=Color("#194a44") if accent else Color("#233846")
  if key=="hover":box.bg_color=box.bg_color.lightened(.13)
  if key=="disabled":box.bg_color=Color("#18242c")
  box.border_color=Color("#609d8f") if accent else Color("#496576")
  if key=="focus":box.border_color=Color.WHITE
  box.set_border_width_all(1)
  box.set_corner_radius_all(5)
  b.add_theme_stylebox_override(key,box)
 b.pressed.connect(action);parent.add_child(b);return b

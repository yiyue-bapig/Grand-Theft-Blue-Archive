// Native NPR surfaces. Soft light retains the registered stone and wood
// scans. The other drawings use their own pigments and bypass the scan.
// All marks belong to a surface. Screen derivatives only determine their
// projected coverage; the same marks appear in mirrors and through doors.
float paintedAmount(int k){
  if(artMix<=0.||viewMode>.5)return 0.;
  if(cellSpace<.5&&(k==40||k==26))return 0.;
  if(artStyle>=6.)return artMix;
  if(artStyle!=1.&&artStyle!=3.&&artStyle!=4.)return 0.;
  if(k==14||k==17||k==15||k==12||k==28)return 0.;
  return artMix;
}
float strokeHill(float x,float halfWidth){
  float a=max(.0001,fwidth(x))*.6;
  return (1.-smoothstep(max(0.,halfWidth-a),halfWidth+a,abs(x)))*
    min(1.,halfWidth*2.2/a);
}
float inkRepeat(float u,float w){
  float a=max(.002,fwidth(u));
  float d=abs(fract(u+.5)-.5);
  return (1.-smoothstep(max(0.,w-a*.55),w+a*.55,d))*
    (1.-smoothstep(.095,.52,a))*min(1.,w*2.1/a);
}
// The otherwise unused alpha of the three canopy masks is a seamless
// hand-authored sheet of blooms, dry edges and tapered bristle strokes.
// 50% means no deposit. Scale the marks in metres, not screen pixels.
float brushAt(vec2 sheet){
  return texture(paintedMap,vec3(sheet,0.)).a-.497;
}
// One line per construction joint. Distant roofs retain their eave silhouette
// while isolated strokes disappear smoothly, before a line becomes a grid.
float jointStroke(int k,vec3 p,vec3 n,float width){
  float result=0.;
  if(glazedTile(k)){
    float side=k==50?strokeHill(vUv.x-.5,.064):inkRepeat(vUv.x+.5,width*.87);
    result=max(side,inkRepeat(vUv.y,width)*.61);
  }else if(cityModel&&(k==4||k==1||k==23)){
    vec2 st=(dominantFace(p,n)+vec2(4.15,-1.62))*masonryScale(k);
    vec2 cell=st*(k==1?vec2(2.):k==4?vec2(3.,4.):vec2(3.,2.));
    vec2 pix=max(vec2(.001),fwidth(cell));
    vec2 bed=abs(masonryPhase(cell,k==4));
    vec2 pen=width*(k==4?vec2(1.03,1.16):vec2(.48,.44));
    vec2 mark=(1.-smoothstep(max(vec2(0.),pen-pix*.54),pen+pix*.54,bed))*
       min(vec2(1.),pen*2.11/pix)*(1.-smoothstep(vec2(.092),vec2(.48),pix));
    result=max(mark.x,mark.y);
  }
  return result;
}
// Simple light-and-shadow cels. The shadow-map sample controls membership
// in the light shape, rather than multiplying a shaded PBR picture.
vec3 celSurface(int k,vec3 base,vec3 p,vec3 n,vec3 eye,vec4 field,
                float shadow,float cloud,float dist,bool tree,float wet){
  float nd=dot(n,sunDir);
  float day=1.-night;
  bool slope=cityModel&&(k==11||k==18||k==24);
  bool roof=glazedTile(k);
  bool metal=gilded(k)||k==45||k==25;
  float leafGroup=0.;
  if(tree){
    // Group sprays into a single crown shadow that crosses card boundaries.
    vec3 trunk=p-vec3(.19,0.,.14)*p.y;
    leafGroup=wind(trunk.xz*1.52+p.y*.811);
    nd=nd*.36+.18+(.89*leafGroup-.398);
  }
  float cut=tree?.17:roof?.34:slope?.14:lacquered(k)?.32:.21;
  float t=nd-cut;
  float pen=clamp(.58*fwidth(t),.006,.058)+artShade*.053;
  float band=smoothstep(-pen,pen,t);
  float edge=.04+.205*artShade+.063*smoothstep(32.,195.,dist);
  float shade=smoothstep(.47-edge,.47+edge,shadow);
  float lit=band*shade;
  float tint=saturate1((cloud-.16)*1.28);
  float ink=artInk*(1.-smoothstep(63.,198.,dist));
  float line=jointStroke(k,p,n,.007+artSurface*.011);
  float exposure=mix(.606,1.,field.r)*mix(.54,.46,day)+.49;
  float occl=exposure*(1.-(1.-field.g)*(.42+.48*artAO));
  vec3 indirect=mix(vec3(.593,.656,.904),vec3(.68,.56,.79),dusk);
  vec3 shadeLight=mix(indirect,vec3(.243,.294,.553),night);
  vec3 key=mix(vec3(1.12,1.077,1.014),vec3(1.17,.842,.677),dusk);
  key=mix(key,vec3(.572,.674,.96),night);
  shadeLight*=.872+.128*field.r;
  shadeLight+=vec3(.048,.029,.029)*field.b*day;
  vec3 flatLight=mix(shadeLight,key,lit*(.31+.69*tint));
  flatLight=mix(flatLight,mix(shadeLight,key,.31),.36*cloudCover);
  vec3 paint=base*flatLight*occl;
  if(roof){
    // One light-facing strip is painted on each cover tile.
    float coverRoll=inkRepeat(vUv.x-.245,.124)*smoothstep(.01,.25,nd);
    paint+=vec3(.092,.144,.186)*coverRoll*shade*artSurface*(.24+.76*day);
  }else if(slope){
    paint=mix(paint,vec3(.366,.58,.805)*(.443+.421*lit),.126*day);
  }else if(tree){
    paint+=vec3(.135,.144,.019)*smoothstep(.641,.691,leafGroup)*lit*day;
    paint*=1.-.058*smoothstep(.3,.52,-nd);
  }else if(cityModel&&(k==10||k==41)){
    float tuft=smoothstep(.42,.46,wind(p.xz*1.28));
    paint*=.955+.079*tuft;
  }
  // Only selected surfaces carry illustrated highlights.
  if(metal||lacquered(k)||panes(k)||k==51){
    float sy=reflect(-eye,n).y;
    float rim=1.-clamp(dot(n,eye),0.,1.);
    float r=dot(reflect(-eye,n),sunDir);
    if(panes(k)){
      float diagonal=dot(p.xz,vec2(n.z,-n.x))*.221+p.y*.316+sy*.42;
      float strip=inkRepeat(diagonal,.063)+.63*inkRepeat(diagonal-.13,.024);
      float upper=smoothstep(.038,.065,sy);
      paint=paint*.48+mix(vec3(.119,.239,.398),vec3(.41,.719,.947),upper)*(.5+.5*field.r)*(.17+.69*day);
      paint+=strip*vec3(.29,.325,.34)*(.21+.79*day);
    }else{
      float streak=strokeHill(r-(metal?.85:.94),metal?.081:.043)+.44*strokeHill(sy-.39,.062);
      paint+=vec3(.318,.249,.103)*streak*(.17+.83*lit)*(.19+.81*day)*(metal?1.:.65);
      paint+=vec3(.089,.085,.132)*smoothstep(.79,.84,rim)*day*field.r;
    }
  }
  // Ink in daylight retreats into the shaded side, not a wire grid on
  // the entire walkable surface. Keep a broad, clean pool on sunlit roads.
  if(k==5||paved(k)){
    float plane=smoothstep(.28,.346,shadow);
    paint+=vec3(.027,.056,.089)*(.19+.81*plane);
    paint+=vec3(.025,.049,.131)*night*(.7+.3*plane);
  }
  paint*=1.-line*ink*(roof?.51:mix(.243,.145,lit));
  return paint*(1.-wet*.086);
}
// Azurite/malachite, contour washes and brushwork. Place the hatching
// perpendicular to contour lines; never drag a paper pattern with the eye.
vec3 scrollSurface(int k,vec3 base,vec3 p,vec3 n,vec3 eye,vec4 field,
                   float shadow,float cloud,float dist,bool tree,float wet){
  float nd=dot(n,sunDir),angle=clamp(dot(n,eye),0.,1.);
  bool hill=cityModel&&(k==11||k==24||k==18);
  bool foliageField=tree||cityModel&&(k==10||k==41);
  float face=smoothstep(-.15,.123,nd)*(.331+.669*smoothstep(.24,.702,shadow));
  float closePen=1.-smoothstep(24.,118.,dist/detailZoom);
  float wash=wind((vAnchor.xz+.39*vAnchor.y)*.884);
  float ground=clamp(.12+.247*n.y+.31*face+.18*wash+.187*shadow*cloud,.0,1.);
  float mass=.207+.375*smoothstep(.316,.418,ground)+.387*smoothstep(.625,.771,ground);
  vec3 silk=vec3(.965,.917,.765);
  vec3 pigment=base;
  float stroke=0.;
  float load=0.;
  if(hill){
    // Cut bands of rice-paper mist through the distant ridge. The two
    // frequencies follow the fall line, the broad one outliving the fine one.
    float size=k==18?.141:1.;
    float q=(abs(n.x)>abs(n.z)?p.z:p.x)*size;
    float rise=p.y*size;
    float ridge=wind(vec2(q*.83+.24*rise,rise*.63));
    float fold=wind(vec2(q*3.25+ridge*1.1,rise*1.16));
    float plane=clamp(.14+.45*mass+.29*ridge+.19*(fold-.42),0.,1.);
    float thread=q*4.7+rise*.692+ridge*1.04+.31*fold;
    float ink=inkRepeat(thread,.064)*.63+inkRepeat(thread*1.94-.273,.055)*.38;
    float shelf=inkRepeat(rise*1.38+.35*ridge,.046);
    stroke=(ink*mix(.18,1.,1.-mass)+.55*shelf)*(.45+.55*artSurface)*smoothstep(.092,.511,fold);
    vec2 slopeUV=vec2(q*.203+rise*.018+.039*ridge,rise*.119-.029*fold);
    load=brushAt(slopeUV);
    float tip=smoothstep(.032,.363,-load);
    stroke+=tip*(.44+.51*artSurface)*(.97-.422*mass);
    plane=clamp(plane+load*.33*artSurface,0.,1.);
    vec3 mineral=mix(vec3(.016,.132,.232),vec3(.073,.496,.497),smoothstep(.18,.688,plane));
    mineral=mix(mineral,vec3(.575,.754,.514),smoothstep(.705,.869,plane));
    pigment=mix(pigment,mineral,.808);
    float veil=smoothstep(.72,.936,1.-saturate1(abs(.037*p.y-.81+.087*ridge+.247*load)));
    pigment=mix(pigment,silk,veil*.437*smoothstep(36.,138.,dist));
  }else if(foliageField){
    float sap=wind((vAnchor.xz-vAnchor.y*.411)*2.7);
    float bunch=smoothstep(.35,.46,.374*sap+.31*wash+.32*mass);
    vec3 green=mix(vec3(.023,.176,.177),vec3(.359,.59,.253),bunch);
    pigment=mix(pigment,green,(.283+.39*(1.-mass))*(1.-powderShade(vPigment)));
    stroke=(.131+.57*(1.-bunch))*smoothstep(.195,.74,1.-sap)*artSurface;
    if(k==36)stroke+=.43*(1.-angle);
    load=brushAt(vec2(vAnchor.x+.49*vAnchor.z,vAnchor.y-.57*vAnchor.z)*.56);
    stroke+=smoothstep(.24,.471,-load)*artSurface*.539;
  }else{
    float joint=jointStroke(k,p,n,.014+.029*artSurface);
    stroke+=joint*mix(.23,.78,closePen);
    if(panes(k)){
      float band=smoothstep(.17,.232,reflect(-eye,n).y);
      pigment=mix(vec3(.082,.183,.217),silk,.154+.409*band);
      float silkLine=inkRepeat(p.y*1.56+dot(p.xz,vec2(-n.z,n.x))*.017,.029);
      pigment+=vec3(.155,.189,.164)*silkLine*artSurface;
      if(k==27)pigment*=.643;
    }
    if(lacquered(k)||k==21){
      float fiber=vUv.x*7.2+(.48*wash+.12*wind(vUv*vec2(4.,.47)));
      stroke+=.279*inkRepeat(fiber,.065)*smoothstep(.23,.56,wash)*closePen;
      load=brushAt(vUv*vec2(.433,.161));
      stroke+=smoothstep(.236,.431,-load)*.329*artSurface*closePen;
    }
    if(gilded(k)){
      pigment=mix(pigment,vec3(1.106,.77,.247),.62+.16*mass);
      pigment+=vec3(.113,.078,.044)*smoothstep(.44,.54,wash);
    }
    if(glazedTile(k)){
      float lip=inkRepeat(vUv.y,.031);
      load=brushAt(vUv*vec2(.061,.034));
      pigment+=vec3(.279,.173,.067)*lip*mass*artSurface*closePen;
      pigment*=.76+.38*mass;
    }
    if(cityModel&&(paved(k)||plastered(k)||k==5||k==48||k==4)){
      vec2 paper=dominantFace(vAnchor,n);
      load=brushAt(paper*vec2(.144,.229)+.037*wash);
      pigment=mix(pigment,silk,(k==5?.354:.294)*(1.-powderShade(pigment)));
      stroke+=smoothstep(.272,.4,-load)*.16*artSurface;
    }
  }
  float edge=smoothstep(.43,.87,1.-angle)*(.34+.661*closePen);
  if(!tree)stroke+=edge*(hill?.633:.35);
  float key=.679+.371*mass;
  if(hill||foliageField)key=.705+.368*mass;
  float fine=1.-smoothstep(104.,356.,dist);
  float dye=clamp(stroke*artInk*fine,.0,.805);
  vec3 color=mix(pigment*key,vec3(.029,.086,.107)*(.58+.73*inkValue(pigment)),dye);
  color*=1.+(.243+.15*closePen)*load*artSurface;
  vec3 glaze=mix(vec3(.702,.823,.944),vec3(1.047,1.031,.898),mass);
  glaze=mix(glaze,vec3(.352,.479,.67),night);
  if(glazedTile(k)||k==5||paved(k))color+=vec3(.016,.078,.112)*night*(.51+.49*mass);
  color*=glaze*(.76+.24*field.r)*(.62+.38*field.g)*(1.-.09*wet);
  return color;
}
// The wash follows plaster, wood, grass and the swept faces of the roof.
// The edge of the dry pigment is evaluated inside the lit object.
vec3 aquarelle(int k,vec3 base,vec3 p,vec3 n,vec3 eye,vec4 field,
               float shadow,float cloud,float dist,bool tree,float wet){
  vec2 coords=dominantFace(vAnchor,n);
  bool timber=lacquered(k)||k==21;
  bool roof=glazedTile(k);
  bool slope=cityModel&&(k==11||k==24||k==18);
  float vis=1.-smoothstep(38.,213.,dist/detailZoom);
  if(timber)coords=vUv*vec2(2.26,.69);
  if(roof)coords=vUv*vec2(.37,.248);
  if(slope)coords=p.xz*.53+p.y*vec2(-.22,.37);
  if(tree)coords=vAnchor.xz+vAnchor.y*.41;
  float scale=k==18?.075:tree?2.8:1.36;
  vec2 q=coords*scale;
  float pool=wind(q);
  float stain=wind(q*vec2(2.47,3.16)+pool*.52+vec2(31.1,4.7));
  vec2 sheet=mat2(.914,.406,-.406,.914)*q*vec2(.173,.106)+vec2(.039*pool,.026*stain);
  float body=brushAt(sheet);
  float dab=brushAt(mat2(-.23,.68,-.67,-.21)*sheet.yx*2.37+.014*pool);
  float grain=0.;
#ifndef COMPACT_BUILD
  if(mirrorPass<.5&&dist<46.){
    grain=(wind(q*vec2(8.13,28.5)+stain)-.5)*(1.-smoothstep(16.,46.,dist));
  }
#endif
  float f=(pool-.48)*.31+.16*(stain-.48)+body*.627+.359*dab;
  float d=dot(n,sunDir);
  float beam=smoothstep(-.37,.704,d+f*.308);
  float hull=.41*field.r+.59*field.g;
  float press=beam*mix(.12,1.,shadow)*(.41+.59*cloud);
  float wetEdge=press+f*.158*(1.+.65*rain);
  float sunlit=smoothstep(.167,.88,wetEdge);
  float wash=strokeHill(wetEdge-.373,.065+.021*rain);
  float pigment=strokeHill(f-.057,.046)*.57+strokeHill(f+.196,.031)*.47;
  float bleed=(.33+artSurface)*(.53+.81*vis);
  float textureMass=(f*.302+.128*grain-.106*pigment)*bleed;
  vec3 paper=vec3(1.024,.99,.872);
  vec3 water=mix(vec3(.641,.756,.867),vec3(1.101,1.081,.972),.1+.9*sunlit);
  if(tree)water*=.84+.245*smoothstep(.14,.26,press+f*.485);
  if(slope)water*=.81+.358*smoothstep(-.1,.47,f+press);
  if(panes(k)){
    base=mix(.598*base,vec3(.467,.687,.796),smoothstep(-.169,.499,reflect(-eye,n).y+f*.14)*.737);
    base+=vec3(.157,.139,.082)*strokeHill(reflect(-eye,n).y+.021+.12*f,.112);
  }
  float loss=1.-smoothstep(.0,.92,inkValue(base));
  float reserve=smoothstep(.44,.97,sunlit+f*.241)*(.097+.165*inkValue(base));
  float dry=smoothstep(.24,.455,body+grain*.32)*.57*vis*artSurface;
  if(timber||roof)reserve*=.62;
  vec3 paint=mix(base*water,paper,clamp(.032+loss*.064+reserve+dry,0.,.79));
  paint=mix(paint,vec3(.222,.36,.49)*(.32+inkValue(base)),smoothstep(.23,.45,-body)*bleed*.156);
  paint*=1.+textureMass;
  float edge=wash*.114+smoothstep(.68,.951,1.-clamp(dot(n,eye),0.,1.))*.071;
  if(roof||paved(k)||k==48)edge+=jointStroke(k,p,n,.042)*(.026+.191*artSurface)*(.611+.39*pool);
  paint*=1.-edge*(.51+.56*vis)*vec3(1.,.923,.739);
  paint*=.665+.335*hull;
  paint*=mix(mix(vec3(1.),vec3(1.019,.851,.78),dusk),vec3(.426,.496,.659),night);
  return paint*(1.-wet*.076);
}
// A broad face and a grazing face receive different amounts of key
// light even when both belong to the lit cel. The smooth centre of each
// shadow is taken from the same cascades as the foreground character.
float warmPatch(float facing,float shadow,float cloud,float width){
  float facingBand=.334*smoothstep(-.049-width,.211+width,facing)
                  +.259*smoothstep(.333-width,.613+width,facing)
                  +.407*max(.0,facing);
  return saturate1(facingBand)*smoothstep(.272-width,.749+width,shadow)*(.182+.818*cloud);
}
// The broad flags on the bridge are separate bevelled quads. The UV
// second moment relates to the first over the *whole* quad, unlike a
// curved brass inlay or a chip of tessera in the central medallion.
float slabSeam(vec2 width){
  vec2 delta=vSpanMoment-vUv;
  float valid=1.-smoothstep(.001,.008,abs(delta.x)+abs(delta.y)+length(fwidth(delta)));
  return valid*max(inkRepeat(vUv.x,width.x),inkRepeat(vUv.y,width.y));
}
vec3 teaLight(int k,vec3 c,vec3 p,vec3 geom,vec3 n,vec3 eye,vec4 field,
              float shadow,float cloud,float dist,float wet,float rough,float cavity,float edge,float groove){
  bool stone=paved(k)||k==4||k==48;
  bool timber=lacquered(k);
  bool panel=gilded(k)||k==45||k==25;
  bool roof=glazedTile(k);
  float day=1.-night;
  float lamp=(.928*night+.548*dusk)*(1.-blackout);
  float facing=dot(geom,sunDir);
  vec3 bevel=n-geom;
  float relief=clamp(dot(bevel,sunDir),-.388,.388);
  float width=.13*artShade+min(.076,.31*fwidth(facing));
  float beam=warmPatch(facing+.148*relief,shadow,cloud,width);
  float up=geom.y*.5+.5;
  float side=1.-abs(geom.y);
  float lowWall=side*(1.-smoothstep(.045,.884,p.y));
  float rim=1.-saturate1(dot(eye,n));
  float fine=artSurface*(1.-smoothstep(11.,53.,dist/detailZoom));
  float pressure=artInk*(1.-smoothstep(46.,124.,dist));
  vec3 ivory=vec3(1.,.879,.716);
  // The upper hemisphere cools shaded stone while the lower one picks
  // up reflected peach light from the pavement. The wall-facing side of
  // a column falls into open shade before the sun exits behind the eave.
  float skylight=field.r*(.524+.476*up);
  vec3 sky=mix(ambientTint,mix(vec3(.531,.438,.473),vec3(.214,.267,.424),night),.628);
  vec3 spill=mix(vec3(.086,.107,.095),vec3(.184,.081,.046),saturate1(.5+field.b));
  vec3 indirect=sky*(.534+.26*up+.152*field.r+.107*facing);
  indirect+=spill*(1.-.733*up)*(.352+.648*field.r)*day;
  vec3 key=mix(highTint,vec3(1.055,.941,.879),.314*dusk)*vec3(1.035,1.091,1.138);
  key+=ivory*.056*day;
  if(stone||k==44)key*=mix(vec3(1.),vec3(.939,.957,1.013),day);
  float contact=1.-(.438+.476*artAO)*(1.-field.g);
  contact*=1.-lowWall*(.114+.136*artAO);
  contact*=mix(1.,clamp(cavity,.213,1.),.43+.553*artAO);
  vec3 tone=mix(indirect,key,beam)*contact;
  vec3 result=vec3(0.);
  if(k==14)result=c*(.88+.173*beam+.086*lamp);
  else if(k==17||k==12||k==28)result=c*(k==17?1.083:.91+.349*lamp)+ivory*lamp*.102;
  else if(k==18&&vUv.x< -9.)result=c+ivory*lamp;
  else if(panes(k)){
    vec3 dir=reflect(-eye,n);
    float height=dir.y+.198*dot(dir.xz,vec2(.834,.553));
    float slope=strokeHill(height-.302,.038)+.63*strokeHill(height-.216,.006);
    float pane=smoothstep(-.068,.22,height);
    vec3 reflected=mix(vec3(.202,.192,.257),skyGradient(.37)*vec3(.99,.898,.919),pane);
    vec3 glass=mix(c*tone,reflected*(.536+.436*field.r),(.209+.468*rim+.145*pane)*(.73+.27*artMirror));
    glass+=highTint*(.148*slope+.11*rim)*field.r;
    if(k!=27&&lamp>.001){
      float room=hash21(floor(vec2(p.x+p.z,p.y)/vec2(3.29,3.51)));
      glass=mix(glass,vec3(1.098,.792,.438),lamp*smoothstep(.054,.464,room)*(k==34?.923:.617));
    }
    result=glass*(1.-pressure*edge*.376);
  }else{
    vec3 sheen=vec3(0.);
    float seam=0.;
    float plane=dot(bevel,vec3(-.29,.794,.372));
    if(timber){
      // Follow the measured wood grain and carved joints. Give the upper
      // and lower bevels different profiles relative to the sun and sky.
      float raised=saturate1(.83*relief+.564*plane);
      float recess=saturate1(-.673*relief-.517*plane);
      c*=vec3(.877,.876,.915);
      c*=1.-(.296+.237*pressure)*groove-.137*edge-.317*recess;
      if(geom.y>.855&&k==2){
        float board=vUv.x*3.78;
        c*=1.-inkRepeat(board,.024)*(.186+.221*fine);
        sheen+=ivory*inkRepeat(board-.05,.017)*.066*fine;
      }
      float satin=smoothstep(.185,.401,reflect(-eye,n).y);
      sheen+=ivory*(.258*raised+.067*edge+.053*rim*rim+.034*satin)*(k==46?1.:.75);
    }else if(stone){
      // The normal map and albedo on a broad flag come from two scans.
      // Keep their large veins, but reduce the pin-sharp pits at distance.
      float value=inkValue(c);
      if(k==49){
        c=mix(c,vPigment*.835,.285);
        seam=slabSeam(vec2(.0055,.0077));
      }else seam=jointStroke(k,p,geom,.014+.007*artSurface);
      c*=1.-.113*smoothstep(.473,.947,value);
      c*=1.-seam*(.231+.283*artSurface)*(.67+.33*pressure);
      c*=1.-wet*.091;
      sheen+=ivory*.094*smoothstep(.074,.341,relief)*fine;
      sheen+=vec3(.043,.051,.073)*rim*rim*skylight;
    }else if(cityModel&&k==5){
      c=mix(c,inkValue(c)*vec3(1.014,.995,1.),.413)*(1.-wet*.159);
      sheen+=vec3(.041,.052,.079)*rim*rim*skylight;
    }else if(plastered(k)){
      c*=1.-(.064+.055*artAO)*(1.-smoothstep(.097,.457,vUv.y))*side;
      sheen+=ivory*.038*edge;
    }else if(roof){
      float rib=k==50?strokeHill(vUv.x-.5,.21):inkRepeat(vUv.x-.26,.12);
      float line=jointStroke(k,p,geom,.017);
      c=mix(c,inkValue(c)*vec3(.761,.835,1.077),.269);
      c*=1.-line*(.166+.283*pressure);
      sheen+=vec3(.148,.163,.207)*(.463*rib*artSurface+.294*rim*rim)*field.r;
    }else if(panel){
      vec3 reflection=reflect(-eye,n);
      float level=reflection.y+.079*reflection.x-.083*reflection.z;
      float gleam=strokeHill(level-.279,.116+.055*rough);
      float pin=strokeHill(level-.153,.023);
      vec3 tint=gilded(k)?vec3(1.151,.831,.382):vec3(.936,.861,.996);
      c*=.779+.212*smoothstep(-.088,.177,level);
      sheen+=tint*(.141*rim+.171*gleam+.138*pin+.109*edge)*(.35+.65*field.r);
    }else if(cityModel&&(k==18||k==11||k==24)){
      float ridge=smoothstep(.234,.498,facing+.14*relief);
      vec3 slope=mix(vec3(.514,.462,.479),vec3(.823,.691,.577),ridge);
      c=mix(c,inkValue(c)*slope*1.42,.311);
      sheen+=vec3(.129,.101,.091)*ridge*skylight;
    }else if(k==15||k==13||k==32){
      float transmit=smoothstep(.12,.49,-facing)*smoothstep(.31,.954,-dot(eye,sunDir));
      sheen+=vec3(.191,.106,.073)*transmit*(.73+.27*rim);
    }
    if(timber||panel||roof||stone){
      float alignment=dot(reflect(-eye,n),sunDir);
      float pin=smoothstep(.874+.068*rough,.984,alignment);
      sheen+=ivory*pin*(.122+.174*wet+(panel?.352:0.))*beam;
    }
    float tilt=(.071+.321*beam)*relief+.117*plane;
    if(timber)tilt*=1.+.543*fine;
    if(stone)tilt*=k==49?.619:.928;
    float shine=(.039+.204*beam)*smoothstep(.729,.974,rim)*(.174+.826*field.r);
    if(timber)sheen*=1.-.852*groove;
    vec3 polished=sheen*(.319+.681*day)*(.423+.577*beam)+ivory*shine*day;
    result=max(vec3(0.),c*tone*(1.+tilt)+polished*contact*(1.-.72*seam));
  }
  return result;
}
// White paper, with the pale and middle washes separated by a narrow
// bridge of continuous colour. Reserve the deepest values for lines and
// frames. No page noise or grain is sampled on any constructed surface.
float inkLoad(float value,float feather){
  vec4 levels=smoothstep(vec4(.182,.377,.606,.812)-feather,
                         vec4(.182,.377,.606,.812)+feather,vec4(value));
  return .033+dot(levels,vec4(.184,.249,.244,.258));
}
vec3 brushPaper(float light){
  return mix(vec3(.994,.974,.921),vec3(.483,.532,.606),night)*(1.+light*.029);
}
vec3 accentRed(float strength){
  return mix(vec3(.352,.053,.043),vec3(.91,.199,.119),saturate1(strength));
}
vec3 monochromeSurface(int k,vec3 c,vec3 p,vec3 n,vec3 eye,vec4 field,
                        float shadow,float cloud,float dist,float wet,float edge,float groove){
  float value=saturate1(inkValue(c));
  float seal=powderShade(c)*smoothstep(.057,.27,c.r-c.b);
  float facing=dot(n,sunDir);
  float sunCover=smoothstep(.132,.844,shadow);
  float sun=saturate1(.447+.553*facing)*(.24+.76*sunCover)*(.483+.517*cloud);
  float shade=1.-sun;
  float pen=artInk*(1.-smoothstep(38.,146.,dist/detailZoom));
  float lamp=(.941*night+.455*dusk)*(1.-blackout);
  vec3 ink=mix(vec3(.059,.065,.078),vec3(.021,.033,.051),night);
  vec3 result=vec3(0.);
  if(k==14||k==30){
    // The type, ornamental border and backing colours share one atlas.
    // Re-inking them by value masks the contrast of the original lettering.
    result=c*(.919+.118*sun+.067*lamp);
  }else if(k==12||k==17||k==28){
    vec3 core=mix(vec3(.964,.876,.718),vec3(1.14,.872,.571),lamp);
    if(cellSpace<.5||k==17)result=c*(1.+lamp*.117);
    else result=mix(core,accentRed(.949),seal)*(.768+.235*value+.239*lamp);
  }else{
    float wash=.582-.47*value+.168*shade;
    float line=.213*edge+.19*groove;
    float vermilion=.135*seal;
    float metal=0.;
    float profile=1.-saturate1(dot(n,eye));
    if(cityModel&&(k==11||k==18||k==24)){
      // A short line runs along a turn of the rock face, and vanishes
      // where the slope flattens or the ridge recedes into the mist.
      float slope=smoothstep(.064,.765,n.y);
      float ridge=dot(n.xz,vec2(.451,-.627))+.44*n.y;
      float crest=strokeHill(ridge-.386,.047)*smoothstep(.014,.218,fwidth(ridge));
      float mistEdge=k==18?smoothstep(3.,73.,p.y):1.;
      // Mass the dark face of each crag before atmospheric extinction.
      // Top planes stay pale, leaving the falling water in reserve.
      float flank=1.-smoothstep(-.43,.34,ridge);
      wash=(.321+.229*shade-.185*slope+.139*flank)*(.812+.188*mistEdge);
      line=.22*crest*artSurface+.148*smoothstep(.58,.928,profile);
      vermilion=0.;
    }else if(glazedTile(k)){
      // Two weights follow the projected tile crowns and actual courses.
      float crown=k==50?strokeHill(vUv.x-.5,.142):inkRepeat(vUv.x-.316,.079);
      wash=.571-.123*value+.171*shade-.095*sun*crown*artSurface;
      line=.276*jointStroke(k,p,n,.011+.013*artSurface);
      vermilion=0.;
    }else if(lacquered(k)||k==21){
      wash=.566-.343*value+.167*shade;
      line+=.058*profile+.068*edge;
      vermilion=seal*(k==46?.791:k==2?.39:.013);
    }else if(paved(k)||k==4||k==5||k==48){
      // Keep wide areas light and let the masonry courses carry the
      // perspective. No repeated hatch across individual paving slabs.
      wash=(k==5?.23:k==39?.269:.124)-.111*value+.146*shade+.046*wet;
      line=.235*jointStroke(k,p,n,.009+.009*artSurface);
      if(k==49)line=.208*slabSeam(vec2(.0037,.0051));
      vermilion=0.;
    }else if(k==44){
      wash=.197-.143*value+.16*shade+.046*profile;
      vermilion=.161*seal;
    }else if(plastered(k)){
      wash=.053-.071*value+.15*shade+(k==33?.139:.029);
      line=.213*edge;
      vermilion=seal*.285;
    }else if(panes(k)){
      float reflected=reflect(-eye,n).y+.128*n.x;
      wash=(k==27?.673:.537)-.282*smoothstep(-.071,.251,reflected);
      wash-=.141*strokeHill(reflected-.229,.053);
      if(k!=27)wash-=lamp*(k==34?.314:.176);
      line+=.118*edge;
      vermilion=0.;
    }else if(gilded(k)||k==25||k==45){
      float ray=reflect(-eye,n).y;
      wash=.536-.312*smoothstep(-.021,.268,ray)+.082*shade-.118*strokeHill(ray-.224,.033);
      metal=gilded(k)?1.:0.;
    }else if(k==15){
      vermilion=smoothstep(.041,.226,c.r-c.g);
      wash=.543-.427*value+.135*shade;
    }else if(k==13||k==32){
      vermilion=.921*seal;
      wash=.596-.51*value+.118*shade;
    }
    float contact=(1.-field.g)*(.095+.321*artAO)+.051*(1.-field.r);
    wash=saturate1(wash+contact);
    float load=mix(wash,inkLoad(wash,.093+.037*artShade),.194);
    float density=saturate1(load+pen*line);
    vec3 color=mix(brushPaper(0.),ink,density);
    color+=vec3(.135,.069,.01)*metal*(1.-density)*(1.-.613*night);
    vec3 accent=accentRed(.269+.601*sun)*(1.-.39*night);
    result=mix(color,accent,vermilion*(1.-.538*pen*line));
    if(k==18&&vUv.x< -9.)result=mix(color,vec3(1.03,.837,.573),lamp);
  }
  return result;
}
// The lantern's ribs are drawn into the silk. The stream only leaves the
// page visible between descending strokes, so the marks follow the flow.
vec3 drawnLight(int k,vec3 c,vec3 n,vec3 eye,float shadow,bool ink){
  vec3 result=vec3(0.);
  if(k==51){
    float lamp=(.973*night+.52*dusk)*(1.-blackout);
    float dome=sin(clamp(vUv.y,0.,1.)*3.1415926);
    float core=dome*(.514+.486*saturate1(dot(eye,n)));
    float emission=core*(.237+.763*lamp);
    float rib=inkRepeat(vUv.x*24.,.044)*artSurface;
    float hoop=inkRepeat(vUv.y-.131,.015)+inkRepeat(vUv.y+.131,.015);
    vec3 silk=vec3(0.);
    if(ink){
      silk=accentRed(.079+.717*core);
      silk=mix(silk,brushPaper(0.),saturate1(.76*emission*emission));
      hoop*=.819;
    }else{
      silk=c*(.663+.337*core)*(.768+.232*shadow);
      silk+=vec3(1.014,.468,.207)*emission*.83;
    }
    silk*=1.-rib*(ink?.57:.34);
    result=mix(silk,vec3(1.092,.777,.393)*(.574+.426*core),hoop*.93);
  }else{
    vec2 stream=vec2(10.57*vUv.x,vUv.y*.48+clockSec*2.58);
    float fall=wind(stream);
    if(ink){
      float streak=smoothstep(.644,.799,fall);
      result=mix(brushPaper(0.),vec3(.116,.132,.146),(.081+.383*artInk)*streak);
    }else{
      float line=smoothstep(.428,.692,fall);
      vec3 mist=mix(vec3(.417,.601,.789),vec3(1.028,.997,.933),line);
      result=mist*(.41+.23*shadow+.36*highTint)*(.63+.37*c);
    }
  }
  return result;
}

// Emissive lanterns and the waterfall are forms in the scene too. Use
// their own surface coordinates for the bamboo ribs and ribbons of foam.
vec3 illustrate(int k,vec3 c,vec3 p,vec3 n,vec3 eye,vec4 field,float shadow,
                float cloud,float dist,bool tree,float wet){
  bool cel=artStyle==1.,scroll=artStyle==3.;
  vec3 outColor=vec3(0.);
  if(cel)outColor=celSurface(k,c,p,n,eye,field,shadow,cloud,dist,tree,wet);
  else if(scroll)outColor=scrollSurface(k,c,p,n,eye,field,shadow,cloud,dist,tree,wet);
  else outColor=aquarelle(k,c,p,n,eye,field,shadow,cloud,dist,tree,wet);
  float lamp=(.92*night+.57*dusk)*(1.-blackout);
  if(panes(k)&&k!=27&&lamp>.001){
    float rooms=hash21(floor(vec2(p.x+p.z,p.y)/vec2(3.29,3.51)));
    float opening=k==34?.88:.41;
    outColor=mix(outColor,vec3(1.08,.798,.413),lamp*opening*smoothstep(.083,.52,rooms+dusk*.13));
  }
  if(cityModel&&k==51){
    float dome=sin(clamp(vUv.y,0.,1.)*3.1415926);
    float rib=inkRepeat(vUv.x*24.,scroll?.047:.028)*artSurface;
    float cap=inkRepeat(vUv.y-.12,.016)+inkRepeat(vUv.y+.12,.016);
    float spot=dot(n,eye)*.51+.49;
    float fire=cel?smoothstep(.53,.569,dome*spot):dome*(scroll?.73:spot);
    vec3 fireColor=cel?vec3(1.139,.597,.139):scroll?vec3(.943,.258,.029):vec3(1.06,.517,.145);
    if(scroll){
      float gold=inkRepeat(vUv.y-.5,.009)*(.338+.56*night);
      outColor=mix(outColor,vec3(.627,.057,.026)*(.73+.47*fire),.46);
      outColor+=vec3(.467,.326,.135)*gold;
    }else if(!cel)fire*=1.+.439*brushAt(vUv*3.);
    outColor+=fireColor*(.127+lamp*.68)*fire;
    outColor*=1.-rib*(scroll?.54:.26);
    outColor=mix(outColor,vec3(.984,.668,.257)*(.62+.39*dome),cap*.83);
  }
  if(cityModel&&(k==19||k==20)){
    float falls=wind(vec2(9.58*vUv.x+1.17,vUv.y*.48+clockSec*2.58));
    float white=cel?smoothstep(.48,.525,falls):scroll?smoothstep(.318,.39,falls):smoothstep(.237,.79,falls);
    vec3 foam=scroll?vec3(1.021,.971,.798):vec3(.974,1.017,1.039);
    outColor=mix(outColor,foam*(.5+.5*highTint),.27+.73*white);
  }
  if(k==18&&vUv.x< -9.)outColor+=vec3(1.2,.85,.36)*lamp;
  return max(vec3(0.),outColor);
}

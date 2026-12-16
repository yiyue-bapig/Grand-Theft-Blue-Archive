// Body-local metres keep the rolled paint edges and exposed primer in the
// same place as the deformed bodywork when a door swings open.
varying vec3 carPoint;
uniform vec4 carShape,carHealth,coachState;
uniform vec4 lensProfile;
uniform int scarCount,coachTier;
uniform vec4 scuff[MAX_CAR_SCARS];

float panelNoise(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float paintCloud(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(panelNoise(i),panelNoise(i+vec2(1.,0.)),f.x),
             mix(panelNoise(i+vec2(0.,1.)),panelNoise(i+1.),f.x),f.y);
}
// A metre-space footprint keeps brush marks and flakes attached to each
// individual door. Suppress sub-pixel detail before the geometry changes LOD.
float lacquerDetail(float footprint,float pitch){
  return 1.-smoothstep(.15,.59,footprint*pitch);
}
vec3 panelFinish(vec3 rgb,vec3 p,float range,float aa){
  float nearPanel=1.-smoothstep(5.,18.+6.*artQuality,range/max(.5,detailZoom));
  float exposure=artMix*artSurface*nearPanel;
  // Drawn ink relies entirely on geometry, including the close-up.
  if(exposure<.003||artStyle==1.||artStyle==2.||artStyle==7.)return rgb;
  vec3 view=(cameraPosition-vWorld)/max(.001,range);
  vec3 n=normalize(vN);
  float facing=abs(dot(view,n)),rim=1.-clamp(facing,.0,1.);
  vec3 ray=reflect(-view,n);
  float level=clamp(dot(rgb,vec3(.273,.621,.106)),0.,1.);
  float light=(.26+.74*smoothstep(.063,.524,level))*(1.-.66*night);
  vec2 st=vec2(dot(p,vec3(.817,-.201,.589)),dot(p,vec3(-.336,.821,.527)));
  float tone=0.;
  vec3 lightReturn=vec3(0.);
  if(artStyle==6.){
    // The ridge follows the pressed panel across the shut line. Its
    // grazing return strengthens when the rolling door catches the sun.
    float z=p.z/carShape.y,x=abs(p.x)/carShape.x;
    float side=smoothstep(.79,.949,x)*(1.-smoothstep(.75,1.,abs(z)));
    float ridge=p.y-lensProfile.w-(carShape.x<.85?.634:.647)+.046*z*z;
    float lightEdge=coachStrip(ridge,.014,.003,aa+.014);
    float darkEdge=coachStrip(ridge,-.022,.006,aa+.018);
    float crease=side*lacquerDetail(aa,9.);
    float sunny=smoothstep(-.136,.79,dot(ray,sunDir));
    tone=-crease*darkEdge*.338*artInk;
    lightReturn=vec3(1.,.904,.783)*crease*lightEdge*(.208+.201*sunny);
  }else if(artStyle==0.){
    // Match the two pressed shoulder heights of the compact and saloon.
    // Fade the return before the curved bonnet starts dropping away.
    float flank=smoothstep(.78,.955,abs(p.x)/carShape.x)
      *(1.-smoothstep(.63,.84,abs(p.z)/carShape.y));
    float crest=(carShape.x<.85?.634:.647)+lensProfile.w;
    float cut=coachStrip(p.y,crest-.014,.003,aa+.014);
    float roll=coachStrip(p.y,crest+.011,.006,aa+.009);
    float stroke=flank*lacquerDetail(aa,24.);
    tone=-.161*cut*stroke;
    lightReturn=vec3(.167,.197,.251)*roll*stroke*(.34+.66*smoothstep(-.21,.44,ray.y));
  }else if(artStyle==3.){
    // Break the strokes across the rolled face and follow the length of
    // the vehicle. A long stroke must continue across a closed door seam.
    float base=lacquerDetail(aa,13.);
    if(base<.001)return rgb;
    vec2 stroke=vec2(p.z+.72*p.x,p.y+.037*p.x-.016*p.z);
    float ink=paintCloud(stroke*vec2(1.97,8.8));
    float row=abs(fract(stroke.y*14.+.71*ink)-.5);
    float nib=1.-smoothstep(.017,.047+aa*11.,row);
    float broken=nib*smoothstep(.32,.74,ink)*base*(.39+.61*rim);
    tone=-.493*broken*artInk;
  }else if(artStyle==4.){
    // Wash, pigment rim and reserve belong to the same puddle. Pooling
    // on the rolled side is stronger than on the top of the bonnet.
    float pool=paintCloud(st*vec2(3.81,6.1));
    float dry=lacquerDetail(aa,26.);
    float fringe=paintCloud(st*vec2(9.4,24.3)+pool*.92);
    float field=pool+.11*(fringe-.5)*dry;
    float edge=coachStrip(field,.528,.012,.059+aa*4.)*lacquerDetail(aa,9.1);
    float paint=smoothstep(.163,.718,field);
    float reserve=smoothstep(.679,.847,field)*(.25+.75*smoothstep(.04,.65,ray.y));
    tone=.172*(paint-.5)-.222*edge-.073*rim+.135*(fringe-.5)*dry;
    lightReturn=vec3(.435,.377,.319)*reserve+vec3(.084,.066,.047)*(1.-paint);
  }else{
    // The live probe and clear coat are already resolved in vehicleStyle.
    // Here only orange peel and body-locked metallic flakes remain.
    float fine=lacquerDetail(aa,76.);
    if(fine<.001)return rgb;
    float peel=paintCloud(st*76.)-.5;
    float band=coachStrip(ray.y+.061*peel,.173,.004,.186)*(.21+.79*rim);
    tone=peel*fine*.061*(1.-.69*wetness);
    float fleck=0.;
#ifdef LITE_BUILD
    float seed=panelNoise(floor(st*137.));
    fleck=lacquerDetail(aa,137.)*(smoothstep(.61,.97,seed)-.211);
#else
    float crisp=lacquerDetail(aa,198.);
    if(crisp>.001&&artQuality>.2){
      vec2 cell=st*198.;
      float seed=panelNoise(floor(cell));
      vec2 q=fract(cell)-.5;
      float shape=1.-smoothstep(.023,.197,dot(q,q));
      fleck=crisp*shape*(smoothstep(.63,.962,seed)-.201);
    }
#endif
    float coat=(.119*band*peel*fine+.143*fleck*(.31+band))*(.44+.56*artMirror);
    lightReturn=mix(vec3(.611,.777,.949),vec3(.982,.855,.688),dusk)*coat;
  }
  vec3 response=rgb*tone+lightReturn*light*max(vec3(.071),1.-rgb*.81);
  return max(vec3(0.),rgb+exposure*response);
}
vec3 chipped(vec3 c,vec3 p,vec4 mark,float fade,float aa,float light){
  float face=floor(abs(mark.w)),s=sign(mark.w);
  bool end=face>1.5;
  float side=(end?p.z:p.x)*s-(end?carShape.y:carShape.x);
  if(side<-.244)return c;
  float drag=(fract(abs(mark.w))-.5)*2.2222;
  vec2 q=vec2((end?p.x:p.z)-mark.x,p.y-mark.y);
  float f=mark.z;
  float span=.111+.319*f+abs(drag)*.402;
  float seed=mark.x*156.+mark.w*23.;
  q.y+=q.x*(drag*.076-.046)+.0042*sin(seed+q.x*18.);
  vec2 d=q/vec2(span,.047+.187*f);
  float r=dot(d,d);
  if(r>1.53)return c;
  float fine=1.-smoothstep(.003,.026,aa);
  float warp=paintCloud(q*vec2(14.,28.)+seed);
  float grit=panelNoise(floor(q*vec2(94.,185.)));
  float torn=r+.278*warp+.114*grit*fine;
  float dent=(1.-smoothstep(.159,1.35,r))*(.181+.258*f);
  float row=q.y*37.+sin(seed+q.x*21.)*.124+seed;
  float jitter=panelNoise(vec2(floor(row),seed));
  float edge=abs(fract(row)-.5);
  float cut=(.067+.259*jitter)*(1.-smoothstep(.276,1.27,torn));
  float width=clamp(aa*22.,.021,.39);
  float gouge=(1.-smoothstep(cut,cut+width,edge))*smoothstep(.004,.041,cut);
  float stroke=(1.-smoothstep(cut*.39,cut*.39+width,edge))*(.366+.58*grit);
  // Longer scuffs cut through clear coat. A deeper hit also tears away a
  // patch of paint between scratches, exposing a darker primer underneath.
  float peeled=1.-smoothstep(.264,.44,torn+.224*warp);
  float ground=peeled*smoothstep(.256,.761,f);
  float primer=(1.-smoothstep(.41,.635,torn+.181*warp))*smoothstep(.181,.73,f);
  vec3 under=vec3(.142,.116,.118)*light;
  vec3 steel=mix(vec3(.326,.352,.373),vec3(.817,.834,.829),.71*warp+.27*grit*fine)*light;
  vec3 base=mix(c*(1.-dent),under,primer*.864);
  vec3 alloy=mix(vec3(.107,.107,.126)*light,steel*1.33,stroke);
  base=mix(base,steel,ground*(.61+.27*fine));
  base=mix(base,alloy,gouge*(.61+.38*f)*fine);
  float ridge=1.-smoothstep(.011,.078+aa,abs(torn-.569));
  base+=vec3(.262,.239,.203)*ridge*f*light*(.43+.57*fine);
  return mix(c,base,fade*smoothstep(-.244,-.107,side)*smoothstep(.042,.245,f));
}
vec3 brokenLens(vec3 c,vec3 p,float fade,float aa,float light){
  bool front=p.z>0.,mini=carShape.x<.85;
  vec2 bulb=vec2(mini?(front?.477:.493):lensProfile.x,mini?.605:(front?lensProfile.y:lensProfile.z));
  vec2 a=vec2(abs(p.x),p.y)-bulb;
  bool lens=mini?length(a)<(front?.143:.101):abs(a.x)<.182&&abs(a.y)<.078;
  if(!lens)return c;
  vec2 pair=front?carHealth.xy:carHealth.zw;
  float loss=1.-(p.x>0.?pair.x:pair.y);
  if(loss<.001)return c;
  vec2 u=a-vec2(.022,.011);
  float rad=length(u);
  float theta=atan(u.y,u.x+.00001);
  float spoke=abs(sin(theta*4.+sin(rad*121.)*.421))*rad*.25;
  float hoop=abs(rad-.046-.005*cos(theta*7.));
  float fracture=1.-smoothstep(.0009,.0024+aa,min(spoke,hoop));
  float fleck=paintCloud(a*58.);
  float chip=1.-smoothstep(.04,.069,rad+fleck*.029);
  vec3 cavity=vec3(.053,.047,.063)*light;
  vec3 finish=mix(c*.523,cavity,chip*loss);
  finish+=vec3(.669,.793,.912)*fracture*light*(1.-chip*.77)*(1.-smoothstep(.003,.021,aa));
  return mix(c,finish,loss*fade);
}
// A hot front advances from the engine bay. When it cools, discoloured
// seams and islands of flaked primer stay fixed to the sheet metal.
vec3 oxidized(vec3 c,vec3 p,float range,float aa,float light){
  float burn=coachState.y,wreck=coachState.z;
  vec2 uv=vec2(p.z+.638*p.x,p.y-.41*p.x);
  float grit=paintCloud(uv*vec2(3.8,5.2));
  float nearDetail=(1.-smoothstep(16.,46.,range))*(1.-smoothstep(.014,.049,aa));
  float grain=.5;
  if(nearDetail>.001)grain=paintCloud(uv*vec2(26.,39.));
  float distanceFromHood=.362*(1.-p.z/carShape.y)+.103*abs(p.x)+.118*p.y;
  float progression=burn-distanceFromHood+.246*(grit-.5)+.067*(grain-.5);
  // Before ignition only the bonnet, deck edges and strained valances
  // lose their clear coat. Keep the doors, interior and roof identifiable.
  float ends=smoothstep(.39,.88,abs(p.z)/carShape.y)*smoothstep(.156,.639,p.y)
    *(1.-smoothstep(.85,.93,p.y));
  float distress=ends*smoothstep(.532,.818,coachState.x)*(.116+.286*grit);
  float fire=step(.001,burn);
  float soot=max(distress,max(wreck,fire*smoothstep(-.212,.086,progression)));
  float edge=fire*(1.-smoothstep(.007,.061,abs(progression+.119)));
  float patina=.047+.102*grit+.071*grain*nearDetail;
  float flakes=smoothstep(.62,.794,grain)*smoothstep(.441,.77,grit)*nearDetail;
  vec3 ash=mix(vec3(.63,.68,.777),vec3(1.07,.759,.573),grit)*patina;
  vec3 metal=ash*light+vec3(.128,.131,.143)*flakes*light;
  metal+=vec3(.121,.048,.016)*coachState.w*(.28+.72*grit)*(.44+.56*grain);
  metal+=vec3(.163,.097,.051)*edge*(1.-wreck);
  // Leave enough reflected light to read the folds under the soot. Apply
  // the same atmospheric extinction as the city to the charred surface.
  vec3 rust=aerial(metal,vWorld,range);
  return mix(c,rust,soot*(.781+.163*grit));
}
void main(){
  bodyFragment();
  bool finish=coachTier==0&&mirrorPass<.5&&viewMode<.5&&artMix*artSurface>.001&&artStyle!=1.&&artStyle!=2.&&artStyle!=7.;
  if(scarCount==0&&coachState.x<.001&&wetness<.01&&!finish)return;
  vec3 p=carPoint;
  float range=distance(vWorld,cameraPosition);
  float fade=1.-smoothstep(17.,46.,range);
  float aa=max(.0005,length(fwidth(p)));
  vec3 c=gl_FragColor.rgb;
  float sun=abs(dot(normalize(vN),sunDir));
  float light=(.665+.324*sun)*(1.-.579*night-.129*rain);
  bool end=abs(p.z)>carShape.y-.161;
  if(coachTier==0&&fade>.001){
    if(finish&&kind==40&&(abs(p.x)>carShape.x-.157||end||p.y>.71+lensProfile.w)){
      c=panelFinish(c,p,range,aa);
    }
    if(scarCount>0&&p.y<.911&&(end||abs(p.x)>carShape.x-.233||abs(p.z)>carShape.y-.245)){
      for(int i=0;i<MAX_CAR_SCARS;i++){
        if(i>=scarCount)break;
        c=chipped(c,p,scuff[i],fade,aa,light);
      }
      if(end)c=brokenLens(c,p,fade,aa,light);
    }
    if(wetness>.01&&kind==40&&(abs(p.x)>carShape.x-.118||end||p.y>.73)){
      c*=1.-.049*wetness*fade;
      float beadMix=artStyle==1.||artStyle==3.||artStyle==4.||artStyle==7.?1.-artMix:1.;
      float water=wetness*(1.-smoothstep(.002,.014,aa))*(.25+.75*rain)*beadMix;
      if(water>.0001){
        vec2 sheet=p.y>.71&&abs(p.x)<carShape.x-.045?p.xz:vec2(end?p.x:p.z,p.y*.69);
        vec2 cell=sheet*63.;
        float seed=panelNoise(floor(cell));
        vec2 q=fract(cell)-.26-.45*vec2(seed,fract(seed*31.));
        float drop=1.-smoothstep(.081,.203,length(q));
        float relief=1.+artMix*(.38*artSurface-.247);
        c+=water*drop*relief*mix(vec3(-.09),vec3(.22,.242,.25),smoothstep(-.066,.054,q.y));
      }
    }
  }
  if(coachTier==1&&coachState.z>.5&&kind==27&&p.y>.857)discard;
  if(coachState.x>.532)c=oxidized(c,p,range,aa,light);
  gl_FragColor.rgb=max(vec3(0.),c);
}

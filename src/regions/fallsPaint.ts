// The falls and their impact waves share advected flow fields. Paint boundaries
// follow ribbons of water in the mesh's travel-time coordinates, never the camera.
export const cascadeColour=`
vec3 cascadeTone(vec3 c){
  vec3 excess=max(c-.863,vec3(0.));
  return max(vec3(0.),c-excess*excess/(excess+.137));
}
// field = aeration, body, travelling thread, broken wash
// view  = grazing angle, solar glint, transmitted sunlight, pixel footprint
// sheet = 1 on a vertical curtain, 0 in the river and on a wave front
vec3 cascadeWater(vec3 original,vec3 light,vec4 field,vec4 view,float sheet){
  if(artMix<=0.)return original;
  float foam=clamp(field.x,.0,1.);
  float depth=clamp(field.y,0.,1.);
  float thread=clamp(field.z,0.,1.);
  float wash=clamp(field.w,0.,1.);
  float width=clamp(view.w,.023,.204);
  float fine=(.33+.67*artSurface)*(1.-smoothstep(.06,.205,width));
  float strand=smoothstep(.72,.913,thread)*fine;
  float day=(1.-night)*(1.-.61*cloudCover-.28*mist);
  float sun=view.z*day*(.33+.67*artAir);
  float glint=view.y*(.38+.62*artGlow);
  float facing=view.x*artMirror;
  vec3 colour=original;
  if(artWeight(0.)>0.){
    // Solid mineral body, a broad cool turning plane and a silver lip.
    float turn=smoothstep(.23,.66,depth+.21*wash);
    float crest=smoothstep(.27,.68,foam+.13*thread);
    vec3 body=mix(vec3(.047,.269,.351),vec3(.286,.666,.647),turn);
    vec3 froth=mix(vec3(.668,.832,.846),vec3(.933,.99,.993),smoothstep(.42,.79,foam));
    vec3 paint=mix(mix(body,horizon,.16*facing),froth,crest)*light;
    colour=mix(paint,original,.19);
    colour+=highTint*(strand*.121+glint*.29)+vec3(.191,.152,.083)*sun;
  }else if(artWeight(1.)>0.){
    // Coherent cyan shapes with a short dark return just under a white crest.
    float base=.74*depth+.26*wash;
    float band=smoothstep(.45-width,.45+width,base);
    float mass=foam+.19*(thread-.5);
    float crest=smoothstep(.527-width,.527+width,mass);
    float lip=smoothstep(.454-width,.454+width,mass)-crest;
    vec3 body=mix(vec3(.096,.356,.705),vec3(.135,.772,.945),band);
    body=mix(body,vec3(.092,.197,.478),lip*artInk*.89);
    vec3 white=mix(vec3(.794,.944,1.),vec3(.988,1.,1.),smoothstep(.666,.74,mass));
    colour=mix(body,white,crest)*light;
    colour+=vec3(.039,.072,.112)*(.66+.34*facing);
  }else if(artWeight(2.)>0.){
    // A backlit thread transmits more sunlight than dense white water.
    float veil=smoothstep(.17,.88,foam+.083*wash);
    float scatter=(.24+.76*sheet)*(1.-veil*.71)*(.36+.64*thread);
    vec3 c=mix(vec3(.081,.277,.477),vec3(.211,.698,.803),depth);
    c=mix(c,vec3(.986,.981,.965),veil);
    colour=mix(original,c*light,.82);
    colour+=vec3(1.,.691,.365)*sun*(.086+.367*scatter+.24*strand);
    colour+=highTint*(glint*(.79-.57*foam)+.094*facing*wash);
  }else if(artWeight(3.)>0.){
    // Leave the centre of each fall bare silk. Narrow mineral seams describe
    // the bends in the current while the pool is mostly horizontal strokes.
    float shape=foam+.37*sheet+.111*(wash-.5);
    float paper=smoothstep(.34-width,.53+width,shape);
    float line=1.-smoothstep(width*.43,width*1.25+.021,abs(thread-.32));
    float border=1.-smoothstep(.04,.14+width,abs(shape-.348));
    vec3 c=mix(vec3(.051,.299,.332),vec3(.319,.623,.556),smoothstep(.12,.61,depth));
    c=mix(c,vec3(.955,.934,.767),paper);
    float stroke=.68*border+.76*line*(1.-.63*paper)*fine;
    c=mix(c,vec3(.056,.213,.215),min(.96,artInk*stroke));
    colour=c*mix(light,vec3(1.),.311*day);
  }else if(artWeight(4.)>0.){
    // Soft runs of pigment collect inside an advancing edge; rain loosens it.
    float pigment=.43*depth+.33*wash+.38*foam+.07*(thread-.5)*fine;
    float flow=.043+.51*width+.044*rain;
    float pool=1.-smoothstep(flow*.12,flow,abs(pigment-.495));
    float bloom=smoothstep(.604-flow,.818+flow,pigment);
    vec3 c=mix(vec3(.224,.381,.546),vec3(.574,.775,.702),smoothstep(.125,.615,pigment));
    c*=1.-pool*(.161+.254*artInk)*(1.-.48*rain);
    c=mix(c,vec3(.993,.965,.864),bloom);
    colour=c*mix(light,vec3(1.),.16*(1.-night));
    colour+=vec3(.046,.031,.013)*sun;
  }else if(artWeight(5.)>0.){
    // Reflect at the water interface. Dispersed air reduces the specular
    // term and gradually replaces it with light scattered by the bubbles.
    float bubbles=smoothstep(.161,.93,foam-.145*(1.-wash));
    float f2=view.x*view.x;
    float reflectance=.020+.98*f2*f2*view.x;
    vec3 deep=mix(vec3(.067,.188,.22),vec3(.331,.564,.578),depth);
    vec3 transmitted=deep*light*(.93+.135*wash-.12*artAO*(1.-depth));
    vec3 sky=mix(horizon,zenith,.149+.397*(1.-view.x));
    vec3 skin=mix(transmitted*transmitted,sky*sky,reflectance*artMirror);
    vec3 aerated=vec3(.799,.879,.904)*light*(.784+.226*wash+.141*foam);
    vec3 energy=mix(skin,aerated*aerated,bubbles);
    energy+=highTint*highTint*(.109+.65*reflectance)*glint*(1.-.79*bubbles);
    colour=sqrt(max(vec3(0.),energy))+highTint*(.076*strand+.211*sun*bubbles);
    colour=mix(colour,original,.157);
  }else if(artWeight(6.)>0.){
    // Pool, hanging sheet, and aerated lip. The brighter spine trails
    // the warm edge as a tuft of water detaches from the sheet.
    float soft=width+.045+.092*artShade;
    float value=foam+.113*sheet+.157*(thread-.5)+.099*(depth-.5);
    float lower=smoothstep(.205-soft,.205+soft,value);
    float upper=smoothstep(.691-soft,.691+soft,value);
    float edge=1.-smoothstep(.019,.103+width,abs(value-.604));
    vec3 pool=mix(vec3(.253,.247,.422),vec3(.375,.617,.693),smoothstep(.143,.613,depth));
    vec3 milk=mix(vec3(.649,.709,.817),vec3(.972,.887,.752),.35*depth+.531*sun);
    vec3 mistWhite=mix(vec3(.938,.922,.991),vec3(1.,.999,.882),day);
    colour=mix(mix(pool,milk,lower),mistWhite,upper)*light;
    colour*=1.-.124*artInk*edge*(1.-wash);
    colour+=vec3(.374,.248,.144)*sun*(strand+.59*sheet*edge*wash);
    colour+=highTint*(.31*glint+.083*facing*upper);
  }else if(artWeight(7.)>0.){
    // Long white ribbons with a dense dry leading edge. The wash on the
    // pool below separates into open arcs as the travelling foam thins.
    vec3 paper=mix(vec3(.995,.972,.91),vec3(.55,.572,.62),night);
    vec3 carbon=mix(vec3(.073,.078,.098),vec3(.027,.033,.044),night);
    float grain=smoothstep(.16,.71,depth+.67*wash-.32*thread);
    float drag=foam+.261*sheet+.104*(wash-.5);
    float soft=width+.036*artShade+.06*rain;
    float charge=1.-smoothstep(.12-soft,.472+soft,drag);
    float rib=1.-smoothstep(.012,.064+width,abs(thread-.438+.16*(wash-.5)));
    float lip=1.-smoothstep(.018,.081+width,abs(drag-.507));
    float hair=1.-smoothstep(.008,.039+width,abs(drag-.382));
    float brush=artInk*(.229+.77*fine)*(.17+.83*grain);
    float press=.061+.22*charge+.158*(1.-depth)*(1.-sheet)+.092*(1.-grain);
    press+=brush*(.44*rib+.697*lip+.36*hair)*(1.-.7*strand);
    colour=mix(paper,carbon,clamp(press,.0,.978));
    colour=mix(colour,paper,smoothstep(.73,.932,drag)*.88);
  }
  return mix(original,cascadeTone(colour),artMix);
}
`

export const cascadeSpray=`
void cascadeMist(inout vec3 colour,inout float alpha,float kind,float r,float seed,float back){
  if(artMix<=0.)return;
  float cloud=(kind>.5&&kind<1.5)||(kind>3.5&&kind<4.5)?1.:0.;
  float day=(1.-night)*(1.-cloudCover*.67-mist*.26);
  float rim=4.*r*(1.-r);
  vec3 c=colour;
  float a=alpha;
  if(artWeight(0.)>0.){
    a*=1.+cloud*(.23*artAir-.081);
    c+=vec3(.037,.062,.069)*day*rim;
  }else if(artWeight(1.)>0.){
    // Group the spray as broad puffs rather than many tiny transparent flecks.
    float core=smoothstep(.117,.164,alpha);
    a=mix(.44*alpha,.36*core+.43*alpha,cloud);
    c*=mix(vec3(.628,.834,1.076),vec3(1.042),core);
  }else if(artWeight(2.)>0.){
    float scatter=back*day*(.35+.65*artAir);
    c+=vec3(.368,.227,.108)*scatter*(.36+.64*rim);
    a*=1.+cloud*(.12+.42*scatter);
  }else if(artWeight(3.)>0.){
    c=mix(colour,vec3(.976,.957,.831),day*.633);
    a*=mix(.28,.69+.124*rim,cloud);
  }else if(artWeight(4.)>0.){
    float bleed=1.-smoothstep(.027,.163,abs(alpha-.157));
    c*=vec3(1.045,.99,.87)*(1.-.166*bleed*artInk);
    a*=1.-.316*cloud+.056*(seed-.5)+.14*bleed;
  }else if(artWeight(5.)>0.){
    float scatter=(.416+.584*artAir)*day*back;
    c*=vec3(.893,.938,.935);
    c+=vec3(.219,.194,.136)*scatter*(.32+.68*rim);
    a*=mix(1.,.63+.45*scatter+.17*mist,cloud);
  }else if(artWeight(6.)>0.){
    float tuft=smoothstep(.052,.264,alpha+.026*seed);
    float edge=1.-smoothstep(.008,.108,abs(alpha-.136));
    vec3 hue=mix(vec3(.672,.633,.794),vec3(1.,.958,.851),.53*tuft+.467*back*day);
    c=hue*highTint+vec3(.094,.074,.048)*day*edge;
    a*=mix(.87,1.16+.33*artAir*tuft,cloud);
  }else if(artWeight(7.)>0.){
    float edge=1.-smoothstep(.017,.097,abs(alpha-.223));
    float dry=smoothstep(.15,.69,seed+.41*rim);
    float nib=mix(.347+.43*dry,.107+edge*artInk*.537,cloud);
    vec3 paper=mix(vec3(.997,.977,.922),vec3(.612,.63,.662),night);
    c=mix(paper,vec3(.085,.089,.117),nib);
    a*=mix(.21+.47*dry,.637+.26*artAir+.32*edge,cloud);
  }
  vec3 excess=max(c-.892,vec3(0.));
  colour=mix(colour,c-excess*excess/(excess+.108),artMix);
  alpha=mix(alpha,clamp(a,0.,1.),artMix);
}
`

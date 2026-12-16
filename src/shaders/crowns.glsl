// The shadow pass and colour pass must draw the same twig, including when
// a partially painted leaf reaches outside the old sprite's coverage.
uniform sampler2D arborMap;
uniform highp sampler2DArray paintedMap;
vec4 leafImprint(vec2 uv){
  float weight=artStyle==1.||artStyle==3.||artStyle==4.||artStyle>=6.?artMix:0.;
  vec4 leaf=vec4(0.);
  if(weight<1.){
    leaf=texture2D(arborMap,uv);
    leaf.rgb*=1.12/max(.68,leaf.a);
  }
  if(weight>0.){
    vec4 mark=texture(paintedMap,vec3(uv,0.));
    float mask=artStyle==1.?mark.r:artStyle==3.?mark.g:mark.b;
    float tint=artStyle==1.?1.:artStyle==3.?.84+.16*mask:1.-.7*mask*(1.-mask);
    // A solid fan plus a softer outer spray keeps a branch readable at
    // distance. Reserve the finer tapered needles for the ink silhouette.
    if(artStyle==6.){
      mask=min(1.,mark.r+.57*mark.b);
      tint=.942+.079*mark.r;
    }else if(artStyle==7.){
      mask=min(1.,.59*mark.r+max(.66*mark.g,.89*mark.b));
      tint=.963+.058*mark.b;
    }
    // Stagger the reveal of disjoint silhouettes over the atlas. Both
    // cameras and the shadow atlas use the same, time-independent threshold.
    // Opaque overlaps retain their smooth tonal blend.
    float reveal=weight;
    if(weight<1.&&artStyle<6.){
      float cell=fract(52.9829189*fract(dot(floor(uv*384.),vec2(.06711056,.00583715))));
      reveal=mix(weight,smoothstep(cell*.64,cell*.64+.36,weight),abs(leaf.a-mask));
    }
    // Weight the colours by their contributing area, keeping the new
    // contour clear of black texels where the unpainted atlas is empty.
    float a=mix(leaf.a,mask,reveal);
    leaf=vec4(mix(leaf.rgb,vec3(tint),reveal*mask/max(a,.0001)),a);
  }
  return leaf;
}

#ifdef PAINTED_TREE
// Broad light follows a whole group of branches. The wash is sampled in
// the rest pose so the same marks move with the leaves and their reflection.
vec3 paintedTree(int k,vec3 c,vec3 p,vec3 n,vec3 eye,vec4 field,float shadow,
                 float cloud,float dist,float wet){
  bool turf=k==10||k==41;
  bool spray=k==42||k==43;
  bool pole=k==36;
  vec2 plane=vAnchor.xz+vAnchor.y*vec2(.531,-.264);
  float pool=wind(plane*(turf?.246:k==18?.097:.437));
  float sun=dot(n,sunDir),up=.5+.5*n.y;
  float value=dot(c,vec3(.257,.652,.091));
  float veil=smoothstep(23.,122.,dist);
  float width=.057+.14*artShade+.067*veil;
  float contact=1.-artAO*(1.-field.g)*.55;
  float fill=.53*field.r+.47*contact;
  // A penumbra is wider in a cloud of small leaves than on a solid stalk.
  float visibility=smoothstep(.214-width,.662+width,shadow);
  float mass=.347*up+(.312+.093*artSurface)*pool+.248*value+.16*sun;
  vec3 pigment;
  if(artStyle==6.){
    // Broad warm sun planes and a violet bounce in the canopy's core.
    // The upper leaves scatter sunlight into the shadowed side of a tuft.
    float face=pole?.577*sun+.423*mass:mass;
    float mid=smoothstep(.301-width,.431+width,face);
    float sunlit=smoothstep(.547-width,.662+width,face);
    float key=(.153*mid+.847*sunlit)*cloud*mix(.327,1.,visibility);
    vec3 shade=mix(vec3(.358,.356,.491),vec3(.655,.696,.737),mid*fill);
    vec3 light=mix(vec3(1.322,1.19,.921),vec3(1.385,.946,.644),dusk);
    vec3 seed=mix(vec3(value),c,.878);
    vec3 col=seed*mix(shade,light,key)+vec3(.047,.039,.052)*fill*(1.-key);
    if(!turf){
      // Willow pendants grow downwards from the top of their atlas cell.
      float tip=fract(4.*vUv.y);
      tip=spray?((vUv.y>=.75&&vUv.x<.5)?tip:1.-tip):smoothstep(.19,.78,value);
      float through=smoothstep(.18,.91,dot(-eye,sunDir))*(.72-.254*sun);
      float sap=smoothstep(.018,.211,vPigment.g-vPigment.r);
      vec3 amber=mix(vec3(.47,.19,.15),vec3(.371,.312,.085),sap);
      float margin=1.-smoothstep(.08,.59,abs(dot(n,eye)));
      float reach=(.313+.687*tip)*cloud*(.276+.724*visibility);
      col+=amber*through*reach*(pole?.09:k==31?.44:1.);
      col+=vec3(.298,.215,.113)*margin*reach*sunlit*(.542+.458*artInk);
    }
    pigment=col*contact*(1.-.057*wet)*mix(vec3(1.),vec3(.348,.427,.626),night);
  }else{
    // Preserve broad, contiguous washes. The ink on bamboo stalks runs
    // lengthwise and the fine rib is confined to the near silhouette.
    float wash=.51*pool+.138*fill+.163*value+.103*up+.121*visibility*cloud;
    wash+=.046*sun-.078*wet;
    float ink=.163+.245*smoothstep(.245-width,.414+width,wash)
                    +.271*smoothstep(.531-width,.681+width,wash);
    if(pole){
      float fibre=texture(paintedMap,vec3(vUv.x*.811,vAnchor.y*.092,0.)).a-.5;
      float rim=1.-smoothstep(.02,.38,abs(dot(n,eye)));
      ink+=.124*sun+(.19*fibre*artSurface-.146*rim*artInk)*(1.-veil);
    }else if(turf)ink=.584+.348*wash;
    else ink+=.043*(mass-.55);
    ink=clamp(ink+.033*snow,.106,.965);
    vec3 paper=mix(vec3(.985,.959,.892),vec3(.415,.44,.472),night);
    vec3 black=mix(vec3(.067,.098,.111),vec3(.037,.055,.068),night);
    vec3 col=mix(black,paper,ink);
    // Transparent celadon under the ink, a muted red wash on blossom sprays.
    float leaf=smoothstep(.0,.214,vPigment.g-vPigment.r);
    col+=vec3(-.068,.038,.019)*leaf*(1.-.76*night)*(pole?1.:turf?.4:.74);
    float red=smoothstep(.111,.281,vPigment.r-vPigment.g);
    vec3 bud=mix(vec3(.497,.186,.162),vec3(.98,.682,.524),ink)*(1.-.534*night);
    col=mix(col,bud,red*(.41+.389*pool));
    pigment=mix(col,paper,.318*veil+.142*smoothstep(117.,279.,dist));
  }
  return pigment;
}
#endif

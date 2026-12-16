// Authored colour is kept separate from illumination. Lettering, lamps,
// and vehicle finishes supply their own colour and alpha.
uniform float artTag;
float inkValue(vec3 c){return dot(c,vec3(.274,.635,.091));}
vec3 pigmentGain(vec3 col,float amount){
  return max(vec3(0.),mix(vec3(inkValue(col)),col,amount));
}
bool coloredLamp(int k){return k==12||k==17||k==28||k==51;}
bool gilded(int k){return k==7||k==47;}
bool lacquered(int k){return k==2||k==46;}
bool plastered(int k){return cityModel&&(k==3||k==22||k==33);}
bool glazedTile(int k){return cityModel&&(k==6||k==37||k==50);}
bool panes(int k){return k==8||k==27||k==34;}
bool paved(int k){return cityModel&&(k==1||k==23||k==39||k==49);}
float powderShade(vec3 v){return smoothstep(.055,.368,v.r-max(v.g,v.b));}

// Mineral, timber and enamel paints are organised in families so a change
// can reach a ridge, its gable and the facade across the road as a unit.
vec3 artBase(vec3 c,vec3 base,int k,bool green){
  if(artMix==0.||viewMode>.5||k==40||k==26||k==15||coloredLamp(k)||k==14||artStyle>=6.)return c;
  vec3 paint=c;
  float y=inkValue(c),verm=powderShade(base);
  if(artStyle<.5){
    // Pale limewash, lacquer and basalt sit at different lightnesses.
    if(plastered(k))paint=mix(c,base,.16);
    else if(glazedTile(k))paint=pigmentGain(c,.93)*vec3(.846,.93,.997);
    else if(k==4||k==11||k==48||paved(k))paint=pigmentGain(c,.79)*vec3(.973,1.,1.028);
    else if(green)paint=pigmentGain(c,1.12)*vec3(.927,1.,1.037);
    else if(lacquered(k))paint=mix(c,base,.17);
    else if(gilded(k))paint+=vec3(.052,.024,.002);
  }else if(artStyle<1.5){
    paint=pigmentGain(mix(c,base,.52),1.187);
    paint=paint*.945+vec3(.057,.068,.108)*(1.-y*.57);
    if(paved(k)||k==4||k==48||k==5)paint=mix(paint,vec3(.832,.916,1.)*y*1.39,.485);
    if(green||k==10)paint+=vec3(.047,.105,.034)*(1.-verm);
    if(glazedTile(k))paint=mix(paint,vec3(.192,.306,.493),.44);
    if(plastered(k))paint+=vec3(.048,.043,.036)*(1.-verm);
  }else if(artStyle<2.5){
    paint=pigmentGain(mix(c,base,.255),1.117);
    if(glazedTile(k)||k==5)paint=mix(paint,vec3(.81,.994,1.3)*y,.312);
    if(green)paint*=vec3(.932,1.083,.932);
    if(plastered(k)||paved(k))paint+=vec3(.044,.037,.032);
  }else if(artStyle<3.5){
    vec3 stone=vec3(.945,.94,.828)*y+vec3(.037,.065,.059);
    if(glazedTile(k)){
      paint=mix(vec3(.031,.148,.196),vec3(.169,.627,.605),smoothstep(.10,.56,y));
    }else if(green||k==10||k==18){
      vec3 jade=mix(vec3(.022,.213,.225),vec3(.483,.884,.613),smoothstep(.092,.71,y));
      if(k==18)jade=mix(vec3(.049,.181,.273),vec3(.476,.82,.698),smoothstep(.035,.889,y));
      paint=mix(jade,mix(c,vec3(.943,.355,.152),.26),verm*.85);
    }else if(lacquered(k)||k==13||k==32){
      vec3 red=mix(vec3(.38,.094,.069),vec3(.934,.242,.085),smoothstep(.10,.53,y));
      paint=mix(c*vec3(.73,.809,.934),red,verm);
    }else if(gilded(k))paint=mix(c,vec3(.972,.726,.291),.6);
    else if(plastered(k))paint=mix(stone,mix(c,base,.48),.118+.882*verm);
    else if(panes(k))paint=mix(c,vec3(.23,.415,.464),.41);
    else paint=mix(c,stone,.315);
  }else if(artStyle<4.5){
    paint=pigmentGain(mix(c,base,.25),.961);
    if(green||k==10)paint=paint*vec3(1.12,1.095,.89)+vec3(.054,.036,.011);
    if(paved(k)||k==5||plastered(k))paint=mix(paint,vec3(1.124,1.056,.92)*y,.31*(1.-verm));
    if(lacquered(k)||glazedTile(k))paint=paint*vec3(1.081,1.021,.901)+vec3(.047,.035,.019);
    paint+=vec3(.049,.036,.031)*(1.-.57*y);
  }else{
    // Photographic response. Retain dark sealant and natural off-whites,
    // suppress local high-chroma pigments without removing painted brick.
    paint=pigmentGain(mix(base,c,.765),.913);
    if(k==10||green)paint*=mix(vec3(1.018,.981,.834),vec3(.944,.92,.986),verm);
    else if(k==5)paint*=vec3(.817,.812,.807);
    else if(glazedTile(k))paint=pigmentGain(c,.607)*.92;
    else if(gilded(k))paint=pigmentGain(c,.846)*.924;
    else if(lacquered(k))paint=mix(paint,paint*vec3(.899,.826,.734),verm);
    else if(k==11||k==24||k==48)paint=pigmentGain(paint,.57);
  }
  return mix(c,clamp(paint,vec3(.003),vec3(1.092)),artMix);
}

// Light incident on an opaque diffuse receiver. Photo radiance stays
// linear until it has been combined with specular and local lights.
// Other branches work in the same intensity units as the authored ramps.
vec3 campusIncident(int k,vec3 geom,vec3 normal,vec3 fill,vec3 key,
                    float cavity,float ndot,float vis,float cloud,float dist){
  float raw=max(.0,ndot);
  vec3 conventional=vec3(0.);
  if(artMix<1.){
    float power=pow(raw,.761);
    if(plastered(k)||lacquered(k)||k==6||k==50)
      power=mix(power,.14+.36*smoothstep(.034,.135,ndot)+.44*smoothstep(.51,.61,ndot),.256);
    conventional=fill*fill*cavity+key*vis*cloud*(.108+.98*power)*mix(1.,cavity,.52)*(1.-.27*rain);
  }
  vec3 shaped=conventional;
  if(artMix>0.&&artStyle==5.){
    // Sky and ground are diffuse sources. Screen and voxel occlusion
    // attenuate these independently of the visible sun disk.
    vec3 sky=mineralLinear(ambientTint),solar=mineralLinear(highTint);
    vec3 bounce=mineralLinear(fill)*cavity;
    float irradiance=raw*vis*cloud*(1.-.18*rain);
    shaped=bounce+max(vec3(.012),solar*1.085-sky*.65)*irradiance;
  }else if(artMix>0.&&artStyle==2.){
    // Camera-facing streets stay cool. The actual moving sun patch and
    // the opposite side of each eave change independently.
    float cover=cloud*vis;
    float facet=.724*sqrt(raw)+.276*smoothstep(.179,.806,raw);
    vec3 cool=mix(vec3(.815,.879,1.04),vec3(.941,.887,1.049),dusk);
    vec3 wash=fill*mix(cool,vec3(.905,.997,1.066),night);
    wash*=.896+.117*smoothstep(.19,.814,cover);
    float boost=(.136+1.169*facet)*cover*(1.-.3*rain);
    shaped=wash*wash*mix(.46+.54*cavity,cavity,.32)+
      boost*key*vec3(1.162,1.094,.951);
  }else if(artMix>0.){
    // Three broad planes, deliberately independent of the micrograin.
    float facing=dot(geom,sunDir);
    float slab=mix(facing,ndot,.185+.16*artSurface);
    float toe=smoothstep(.02,.158,slab);
    float head=smoothstep(.482,.645,slab);
    float weight=mix(raw,.127+.31*toe+.459*head,.71);
    float shadowFace=smoothstep(.05,.753,vis);
    float warm=shadowFace*cloud*(.16+.969*weight)*(1.-.21*rain);
    vec3 diffuse=fill*(.91+.087*shadowFace);
    diffuse+=vec3(.016,.034,.051)*(1.-shadowFace)*(.47+.53*geom.y);
    shaped=diffuse*diffuse*cavity+key*warm*(.64+.36*cavity);
  }
  return mix(conventional,shaped,artMix);
}

// Specular is handled per material. These contour terms are linked to
// sun visibility and the surface normal, never to a screen-space tint.
vec3 districtFinish(vec3 rgb,int k,bool green,vec3 p,vec3 n,vec3 eye,
   vec3 pigment,float dist,float shadow,float clouds,vec4 field){
  if(viewMode>.5||artMix<=0.||k==26||k==40||coloredLamp(k)||k==14||artStyle>=6.)return rgb;
  float lambert=dot(n,sunDir);
  float weather=(1.-night*.87)*(1.-.38*rain);
  float energy=shadow*clouds;
  float sunlit=energy*smoothstep(-.13,.71,lambert);
  float sky=field.r;
  float contour=1.-clamp(dot(n,eye),0.,1.);
  vec3 paint=rgb;
  if(artStyle==0.){
    float line=contour*contour*sky;
    if(plastered(k)||paved(k)||k==11||k==48){
      paint+=vec3(.01,.024,.032)*line*(1.-sunlit);
    }else if(gilded(k)||k==25||k==45||k==46){
      paint+=vec3(.049,.068,.086)*line*weather;
    }
    if(green)paint*=.921+.141*smoothstep(-.11,.21,lambert+.29*shadow);
  }else if(artStyle==2.){
    float against=pow(max(0.,dot(-eye,sunDir)),3.5);
    float silhouette=smoothstep(.35,.94,contour);
    float ray=silhouette*(1.31*against+.087)*shadow*sky*clouds;
    vec3 edge=mix(vec3(.596,.569,.417),vec3(1.032,.567,.172),dusk);
    paint+=edge*ray*(green?1.28:.635)*weather;
    if(green||paved(k))paint+=vec3(.074,.051,.021)*sky*against*weather*clouds;
    if(k==18){
      float gap=1.-smoothstep(29.,138.,p.y);
      paint=mix(paint,horizon,weather*gap*(.23+.34*against));
    }
  }else if(artStyle==5.){
    if(k==18&&vUv.x> -3.){
        // Broken strata on the high ridges, dark scrub and fractured
        // limestone just below the crests. Use a shared world-space field
        // across all neighbouring rock meshes and the reflection.
        vec2 st=p.xz+vec2(.311,-.165)*p.y;
        float slope=clamp(n.y,0.,1.);
        float cleft=wind(st*vec2(.102,.193));
        float bank=wind(st*vec2(.39,.483)+vec2(cleft,.361*cleft));
        float face=dot(n.xz,vec2(.461,.584));
        float seam=p.y*.125+dot(p.xz,vec2(.067,.024))+.216*cleft;
        float ledge=smoothstep(.331,.759,slope+.387*bank+.176*face-.192);
        float scree=smoothstep(.31,.743,cleft*.57+bank*.43);
        float canopy=smoothstep(.31,.689,ledge*.789+.424*scree);
        float joints=1.-smoothstep(.0,.179,abs(fract(seam)-.414));
        vec3 scrub=mix(vec3(.522,.671,.658),vec3(.786,.891,.695),scree);
        vec3 strata=vec3(1.026,.991,.94)*(.854+.261*cleft+.139*bank-.123*joints);
        vec3 coverTint=mix(strata,scrub,canopy);
        float frost=snow*smoothstep(.34,.97,slope+.253*bank);
        paint=mix(paint,paint*coverTint,artSurface*(1.-.71*frost));
        paint+=vec3(.034,.035,.029)*weather*max(0.,lambert)*scree;
      }else if(green){
        float through=smoothstep(.147,.826,dot(-eye,sunDir))*(.44+.56*max(-lambert,0.));
        paint*=vec3(.981,.919,.942)+.095*sunlit;
        paint+=vec3(.218,.202,.044)*through*energy*weather;
      }
      if(panes(k)){
        float f=.042+.958*fifth(contour);
        paint=mix(paint,paint*.697+skyGradient(.42)*.395,f*sky);
      }
  }
  return max(vec3(0.),mix(rgb,paint,artMix));
}

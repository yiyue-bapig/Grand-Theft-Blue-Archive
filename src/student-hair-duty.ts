import type {Batch} from './geometry'
import {patch,sweep,piping,power,gaussian as bell,type Knot} from './streetlife-curves'
import {PI,TAU,sin,cos,abs,mix,smooth,tint,blend,type Pt} from './math'
import {jewel} from './student-cloth-style'
import {shapedFringe,yarn,alignHairFaces,reverseSweepNormals} from './student-hair-fringe'

const ink=0x30283f,flax=0xe8b77e,vermilion=0xec524d
const sides=[-1,1]
const track=(n:number,point:(t:number)=>Pt)=>Array.from({length:n+1},(_,i)=>point(i/n))

// Keep the satin band continuous as it travels from the crown into the
// bangs and side locks. The fine comb lines follow each individual lock.
function lock(b:Batch,path:Knot[],colour:number,out:Pt,seed:number,n=17,m=10){
  const shade=tint(colour,.694),silk=blend(colour,colour>0x999999?0xffebcd:0xb69dca,.54)
  const first=b.count
  sweep(b,path,colour,16,m,n,out,(s,c,t,x,y,z)=>{
    if(colour<0x999999&&y>1.376){
      // Ease the top of the temple lock into the same arc as the crown.
      const h=(y-1.391)/.169
      const ratio=Math.sqrt(Math.max(.001,1-h*h)/((x/.158)**2+((z+.012)/.163)**2))
      const tuck=1-smooth(1.376,1.431,y)*Math.max(0,1-ratio)
      x*=tuck;z=(z+.012)*tuck-.012
    }
    const dye=yarn(colour,shade,silk,seed,s,c,t)
    return [x,y,z,dye,.063*s+.087*seed+.009*sin(t*5+seed),.613+(1.466-y)*3.53+.018*s]
  })
  reverseSweepNormals(b,first)
}

function bob(b:Batch,cut:number){
  const violet=[0x4e435f,0x453e61,0x554258,0x423e57][cut]
  const drop=[0,.008,-.004,.012][cut]
  const start=b.count
  let rim=0
  patch(b,68,28,violet,16,(u,t)=>{
    if(!t)rim++
    const a=(.5-u)*TAU,h=.003+t*(1.379+.578*smooth(.28,1.41,1-cos(a)))
    const theta=a+.053*sin(h*2),s=sin(h),r=.153+.00056*s*cos(13*theta)
    const y=1.391+.167*cos(h)
    return [r*s*sin(theta),y,-.012+(r+.005)*s*cos(theta),
      tint(violet,.945+.047*s+.031*sin(11*a)),u*3.91,.613+(1.466-y)*3.53]
  },true)
  const pole=b.point(0,1.5579993,-.012,0,1,0,violet,16,.5,.273)
  for(let i=0;i<rim-1;i++)b.face(start+i+1,start+i,pole)

  shapedFringe(b,2,{hair:violet,line:0x221c32,low:0x372e4d,silk:0x9182ae},cut)

  // The bob is double-walled. Its cooler lining is visible between the
  // neck and ears when looking up. Fold both walls together at the cut.
  const skirt=(a:number,t:number,inset:number):Pt=>{
    const flow=smooth(.016,.514,t),roll=smooth(.701,1,t)
    const angle=a+.043*sin(PI*t)*sin(a)
    const groove=(.00081*sin(a*19+t)+.0016*cos(a*10.8-t*.3))*smooth(.25,.62,t)
    const edge=.0016*sin(9*a+.2)+.0018*cos(17*a)-.012*abs(sin(a))**7+drop
    const y=mix(1.48,1.224+edge,t)
    const dome=Math.sqrt(1-(Math.max(0,y-1.391)/.164)**2)
    const r=(.1495+.0061*flow-.0062*roll+groove-inset)*dome
    return [r*sin(angle),y,-.009+(r+.006)*cos(angle)]
  }
  const left=1.564,right=TAU-left
  for(const inner of [false,true]){
    patch(b,55,17,violet,16,(u,t)=>{
      const a=mix(right,left,inner?1-u:u)
      const [x,y,z]=skirt(a,t,inner?.014:0)
      const dye=inner?blend(0x49405e,0x8c8fac,smooth(.365,.79,t)):
        tint(violet,1.015+.043*sin(17*a)+.048*cos(10*a-1)-.063*t)
      return [x,y,z,dye,u*6,.613+(1.466-y)*3.53+.011*sin(a*13)]
    })
  }
  patch(b,55,3,ink,16,(u,t)=>skirt(mix(left,right,u),1,.014*t))
  for(const s of sides){
    patch(b,4,17,ink,16,(u,t)=>skirt(s>0?left:right,t,.014*(s>0?u:1-u)))
    patch(b,18,11,violet,16,(u,t)=>{
      const a=1.295-.523*s*(u*2-1)
      const lip=1.377-.032*smooth(.897,1.39,a)-.043*smooth(1.525,1.813,a)
      const y=mix(1.476,lip,t)
      const r=(.151+.0053*sin(PI*.8*t))*Math.sqrt(1-((y-1.391)/.169)**2)
      return [s*r*sin(a),y,-.012+(r+.005)*cos(a),tint(violet,.985+.04*sin(a*19)),u,.613+(1.466-y)*3.53]
    })
    // A tucked lock curves over the ear and joins the blunt back edge.
    lock(b,[
      [s*.118,1.476,.041,.002,.001],[s*.137,1.446,.043,.017,.0031],
      [s*.146,1.414,.037,.025,.0053],[s*.151,1.369,.014,.021,.005],
      [s*.153,1.326,-.017,.013,.0046],[s*.151,1.266,-.022,.012,.0045],
      [s*.148,1.211,-.025,.009,.0009]
    ],violet,[s,.22,0],s+3,22,12)
    // Longer temple panels taper just in front of the lapels.
    const w=(s<0?1.11:.926)*[1,.88,1.08,.91][cut]
    const tipY=1.158+drop+.005*s
    const end=.109+[0,.017,.011,-.003][cut]+.004*s
    lock(b,[
      [s*.078,1.51,.059,.005,.001],[s*.103,1.479,.076,.017,.003],
      [s*.112,1.446,.091,.022*w,.006],[s*.117,1.38,.091,.019*w,.005],
      [s*.115,1.331,.081,.015*w,.0046],[s*.115,1.296,.087,.0145*w,.004],
      [s*.114,1.241,.098,.014*w,.004],[s*(end+.004),tipY+.029,.105,.012*w,.0037],
      [s*end,tipY,.111,.0079*w,.00067]
    ],tint(violet,s<0?.978:1.062),[s*.53,.17,.84],s+6,29,12)
    lock(b,[
      [s*.101,1.465,.091,.003,.001],[s*.113,1.398,.101,.006,.002],
      [s*.109,1.336,.081,.0037,.0018],[s*.108,1.297,.097,.0035,.002],[s*.109,1.217,.104,.003,.0016],
      [s*(end-.008),tipY+.007,.109,.00035,.00015]
    ],tint(violet,1.19),[s*.57,.2,.81],s+8,20,7)
    lock(b,[
      [s*.124,1.402,.081,.001,.0008],[s*.123,1.348,.076,.0045,.0028],
      [s*.125,1.259,.09,.0038,.0017],[s*(end+.013),tipY+.022,.098,.002,.0012],
      [s*(end+.008),tipY-.002,.103,.00024,.00012]
    ],tint(violet,1.054),[s*.6,.04,.8],s+11,16,6)
    for(const a of [1.805,2.174,2.624,3.021]){
      const angle=s>0?a:TAU-a
      const path:Knot[]=track(8,t=>skirt(angle+.039*sin(5*t+a),.162+.838*t,.0003+.007*(1-t)**5-.003*t))
        .map(([x,y,z],k)=>[x,y-(k===8?.006+.004*cos(15*a+s):0),z,.00045+.009*sin(PI*k/8),.00038+.0032*sin(PI*k/8)])
      lock(b,path,tint(violet,1.11),[sin(angle),0,cos(angle)],a*6,16,7)
      const split:Knot[]=track(6,t=>skirt(angle-.075+.043*sin(a+4*t),.456+.544*t,-.004*t))
        .map(([x,y,z],k)=>[x,y-.003*(k/6)**4,z,.00026+.0031*sin(PI*k/6),.00018+.0017*sin(PI*k/6)])
      lock(b,split,tint(violet,1.045),[sin(angle),0,cos(angle)],a*3,12,6)
    }
  }
}

function clip(b:Batch,cut:number){
  // Barrel-shaped spring clip, black inset below a silver enamel face.
  function clipPoint(u:number,v:number,d:number):Pt{
    const a=.914+.349*u-.026*v,h=1.379+.033*u+.0067*v
    const r=(.162+.0021*u+.0049*bell((u-.533)/.332)+d)*Math.sqrt(1-((h-1.391)/.172)**2)
    return [r*sin(a),h,-.012+(r+.005)*cos(a)]
  }
  patch(b,14,12,ink,19,(u,t)=>{
    const c=power(cos(TAU*u),.38),s=power(sin(TAU*u),.38)
    return clipPoint(t,s,.0066*c)
  },true)
  const enamel=[0xeeeefc,0xeecb96,0xc5e2fa,0xedb6bf][cut]
  patch(b,11,5,enamel,3,(u,t)=>{
    const v=1.68*t-.84
    return [...clipPoint(.023+.954*u,v,.0074+.0012*(1-v*v)),blend(tint(enamel,.847),enamel,t)]
  })
  if(cut){
    piping(b,track(10,t=>clipPoint(.06+.836*t,1.774,.006)),.002,0x9689ad,3,12)
    for(let j=0;j<cut;j++)jewel(b,clipPoint(.699-.143*j,0,.009),.00296,0xfff4cb,3)
  }
}

function shades(b:Batch){
  const frame=0x22202b
  for(const side of sides){
    // The outer corners rise and wrap around the cheeks. The bridge and
    // eyebrows share the same surface as the optics, even in profile.
    const lens=(u:number,v:number):Pt=>{
      const a=side*(2*u-1),c=2*v-1
      const ax=.054+.045*a*(1-.116*abs(c)**4)+.0055*c*a
      const y=1.335+.0224*c*(1-.19*a**4)+.0047*a
      const z=.1367-.049*(ax/.1)**1.56-.0019*c*c+.0008*c
      return [side*ax,y,z]
    }
    // The shader reuses the moving eye under each smoked lens. Keep u
    // continuous on a side and encode the left lens in the next free tile.
    patch(b,19,12,0x201a27,29,(u,v)=>[...lens(u,v),0x201a27,side>0?u:u+2,v])
    for(const j of [0,1]){
      piping(b,track(13,t=>lens(t,j)),j?.0029:.00145,frame,19,19)
      piping(b,track(8,t=>lens(j,t)),.00165,frame,19,12)
    }
    const [x,y,z]=lens(side<0?0:1,.752)
    sweep(b,[
      [x-.0021*side,y,z,.0026,.0027],[x+.0053*side,y+.001,z+.008,.0043,.0036],
      [side*.117,y+.002,.098,.0031,.0025],[side*.134,1.351,.074,.0026,.0021],
      [side*.136,1.347,.034,.0025,.002],[side*.132,1.339,.012,.0026,.0021],
      [side*.129,1.328,.006,.0021,.0018]
    ],frame,19,8,18,[side,0,.2])
  }
  piping(b,[[-.012,1.335,.135],[-.006,1.34,.1363],[0,1.341,.137],
    [.006,1.34,.1363],[.012,1.335,.135]],.00265,frame,19,11)
}

function intercom(b:Batch){
  const casing=0x1b1a26,cable=0x28273c
  sweep(b,[
    [.122,1.334,.015,.003,.003],[.128,1.332,.02,.0098,.0088],
    [.132,1.324,.023,.011,.0091],[.132,1.314,.026,.0099,.0078],
    [.128,1.307,.025,.0048,.0046],[.126,1.306,.023,.001,.001]
  ],casing,19,13,13,[1,0,0])
  // A recessed silver rim and the three sound ports follow the earpiece.
  piping(b,[[.136,1.331,.023],[.141,1.326,.026],[.141,1.317,.027],[.135,1.311,.028]],
    .001,0x7b7796,3,10,.3)
  for(let j=-1;j<=1;j++){
    const h=1.322+j*.0032
    piping(b,[[.1405,h+.0003,.022],[.1417,h,.024],[.141,h-.0003,.026]],.00066,ink,19,5)
  }
  piping(b,[[.131,1.315,.027],[.132,1.303,.034],[.126,1.288,.047],
    [.114,1.275,.069],[.099,1.268,.091],[.078,1.265,.109],[.05,1.263,.122]],
    .00182,casing,19,24)
  sweep(b,[
    [.062,1.264,.116,.0016,.0015],[.058,1.263,.118,.0057,.0056],
    [.048,1.262,.123,.0064,.006],[.04,1.262,.125,.0056,.0054],
    [.037,1.262,.126,.0008,.0009]
  ],0x282632,19,11,12)
  piping(b,[[.04,1.264,.129],[.044,1.265,.1295],[.049,1.266,.127]],.00072,0x727188,3,7,.2)
  piping(b,[[.128,1.308,.02],[.128,1.301,.015],[.126,1.29,.008],[.125,1.284,.009]],
    .00148,cable,19,10)
  const coil=track(42,t=>[
    .125-.013*t+.00245*sin(10*PI*t),1.284-.045*t,.0067+.0023*cos(10*PI*t)
  ])
  piping(b,coil,.00134,0x595970,19,46)
  piping(b,[coil[coil.length-1],[.104,1.232,.012],[.09,1.223,.013],
    [.064,1.211,.019],[.056,1.194,.021],[.032,1.19,.012]],.00142,cable,19,13)
}
// Combed-back hair reaches the bun from underneath the kerchief. The
// tucked sections are deliberately cut away around the ears.
function tiedHair(b:Batch,cut:number){
  patch(b,49,18,flax,16,(u,t)=>{
    const a=(.5-u)*TAU,f=1-cos(a),nape=smooth(1.05,1.85,f)
    const end=1.182+.527*smooth(.135,.68,f)+.114*bell((f-.755)/.082)+.886*nape
    const h=.004+t*end,s=sin(h)
    const r=.14+.0013*cos(17*a-h*.67)
    const x=sin(a)*r*s,y=1.393+.155*cos(h),z=-.011+(r+.005)*s*cos(a)-.031*nape*t**5
    const shade=blend(cut?0xb7704c:0xd29b69,cut?0xe6a473:0xf0c692,
      .53+.16*cos(13*a-h)+.15*sin(a*21+h))
    return [x,y,z,shade,5*u-.093*h,.613+(1.466-y)*3.53]
  },true)

  for(const s of sides){
    lock(b,[
      [s*.072,1.47,.098,.018,.003],[s*.099,1.422,.092,.025,.006],
      [s*.118,1.383,.069,.022,.006],[s*.126,1.357,.04,.01,.004],
      [s*.121,1.336,.041,.001,.0004]
    ],0xf1c38d,[s*.9,.24,.4],s,16)
    lock(b,[
      [s*.095,1.423,.092,.002,.002],[s*.111,1.379,.082,.009,.003],
      [s*.116,1.354,.064,.004,.002],[s*.114,1.347,.053,.0005,.00025]
    ],flax,[s*.82,.22,.52],s+3,14,7)
    for(let j=0;j<4;j++){
      const k=j/3
      lock(b,[
        [s*.117,1.378-.038*k,-.026+.009*k,.017,.004],
        [s*(.114-.005*k),1.341-.052*k,-.059+.031*k,.022,.008],
        [s*(.087-.012*k),1.309-.052*k,-.108+.041*k,.021,.011],
        [s*.053,1.292-.037*k,-.127+.024*k,.018,.009],
        [.013+s*.016,1.278-.011*k,-.139,.009,.004]
      ],blend(0xe7b572,0xbd865c,k),[s*.88,-.28,-.42],j+6,16,10)
    }
  }
  // A fine pair of flyaways curls away from the edge of the kerchief.
  const side=cut?1:-1
  lock(b,[
    [.084*side,1.43,.103,.0014,.0008],[.096*side,1.427,.112,.004,.003],
    [.121*side,1.424,.122,.0057,.0034],[.144*side,1.409,.127,.0042,.0026],
    [.154*side,1.383,.127,.0027,.0016],[.15*side,1.363,.121,.00028,.00018]
  ],cut?0xf6bb89:0xf5d29d,[0,.08,1],12,23,9)
  lock(b,[
    [.093*side,1.428,.106,.0006,.0005],[.127*side,1.426,.122,.00155,.001],
    [.149*side,1.404,.125,.00022,.0001]
  ],0xe6b779,[0,.08,1],13,13,6)
  lock(b,[
    [.095*side,1.424,.11,.001,.0008],[.122*side,1.418,.121,.0024,.0017],
    [.145*side,1.393,.129,.0016,.0011],[.147*side,1.366,.123,.00017,.0001]
  ],0xffd198,[0,.08,1],14,14,6)
  if(cut)lock(b,[
    [-.094,1.44,.088,.0014,.001],[-.11,1.428,.107,.008,.003],
    [-.126,1.391,.113,.006,.0036],[-.117,1.354,.109,.0027,.0013],
    [-.12,1.338,.107,.0002,.00013]
  ],0xf5bc83,[0,.06,1],15,21,9)
}

// A turned, slightly off-centre coil of overlapping gold locks. Keeping the
// lower edge above the shoulder straps leaves room for the cook's pack.
function bun(b:Batch){
  const surface=(a:number,h:number,d:number):Pt=>{
    const roll=a+.75*cos(h)+.13*sin(2*h)
    const r=sin(h)*(1+d)
    return [.017+.062*r*sin(roll),1.276+.044*cos(h)+.005*r*sin(roll),
      -.168+.057*r*cos(roll)-.008*cos(h)]
  }
  patch(b,34,18,flax,16,(u,t)=>{
    const h=.005+t*(PI-.01),a=-TAU*u
    const [x,y,z]=surface(a,h,.019*cos(a*8))
    return [x,y,z,tint(0xd59f6a,.969+.07*cos(8*a)),u*4,.69+t*.41]
  },true)
  for(let j=0;j<8;j++){
    const axis=j*TAU/8
    patch(b,11,18,flax,16,(u,t)=>{
      const h=.064+t*(PI-.121),s=-sin(TAU*u),c=cos(TAU*u)
      const a=axis+s*.478
      const [x,y,z]=surface(a,h,(.045+.082*c)*sin(h))
      const hue=blend(0xd69e6e,0xf7d69c,.58+.29*c+.123*cos(j*3.7))
      return [x,y,z,hue,.26*s+.36*j,.613+(1.26-y)*3.51+.03*s]
    },true)
  }
  lock(b,[
    [-.061,1.292,-.113,.005,.003],[-.069,1.262,-.11,.0035,.002],
    [-.06,1.239,-.121,.0017,.001],[-.049,1.236,-.132,.0003,.0002]
  ],flax,[0,0,-1],15,17,7)
}

function kerchief(b:Batch,cut:number){
  const cloth=(a:number,t:number,d=0):Pt=>{
    const f=1-cos(a)
    const rear=smooth(.76,1.9,f)
    const hem=1.254+.453*smooth(.06,.97,f)+.449*rear+.033*sin(3*a)+.039*bell((a-.39)/.22)
    const h=.002+t*hem,draw=sin(h)
    const side=sin(a),drop=rear*smooth(.55,1,t)
    // Broad diagonal tension folds follow the two corners to the back
    // knot. A smaller ridge curls across the forehead above the hem.
    const pleat=bell((a-.346-.504*t)/.083)-.84*bell((a-.452-.513*t)/.073)
    const seam=bell((a+.635+.513*t)/.112)-.73*bell((a+.776+.49*t)/.078)
    const seam2=bell((abs(a)-1.292-.698*t)/.17)-.85*bell((abs(a)-1.486-.698*t)/.113)
    const tuck=bell((t-.937+.04*side)/.037)-.692*bell((t-.894+.04*side)/.04)
    const rr=.0051*(pleat+seam)+.0086*seam2+.0038*tuck
    const fold=rr*draw+d
    const snug=smooth(.519,1,t)*(1-smooth(.06,.653,f))
    const x=(.157+fold-.013*drop-.007*snug)*side*draw
    // Gather the seams into a smooth pole whose height is common to
    // every subdivision, even when the first raised fold lands off grid.
    const gathered=smooth(.006,.123,t)
    const y=1.393+(.168+fold*gathered)*cos(h)+.00156*side*draw+.000276*(1-gathered)
    const z=-.012+(.165+fold+.0016*snug)*draw*cos(a)-.029*drop
    return [x,y,z]
  }
  const start=b.count
  let rim=0
  patch(b,78,31,vermilion,17,(u,t)=>{
    if(!t)rim++
    const a=(.5-u)*TAU
    const [x,y,z]=cloth(a,t)
    const pleat=bell((a-.464-.504*t)/.069)+bell((a+.759+.49*t)/.091)
    const side=bell((abs(a)-1.496-.69*t)/.108)
    const rear=smooth(.95,1.74,1-cos(a))
    const shadow=.103*rear+.133*side+.149*pleat+.085*bell((t-.9+.04*sin(a))/.041)
    return [x,y,z,tint(vermilion,1.026-shadow*smooth(.1,.62,t)),u,t]
  },true)
  const pole=b.point(0,1.5612793,-.012,0,1,0,vermilion,17,.5,0)
  for(let i=0;i<rim-1;i++)b.face(start+i+1,start+i,pole)
  patch(b,78,7,vermilion,17,(u,v)=>{
    const a=(.5-u)*TAU
    const p=cloth(a,.975+.034*v,.0026*sin(v*PI)-.0013)
    return [...p,blend(0xe04a48,0xff7970,.71*sin(PI*v)),u,v*.035]
  },true)
  patch(b,78,4,0xb53740,17,(u,v)=>{
    const a=(.5-u)*TAU
    return cloth(a,1.009-.012*v,-.0013-.028*v)
  },true)
  for(const sign of sides){
    const line=track(19,t=>{
      const h=.227+.739*t
      const a=sign>0?.381+.516*h:-.714-.518*h
      return cloth(a,h,.00078)
    })
    piping(b,line,.00104,0xba4144,17,26,.23)
  }
  if(cut){
    // A fine stitched line follows the rolled rim. The little sprig is
    // embroidered on the cloth surface and keeps its folds in profile.
    for(const y of [.909,.935])piping(b,track(48,t=>cloth((t-.5)*4.73,y,.0015)),
      y===.909?.0012:.00074,0xffc2a4,17,58,.18)
    const at=(x:number,y:number,d=.0019)=>cloth(-.867+x*7.09,.804-y*3.78,d)
    piping(b,track(12,t=>at(.048*t-.024,.012*sin(3.1*t)-.007)),.0016,0xffcbab,17,13,.4)
    for(let j=0;j<5;j++){
      const a=TAU*j/5+.37
      patch(b,5,6,0xffefe6,17,(u,t)=>{
        const w=.006*(2*u-1)*sin(PI*(.004+.992*t))**.64
        const h=.015*t-.0025*bell((2*u-1)/.46)*t**4
        return [...at(sin(a)*h+cos(a)*w,cos(a)*h-sin(a)*w,.003),
          blend(0xffbea1,0xfff7e9,.14+.8*t)]
      })
    }
    jewel(b,at(0,0,.003),.0036,0xf7c364,3)
  }
}

function knot(b:Batch,cut:number,bind:(n:number)=>void){
  // The higher end kicks out sideways. The lower one is folded under
  // the knot and falls down the outer side of the bun.
  for(const sign of sides){
    const up=sign>0
    patch(b,14,17,vermilion,17,(u,t)=>{
      const s=sin(TAU*u),c=cos(TAU*u),v=sin(PI*t)
      const width=(.015*(1-t)+.021*v**.79+.00035)*s
      const tuck=.007*bell((s-.12)/.42)*v
      const wave=.006*abs(s)*v+.0045*c*(1-.94*t)
      const x=.011+sign*(up?(cut?.088:.108)*t+.31*width:.097*t+.873*width)
      const y=up?1.311+(cut?.057:.033)*t+.009*v-width:1.322-.089*t-.42*width+.019*v
      const z=up?-.202-.019*v+.017*t+wave-tuck:-.203-.022*v+.013*t-wave+tuck
      const dye=blend(0xaa3241,vermilion,.43+.34*cos(PI*s)+.22*t)
      return [x,y,z,dye,.33*s,t]
    },true)
  }
  bind(3)
  sweep(b,[
    [.003,1.293,-.19,.007,.006],[.005,1.305,-.199,.025,.019],
    [.01,1.324,-.199,.024,.019],[.014,1.332,-.19,.019,.013],[.015,1.334,-.18,.005,.004]
  ],vermilion,17,15,12,[0,0,-1],(s,c,t,x,y,z)=>{
    const groove=bell((s+.28-.45*t)/.197)
    return [x,y,z+.003*groove,tint(vermilion,.982-.134*groove+.043*c),s*.5,t]
  })
}

export function dutyHair(b:Batch,role:number,bind:(n:number)=>void,cut:number){
  const start=b.indexCount
  if(role===2){
    bob(b,cut)
    clip(b,cut)
    shades(b)
    intercom(b)
  }else if(role===3){
    tiedHair(b,cut)
    bun(b)
    kerchief(b,cut)
    bind(2)
    knot(b,cut,bind)
  }
  bind(2)
  alignHairFaces(b,start)
}

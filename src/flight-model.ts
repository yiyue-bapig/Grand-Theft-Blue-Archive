import * as T from 'three'
import type {City} from './city'
import {Build,GeometrySet,K} from './geometry'
import {PI,TAU,cos,sin,type Pt} from './math'
import {curve,shell as loft,skin,sweep,turn} from './rides-forms'

// All positions are relative to the skids, +Z towards the nose.
const width=.824
const seat:Pt=[-.416,.456,.43]
export const pilot:Pt=[seat[0]*width,seat[1],seat[2]]
const seats:Pt[]=[[.416,.456,.43],[-.416,.456,-.492],[.416,.456,-.492]]
export const riders:Pt[]=seats.map(([x,y,z])=>[x*width,y,z])
const navy=0x203652,blue=0x2370b5,teal=0x4cceda,white=0xf2f6ed
const brass=0xffb644,alloy=0x889fb4,tyre=0x283141
const sides=[-1,1]
export function flightMesh(city:City,title:string,draw:(g:Build)=>void,material:T.Material=city.studio.scenery){
  const set=new GeometrySet(city.space,city.studio.atlas,true)
  draw(new Build(set))
  const m=new T.Mesh(set.get(0,0,0).finish(),material)
  m.name=title
  return m
}
const stations=[
  [-1.885,.166,1.03,1.12,1.39],[-1.553,.497,.695,1.013,1.75],[-1.091,.871,.441,.908,1.959],
  [-.76,1.066,.38,.866,2.053],[.111,1.088,.356,.883,2.071],[.964,.976,.398,.926,1.989],
  [1.566,.693,.489,.932,1.659],[1.987,.315,.656,.882,1.185],[2.121,.031,.825,.881,.932]
]
// Monotone cubic interpolation preserves station widths, keeps the four
// seats within the pressure shell and avoids pushing the curved nose out
// beyond the traffic probes. Radial tangents cross each longitudinal rib
// for a continuous normal on both the painted hull and the canopy.
function station(q:number){
  const i=Math.min(stations.length-2,Math.floor(q)),t=q-i
  const a=stations[i],b=stations[i+1],dz=b[0]-a[0]
  return a.map((x,j)=>{
    if(!j)return x+t*dz
    const slope=(i:number)=>{
      const l=stations[i-1],c=stations[i],r=stations[i+1]
      if(!l||!r)return b[j]-a[j]
      const g=(c[j]-l[j])/(c[0]-l[0]),h=(r[j]-c[j])/(r[0]-c[0])
      return g*h>0?2*g*h*dz/(g+h):0
    }
    return x+(b[j]-x)*t*t*(3-2*t)+t*(1-t)*((1-t)*slope(i)-t*slope(i+1))
  })
}
function shell(row:number[],t:number,offset=0):Pt{
  const [z,r,lo,mid,hi]=row
  return [cos(t)*(r+offset),mid+sin(t)*((sin(t)>0?hi-mid:mid-lo)+offset),z]
}
function panels(g:Build,glass:boolean,door=false){
  const steps=16,parts=4
  const rows=Array.from({length:(stations.length-1)*parts+1},(_,i)=>station(i/parts))
  const points=rows.map(row=>Array.from({length:steps*2},(_,j)=>shell(row,j*PI/steps)))
  const normals=points.map((cols,i)=>cols.map((_,j):Pt=>{
    const p=points[i-1]?.[j]??cols[j],q=points[i+1]?.[j]??cols[j]
    const a=cols[(j+cols.length-1)%cols.length],b=cols[(j+1)%cols.length]
    const tx=b[0]-a[0],ty=b[1]-a[1],dz=q[2]-p[2]
    return new T.Vector3(ty*dz,-tx*dz,tx*(q[1]-p[1])-ty*(q[0]-p[0])).normalize().toArray() as Pt
  }))
  for(let i=0;i<rows.length-1;i++){
    const window=i>=2*parts&&i<7*parts
    for(let j=0;j<steps*2;j++){
      if((i>=4*parts&&i<5*parts&&j>=11&&j<20)!==door)continue
      const upper=j<steps
      if((window&&upper)!==glass)continue
      const k=(j+1)%(steps*2)
      const edge=Math.min(j-steps,steps*2-j-1)
      const c=upper?window?0x377592:white:edge===0?brass:edge<steps*.24?blue:edge<steps*.34?white:navy
      const u=rows[i][0],v=rows[i+1][0],x=PI*j/steps,y=PI*(j+1)/steps
      g.quad(points[i][j],points[i][k],points[i+1][k],points[i+1][j],c,upper&&window?K.darkGlass:K.enamel,
        [[u,x],[u,y],[v,y],[v,x]],[normals[i][j],normals[i][k],normals[i+1][k],normals[i+1][j]])
    }
  }
  if(!glass&&!door)for(const i of [0,rows.length-1]){
    const ring=points[i]
    for(let j=0;j<ring.length;j++){
      const p=ring[j],q=ring[(j+1)%ring.length]
      g.tri([0,rows[i][3],rows[i][0]],p,q,i?blue:navy,K.enamel)
    }
  }
}

function seams(g:Build){
  const n=16
  for(const i of [2,3,4,5,7]){
    const arch=Array.from({length:n+1},(_,j)=>shell(stations[i],j*PI/n))
    sweep(g,arch,i===4?.049:i===3?.023:.032,i===5?navy:white,K.enamel,7,.028,false,[0,0,1])
  }
  const track=(angle:number,d:number)=>Array.from({length:25},(_,i)=>shell(station(2+i/4),angle,d))
  sweep(g,track(PI/2,0),.029,white,K.enamel,7)
  for(const a of [0,PI]){
    const s=a? -1:1
    const tracks=(path:Pt[])=>s<0?[path.slice(0,9),path.slice(12)]:[path]
    for(const line of tracks(track(a,0)))sweep(g,line,.034,white,K.enamel,7,.028,false,[0,1,0])
    for(const line of tracks(track(a+.042*s,.003)))sweep(g,line,.009,navy,K.rubber,5,.009,false,[0,1,0])
    // Fine dark reveals below the sill and small inset handles on the
    // two passenger doors. Latches follow the local sweep of the hull.
    for(const i of [2,4,5]){
      const panel=Array.from({length:9},(_,j)=>shell(stations[i],a-j*PI/32*s,.002))
      sweep(g,panel,.007,navy,K.rubber,4,.009,false,[0,0,1])
    }
    for(const t of [2.47,4.24]){
      if(s<0&&t>4)continue
      const at=(v:number,d:number)=>shell(station(v),a-.206*s,d)
      g.rod(at(t-.091,.01),at(t+.092,.01),.021,navy,K.rubber,6)
      g.rod(at(t-.086,.022),at(t+.087,.022),.013,white,K.enamel,7)
    }
    for(let i=0;i<16;i++){
      const p=shell(station(2.137+i*.238),a-.709*s,.006)
      g.oval(...p,.008,.009,.009,alloy,K.panel,5,3)
    }
    for(const i of [2,4]){
      for(const h of [.13,.508]){
        const row=stations[i]
        const x=s*(row[1]*cos(Math.asin((h+.054)/(row[4]-row[3])))+.007)
        g.bevel(x,row[3]+h,row[0],.028,.108,.091,navy,K.enamel,.009)
        g.post(x+s*.011,row[3]+h,row[0],.016,.114,alloy,7,K.car)
      }
    }
    // A short wiper parked along the bottom of the windscreen. Leave
    // the forward first-person sightline unobstructed.
    const wiper=Array.from({length:7},(_,j)=>shell(station(5.44+.233*j),a+s*(.217+.023*j),.022))
    sweep(g,wiper,.009,tyre,K.rubber,5)
    g.rod(wiper[2],shell(station(6.46),a,.016),.013,alloy,K.panel,6)
  }
}

function cabin(g:Build){
  panels(g,false)
  seams(g)
  // Ivory upper fairing and two recessed, ribbed air intakes.
  loft(g,[[0,1.794,-.117,1.43,2.096,.659],[0,1.947,-.142,1.608,2.387,.62],
    [0,2.069,-.186,1.523,2.218,.68],[0,2.127,-.157,1.414,1.993,.64],
    [0,2.179,-.093,1.009,1.499,.733],[0,2.207,-.042,.715,1.219,.772]],
    [[navy,K.panel],[white,K.enamel],[white,K.enamel],[teal,K.enamel],[white,K.enamel]],24)
  for(const s of sides){
    const x=s*.431
    turn(g,'z',[x,2.124,0],[[-1.326,.006],[-1.322,.132],[-1.304,.146],[-1.164,.182],
      [-.822,.215],[.29,.234],[.319,.234],[.414,.227],[.442,.214],[.435,.182],[.412,.168],[.411,.003]],
      [[navy,K.panel],[alloy,K.panel],[white,K.enamel],[blue,K.enamel],[blue,K.enamel],[white,K.enamel],
        [blue,K.enamel],[white,K.enamel],[alloy,K.panel],[navy,K.panel],[tyre,K.rubber]],17)
    for(let i=-3;i<=3;i++)g.bevel(x,2.117+i*.045,.424,.317-.014*i*i,.013,.029,alloy,K.panel,.005)
    for(let j=0;j<6;j++)g.bevel(x+s*.208,2.113,-.739+j*.096,.025,.117,.041,navy,K.panel,.008)
    turn(g,'z',[x,2.124,0],[[-1.373,.008],[-1.373,.086],[-1.396,.094],[-1.394,.109],[-1.302,.116]],
      [[tyre,K.rubber],[navy,K.car],[alloy,K.car],[alloy,K.panel]],14)
    // Bent runners, narrow anti-slip steps and braces.
    const runner:Pt[]=[[s*.795,.066,-1.376],[s*.795,.064,-.94],[s*.795,.063,.792],
      [s*.795,.067,1.127],[s*.795,.102,1.329],[s*.795,.183,1.489]]
    sweep(g,curve(runner,22),.057,tyre,K.rubber,9)
    g.oval(...runner[0],.057,.057,.024,alloy,K.panel,7,4)
    g.oval(...runner.at(-1)!, .059,.056,.037,brass,K.gold,7,4)
    for(const z of [-.76,.64]){
      g.rod([s*.795,.051,z],[s*.44,.514,z+.061],.057,alloy,K.panel)
      g.rod([s*.783,.147,z],[s*1.119,.236,z],.029,alloy,K.panel)
      g.tube([s*.795,.066,z-.072],[s*.795,.066,z+.074],.063,.063,alloy,9,K.panel)
      g.rod([s*.746,.114,z],[s*1.115,.209,z],.018,navy,K.panel)
    }
    g.bevel(s*1.115,.19,-.06,.173,.058,1.674,blue,K.enamel)
    g.box(s*1.187,.236,-.06,.023,.018,1.667,brass,K.gold)
    g.oval(s*1.058,.868,.068,.071,.061,.124,s>0?0xf97866:0x56ffdf,K.lamp,6,4)
    g.oval(s*.299,.812,1.892,.112,.073,.082,0xffebbd,K.lamp,7,4)
    for(let i=0;i<9;i++)g.box(s*1.114,.245,-.706+i*.16,.13,.013,.041,navy,K.rubber)
  }
  mast(g)
  cabinFurnishings(g)
}
function tailBoom(g:Build){
  // Swept tail boom with a split stabiliser and a small signal lamp.
  g.tube([0,1.206,-1.249],[0,1.631,-4.042],.391,.11,white,16,K.enamel)
  g.tube([0,1.073,-1.593],[0,1.583,-3.978],.25,.079,blue,14,K.enamel)
  for(const z of [-3.42,-3.25]){
    const t=(z+1.249)/-2.793,y=1.206+.425*t
    g.tube([0,y,z],[0,y+.012,z-.073],.406-.28*t,.398-.28*t,brass,8,K.gold)
  }
  g.beam([0,1.166,-3.85],[0,2.24,-4.281],.125,.273,blue,K.enamel)
  g.oval(0,2.24,-4.281,.082,.05,.114,0xff7c59,K.lamp,6,3)
  for(const s of sides){
    g.beam([0,1.536,-3.41],[s*.92,1.598,-3.579],.246,.067,white,K.enamel)
    g.bevel(s*.917,1.502,-3.59,.04,.229,.346,teal,K.enamel,.018)
    g.beam([0,1.545,-3.321],[s*.913,1.617,-3.485],.042,.048,brass,K.gold)
    g.rod([s*.15,1.584,-3.192],[s*.807,1.574,-3.556],.021,blue,K.enamel)
    g.rod([s*.044,1.511,-3.864],[s*.044,2.138,-4.098],.029,teal,K.enamel)
    g.rod([s*.048,1.51,-4.109],[s*.048,2.197,-4.378],.02,white,K.enamel)
  }
}
function mast(g:Build){
  g.post(0,2.134,0,.189,.256,navy,8,K.panel,.119)
  g.post(0,2.356,0,.142,.173,alloy,8,K.panel)
  g.post(0,2.447,0,.207,.122,blue,8,K.enamel)
}

function cabinFurnishings(g:Build){
  // Four seat shells, curved cushions, padded armrests and a footwell
  // share the player and passenger anchor points used in FlightView.
  const pad:[number,number]=[0x396283,K.cloth],welt:[number,number]=[teal,K.cloth]
  g.bevel(0,.389,0,1.648,.126,2.111,0x33465b,K.panel,.047)
  for(const [x,,z]of [seat,...seats]){
    const seat=g.at(x,0,z)
    seat.bevel(0,.503,0,.574,.058,.421,navy,K.panel,.013)
    loft(seat,[[0,.537,0,.536,.453,.458],[0,.591,.002,.606,.509,.512],
      [0,.62,0,.605,.507,.498],[0,.662,0,.584,.493,.486],[0,.681,0,.495,.411,.55]],
      [pad,welt,pad,[0x557d98,K.cloth]],16)
    loft(seat,[[0,.557,-.227,.523,.127,.491],[0,.694,-.239,.603,.172,.411],
      [0,.929,-.257,.594,.143,.48],[0,1.249,-.293,.563,.153,.547],
      [0,1.273,-.296,.432,.127,.532]], [pad,[0x324d69,K.cloth],pad,welt],14)
    seat.bevel(0,1.277,-.304,.342,.142,.141,0x86a4be,K.cloth,.043)
    const inward=x>0?-1:1
    for(const s of sides){
      seat.post(s*.094,1.204,-.302,.009,.122,alloy,6,K.panel)
      seat.beam([s*.268,.702,-.155],[s*.229,1.243,-.211],.019,.028,teal,K.cloth)
      seat.bevel(s*.273,.628,-.057,.059,.107,.271,0x314d65,K.cloth,.013)
    }
    seat.beam([inward*.219,.527,.01],[inward*.248,.738,-.016],.024,.027,tyre,K.rubber)
    seat.bevel(inward*.246,.726,-.019,.043,.041,.059,0xf17d4b,K.enamel,.01)
    for(let i=-2;i<=2;i++)seat.bevel(.062*i,.515,.347,.047,.007,.149,tyre,K.rubber,.003)
  }
  // Instrument panel is recessed below the pilot's eye. A broad overhang
  // shields the dials without occluding the central sight line.
  const dash=g.at(0,0,1.214)
  loft(dash,[[0,.509,-.041,.912,.198,.532],[0,.667,-.003,1.188,.314,.541],
    [0,.841,.029,1.266,.407,.463],[0,.979,.024,1.273,.395,.496],
    [0,1.042,.027,1.168,.323,.562]],
    [[0x344554,K.panel],[navy,K.panel],[0x334c6c,K.panel],[alloy,K.panel]],20)
  dash.bevel(-.183,.939,.032,.941,.202,.197,0x23384f,K.panel,.043)
  dash.bevel(-.198,1.124,.028,.942,.039,.243,0x3b5674,K.panel,.017)
  dash.bevel(-.182,.988,-.061,.853,.139,.019,0x0b2134,K.panel,.007)
  for(let j=0;j<5;j++){
    const x=-.499+j*.15
    const dial=dash.at(x,1.057,-.069)
    turn(dial,'z',[0,0,0],[[.012,.053],[.001,.059],[-.012,.059],[-.017,.052],[-.014,.047],[-.014,.001]],
      [[alloy,K.panel],[alloy,K.panel],[0xcedfe1,K.car],[navy,K.panel],[0x11273d,K.rubber]],16)
    for(let i=0;i<=12;i++){
      const a=i*.379-2.274,t=i%3?.039:.035
      dial.rod([t*sin(a),t*cos(a),-.015],[.045*sin(a),.045*cos(a),-.015],.00145,i>10?brass:white,K.lamp,4)
    }
    if(j!==1){
      const a=2.1*sin(.763+j*1.32)
      dial.tri([-.004,0,-.019],[.004,0,-.019],[.035*sin(a),.035*cos(a),-.019],j%2?brass:teal,K.lamp)
      dial.tube([0,0,-.014],[0,0,-.021],.007,.006,alloy,7,K.car)
    }
  }
  // A pictographic attitude display and backlit switch strip, without
  // lettering or additional texture resources.
  dash.bevel(.434,.859,-.128,.261,.145,.092,navy,K.rubber,.014)
  dash.bevel(.434,.896,-.179,.223,.087,.011,0x42b9cf,K.lamp,.005)
  dash.bevel(.434,.873,-.18,.224,.046,.012,0xac7648,K.enamel,.005)
  for(const s of sides){
    dash.rod([.434+s*.086,.921,-.191],[.434+s*.013,.921,-.191],.003,white,K.lamp,5)
    dash.rod([.434+s*.015,.921,-.191],[.434,.908,-.191],.003,white,K.lamp,5)
    for(let j=0;j<3;j++)dash.box(.434+s*.006,.947+.012*j,-.189,.016,.002,.005,white,K.lamp)
  }
  for(let j=0;j<8;j++){
    const b=dash.at(-.208+j*.066,.837,-.176)
    b.bevel(0,0,0,.045,.092,.026,navy,K.panel,.008)
    b.bevel(0,.067,-.016,.023,.009,.013,j<3?teal:j===5?brass:alloy,K.lamp,.003)
    b.beam([0,.024,-.013],[0,j%3?.048:.01,-.031],.018,.024,white,K.car)
  }
  g.rod([seat[0],.736,1.126],[seat[0]+.006,1.041,.823],.037,alloy,K.panel)
  g.tube([seat[0],.992,.869],[seat[0]+.006,1.044,.817],.055,.049,tyre,10,K.rubber)
  // Short shades and ceiling lamp above the four seats.
  for(const s of sides){
    g.bevel(s*.374,1.778,.959,.489,.039,.243,navy,K.panel,.013)
    g.bevel(s*.374,1.773,.969,.392,.021,.179,alloy,K.panel,.007)
  }
  g.bevel(0,1.75,-.191,.314,.064,.543,navy,K.panel,.019)
  g.bevel(0,1.747,-.314,.23,.024,.193,0xffe8ac,K.lamp,.01)
  g.bevel(0,1.748,-.044,.187,.021,.123,tyre,K.rubber,.009)
  for(let i=-2;i<=2;i++)g.bevel(i*.036,1.738,-.044,.017,.021,.082,alloy,K.panel,.004)
}

function controls(g:Build){
  // Palm targets follow the same rounded yoke and pivot as the player rig.
  g.tube([0,0,.044],[0,0,-.023],.068,.057,navy,12,K.car)
  g.tube([0,0,-.02],[0,0,-.031],.041,.033,brass,12,K.gold)
  for(const s of sides){
    const contour:Pt[]=[[.041*s,0,0],[.121*s,-.031,.014],[.219*s,-.047,.019],[.246*s,-.009,0],
      [.247*s,.074,0],[.227*s,.118,.004]]
    sweep(g,curve(contour,13),t=>t>.58?.023:.017,tyre,K.rubber,8)
    g.tube([.246*s,.012,0],[.247*s,.031,0],.026,.026,alloy,8,K.car)
    g.oval(s*.227,.122,.006,.023,.016,.023,s>0?brass:teal,K.enamel,8,4)
  }
}

function rotors(g:Build,tail:boolean){
  if(tail){
    g.tube([-.131,0,0],[.261,0,0],.066,.055,alloy,9,K.panel)
    g.tube([.201,0,0],[.284,0,0],.082,.071,blue,10,K.enamel)
    g.tube([.282,0,0],[.304,0,0],.044,.036,brass,9,K.gold)
    for(const s of sides){
      const row=(u:number,y:number,w:number):Pt[]=>[[.247,s*y,s*(u-w)],[.232,s*y,s*u],[.245,s*y,s*(u+w)],[.258,s*y,s*u]]
      const profile=[row(0,.046,.032),row(.009,.181,.046),row(.028,.384,.038),row(.043,.417,.037),row(.068,.446,.024)]
      skin(g,profile,i=>[i===3?brass:i===2?white:navy,K.enamel])
      const tip=profile.at(-1)!
      g.quad(tip[0],tip[1],tip[2],tip[3],brass,K.gold)
    }
    return
  }
  turn(g,'y',[0,0,0],[[-.084,.137],[-.054,.204],[-.025,.217],[.034,.216],[.053,.184],[.061,.165],
    [.088,.149],[.102,.092],[.103,.008]],[[navy,K.panel],[alloy,K.panel],[alloy,K.panel],[navy,K.panel],
    [brass,K.gold],[brass,K.gold],[blue,K.enamel],[white,K.enamel]],16)
  for(let j=0;j<4;j++){
    const b=g.at(0,0,0,j*PI*.5)
    b.rod([0,.003,0],[.012,.001,.67],.042,navy,K.panel)
    b.tube([0,0,.231],[0,0,.406],.061,.074,alloy,10,K.panel)
    b.post(0,-.055,.39,.037,.132,white,8,K.enamel)
    b.rod([.116,-.118,.097],[.044,-.011,.36],.012,alloy,K.panel)
    const tip=(x:number,y:number,z:number,w:number):Pt[]=>[
      [x-w,y-.012,z],[x-.55*w,y-.022,z],[x+.67*w,y-.006,z],[x+w,y+.009,z],
      [x+.47*w,y+.014,z],[x-.44*w,y+.013,z]]
    const blade=[tip(.009,0,.529,.034),tip(.011,0,.648,.076),tip(.021,0,.79,.089),
      tip(.072,.009,2.724,.078),tip(.081,.011,2.819,.075),tip(.089,.022,2.923,.074),
      tip(.123,.042,3.044,.072),tip(.156,.062,3.139,.048)]
    skin(b,blade,i=>[i>4?brass:i===3?white:i===1?blue:navy,K.enamel])
    const cap=blade.at(-1)!
    for(let i=1;i<5;i++)b.tri(cap[0],cap[i],cap[i+1],brass,K.gold)
  }
}

// The windscreen is transparent from the pilot's seat. Outside, a soft
// sky reflection follows the normal of each glass panel, using the same
// sky colours and reflection slider as the rest of the campus.
function canopy(city:City){
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...city.studio.u},
    vertexShader:`
      varying vec3 worldPos,worldN;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        worldN=mat3(modelMatrix)*normal;
        worldPos=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 horizon,zenith,sunDir;
      uniform float artMirror,cloudCover,night;
      varying vec3 worldPos,worldN;
      void main(){
        vec3 n=normalize(worldN),eye=normalize(cameraPosition-worldPos);
        float nv=dot(n,eye);
        float back=1.-smoothstep(-.06,.03,nv);
        float edge=pow(1.-abs(clamp(nv,-1.,1.)),3.);
        vec3 refl=reflect(-eye,n);
        vec3 sky=mix(horizon,zenith,sqrt(max(0.,refl.y)));
        float sun=pow(max(0.,dot(refl,sunDir)),192.)*(1.-night)*(1.-cloudCover*.85);
        float mirror=clamp(artMirror*1.54,0.,1.);
        vec3 base=vec3(.092,.237,.32)*(1.-.7*night);
        vec3 colour=mix(base,sky,.57*mirror)+vec3(.83,.76,.54)*sun*mirror;
        float opacity=mix(.224+mirror*(.36*edge+.184*sun),.048,back);
        gl_FragColor=vec4(colour,opacity);
      }`
  })
  glass.forceSinglePass=true
  return glass
}
export function shuttle(city:City){
  const root=new T.Group()
  root.name='云舟 · 校园直升机'
  const body=flightMesh(city,'机身与滑橇',g=>cabin(g))
  // Keep the skids, glazing, seat centres and panel lines on one narrow
  // cross-section. Stretch only the tapered boom behind its root collar.
  const boom=flightMesh(city,'尾梁与安定面',tailBoom)
  boom.scale.z=1.22;boom.position.z=.275;boom.castShadow=true
  body.scale.x=width
  const main=flightMesh(city,'主旋翼',g=>rotors(g,false))
  const tail=flightMesh(city,'尾桨',g=>rotors(g,true))
  body.castShadow=main.castShadow=tail.castShadow=true
  main.position.y=2.517
  tail.position.set(0,1.653,-4.013*1.22+.275)
  root.add(body,main,tail,boom)
  const angles=new T.Euler()
  const windscreen=flightMesh(city,'环形风挡',g=>panels(g,true),canopy(city))
  windscreen.scale.x=width
  const hinge=new T.Group()
  hinge.name='驾驶舱前铰链'
  hinge.position.set(-stations[5][1]*width,.926,stations[5][0])
  const door=flightMesh(city,'驾驶舱门',g=>{
    panels(g,false,true)
    const rib=(a:number)=>Array.from({length:9},(_,j)=>shell(station(4+j/8),a,.004))
    sweep(g,rib(PI),.033,white,K.enamel,7,.027,false,[0,1,0])
    for(const a of [11,20])sweep(g,rib(a*PI/16),.012,navy,K.rubber,6)
    for(const i of [4,5])sweep(g,Array.from({length:10},(_,j)=>shell(stations[i],(11+j)*PI/16,.005)),.019,white,K.enamel,7)
    const grab=(v:number,d:number)=>shell(station(v),PI+.206,d)
    g.rod(grab(4.14,.02),grab(4.34,.02),.022,tyre,K.rubber,7)
    g.rod(grab(4.15,.036),grab(4.33,.036),.014,brass,K.gold,8)
    // Recessed inside handle.
    g.rod(grab(4.22,-.054),grab(4.49,-.054),.018,alloy,K.panel,7)
  })
  const pane=flightMesh(city,'驾驶舱门玻璃',g=>panels(g,true,true),windscreen.material)
  door.castShadow=true
  for(const m of [door,pane]){
    m.position.copy(hinge.position).negate();m.scale.x=width
    hinge.add(m)
  }
  root.add(hinge)
  const yoke=flightMesh(city,'驾驶盘',controls)
  yoke.position.set(pilot[0]+.006,pilot[1]+.585,pilot[2]+.393)
  yoke.rotation.set(.092,0,0,'XZY')
  const needle=flightMesh(city,'动力指针',g=>{
    g.tri([-.004,0,0],[.004,0,0],[0,.039,0],brass,K.lamp)
    g.tube([0,0,.005],[0,0,-.005],.008,.006,white,8,K.enamel)
  })
  needle.position.set(-.349*width,1.057,1.126)
  const arc=new T.MeshBasicMaterial({side:T.DoubleSide,color:0xa8e2fb,transparent:true,opacity:.115,depthWrite:false})
  arc.forceSinglePass=true
  const blur=flightMesh(city,'桨尖光轨',g=>{
    for(let i=0;i<4;i++)for(let j=0;j<8;j++){
      const a=i*PI*.5+j*.107,b=a+.108
      const at=(v:number,r:number):Pt=>[r*sin(v),.019,r*cos(v)]
      g.quad(at(a,3.154),at(b,3.154),at(b,1.92+j*.145),at(a,1.92+j*.145),white)
    }
  },arc)
  main.add(blur)
  root.add(windscreen,yoke,needle)
  const charred=new T.MeshStandardMaterial({color:0x383537,metalness:.25,roughness:.91})
  let burned=false
  return {root,broken:(value:boolean)=>{
    if(value===burned)return
    burned=value
    body.material=boom.material=main.material=tail.material=door.material=value?charred:city.studio.scenery
    windscreen.visible=pane.visible=!value
    main.rotation.z=value?.31:0;main.scale.x=value?.65:1
    boom.rotation.x=value?-.23:0
    tail.position.y=value?.64:1.653
    tail.visible=!value
  },door:(open:number)=>{hinge.rotation.y=1.26*open},spin:(time:number,burn=0,rpm=1)=>{
    blur.visible=!burned&&rpm>.48
    arc.opacity=.115*Math.max(0,(rpm-.48)/.52)
    main.rotation.y=burned?.71:time*16.79
    tail.rotation.x=-time*32.4
    angles.setFromQuaternion(root.quaternion,'YXZ')
    yoke.rotation.z=-.719*angles.z
    needle.rotation.z=2.23-4.46*Math.min(1,Math.max(0,burn))
  }}
}

export function pad(city:City){
  return flightMesh(city,'校园停机坪',g=>{
    const at=(i:number,r:number):Pt=>[r*sin(TAU*i/48),.003,r*cos(TAU*i/48)]
    g.post(0,-.021,0,2.414,.021,blue,48,K.enamel)
    for(let i=0;i<48;i++){
      g.quad(at(i,2.335),at(i+1,2.335),at(i+1,2.212),at(i,2.212),white,K.enamel)
      if(i%3===0)g.quad(at(i,2.08),at(i+1,2.08),at(i+1,1.904),at(i,1.904),goldAccent(i),K.lamp)
    }
    for(const s of sides)g.flat(s*.692,.008,0,.305,2.347,white,K.enamel)
    g.flat(0,.008,0,1.105,.321,white,K.enamel)
    for(const s of sides)for(const z of [-1.854,1.854]){
      g.post(s*1.854,-.024,z,.123,.084,navy,8,K.rubber)
      g.post(s*1.854,.046,z,.098,.034,z<0?brass:teal,8,K.lamp)
    }
  })
}
const goldAccent=(i:number)=>i%12===0?brass:teal

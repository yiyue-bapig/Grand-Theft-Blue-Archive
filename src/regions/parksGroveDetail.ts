import {K,type Build} from '../geometry'
import {lite,compact} from '../build-mode'
import {PI,TAU,sin,cos,abs,hypot,mix,tint,blend,random,type Pt,type XZ} from '../math'
import {frond} from './parksLeaves'

const sides=[-1,1]

// The outer sheath splits at the first internodes. Sample the established
// bending axis and taper, including the leaning culms on the high terraces.
export function culmFoot(g:Build,point:(t:number)=>Pt,radius:(t:number)=>number,h:number,a:number,col:number){
  const d=g.detail(2),near=g.detail(3)
  const skin=(y:number,angle:number,s:number):Pt=>{
    const t=y/h,r=s*radius(t),p=point(t)
    return [p[0]+r*cos(angle),p[1],p[2]+r*sin(angle)]
  }
  const seed=point(0)
  const rnd=random(Math.floor(1376*seed[0]+23487*seed[2]))
  const count=compact?1:lite?seed[1]>.2?1:2:3
  for(let j=0;j<count;j++){
    const b=a+j*2.39996,r=.183+.136*rnd()
    const low=j===2?.197:-.048
    const p=(t:number,angle:number,flare=0)=>skin(low+r*t,b+angle+.34*t,1.082+.054*(1-t)+flare)
    const c=blend(0x795531,0xcfa85e,.113+.697*rnd()),shade=tint(c,.59)
    const heel=p(0,0,.31),rib=p(.67,.17,.16),tip=p(1.29,.362,.489)
    const crown=blend(c,0xced982,.49)
    for(const s of sides){
      const corner=p(0,s*1.24,.142),fold=p(.61,s*.931),ear=p(.942,s*.503,.12)
      d.quad(heel,corner,fold,rib,c,K.bark,undefined,undefined,[shade,shade,c,tint(c,1.14)])
      d.quad(rib,fold,ear,tip,c,K.bark,undefined,undefined,[c,shade,crown,crown])
      if(!lite)near.tri(rib,ear,p(.973,s*.141,.296),crown,K.bark)
    }
  }
  if(lite)return
  // Flared rhizomes over the last few centimetres, with the toes buried.
  for(let j=0;j<4;j++){
    const b=a+j*PI*.5+.381*rnd()
    const start=skin(.168,b,.873),knee=skin(.062,b+.189,1.528),toe=skin(-.017,b+.267,1.943+.35*rnd())
    for(const s of sides){
      const edge=skin(-.013,b+.412*s,1.341)
      near.tri(start,knee,edge,col,K.bark,undefined,undefined,[col,tint(col,.818),tint(col,.436)])
      near.tri(toe,knee,edge,col,K.bark,undefined,undefined,[0x514739,tint(col,.821),tint(col,.528)])
    }
  }
}

// Long secondary sprays just below the high crown leave a darker middle
// ground against which the lighter path-side leaves remain legible.
export function lowerSpray(g:Build,p:Pt,a:number,hue:number){
  const d=g.detail(2)
  const length=.862+.182*sin(p[0]*2.781+p[2])
  const at=(t:number):Pt=>[p[0]+length*cos(a+.174*t)*t,p[1]+length*(.711*t-.524*t*t),
    p[2]+length*sin(a+.174*t)*t]
  if(lite)d.tube(p,at(1),.022,.008,tint(hue,.84),4,K.bamboo,false)
  else{
    d.tube(p,at(.5),.022,.014,tint(hue,.84),4,K.bamboo,false)
    d.tube(at(.5),at(1),.015,.007,hue,4,K.bamboo,false)
  }
  frond(d,at(.982),a,-.271,.394,.749,.862,'lance',hue)
  for(const s of sides){
    if(lite&&s===1)continue
    const root:Pt=lite?[mix(p[0],at(1)[0],.475),mix(p[1],at(1)[1],.475),mix(p[2],at(1)[2],.475)]:at(s>0?.622:.371)
    const b=a+s*.967
    const tip:Pt=[root[0]+.343*cos(b),root[1]+s*.12,root[2]+.343*sin(b)]
    d.rod(root,tip,.009,hue,K.bamboo,3)
    frond(d,tip,b,s*.23,-s*.763,.55,.624,'lance',tint(hue,1.08))
    if(lite)continue
    for(let j=0;j<4;j++){
      const v=.274+.269*j,dir=b+(j%2?-.53:.481)
      const len=.26+.173*cos(j*2.17+a)
      const q=(t:number,u:number,y:number):Pt=>[mix(root[0],tip[0],v)+t*len*cos(dir)-u*sin(dir),
        mix(root[1],tip[1],v)+y,mix(root[2],tip[2],v)+t*len*sin(dir)+u*cos(dir)]
      const ridge=q(.421,0,.057),c=blend(hue,0xb5cc51,.337)
      for(const u of sides){
        const edge=q(.451,u*.031,.023)
        d.tri(q(0,0,0),ridge,edge,hue,K.bamboo)
        d.tri(edge,ridge,q(1,0,-.154*len),hue,K.bamboo,undefined,undefined,[hue,tint(c,1.17),c])
      }
    }
  }
}

// An overlapping split-bamboo coping drains to both sides of the moon
// screen. The hollow tile ends and ties sit just above the old lintel.
export function screenCap(g:Build){
  const d=g.detail(1),fine=g.detail(2)
  const cedar=0x6d432f,jade=0x326357,bronze=0xca9650
  const n=lite?12:20
  g.box(0,3.356,0,4.27,.126,.165,0x775039,K.wood)
  const profile=(x:number,z:number):Pt=>[x,3.515+.036*(x/2.16)**4-.431*abs(z),z]
  for(const s of sides){
    const z=s*.245
    for(let i=0;i<n;i++){
      const a=(i/n-.5)*4.416,b=((i+1)/n-.5)*4.416
      const p=profile(a,z),q=profile(b,z)
      const c=blend(jade,0x779249,.23+.18*sin(2.41*i))
      g.quad(p,q,profile(b,0),profile(a,0),c,K.wood)
      g.beam(p,q,.061,.092,cedar,K.lacquer)
      const x=(a+b)*.5
      d.tube(profile(x,0),profile(x,z*1.163),.046,.063,c,6,K.enamel,false)
      if(!lite){
        const u=profile(x,z*1.166),v=profile(x,z*1.087)
        fine.tube(v,u,.042,.044,0x282d1d,6,K.wood)
        const tip=(i:number,r:number):Pt=>[u[0]+r*cos(i*TAU/6),u[1]+r*sin(i*TAU/6)*.921,
          u[2]+s*r*sin(i*TAU/6)*.397]
        for(let j=0;j<6;j++)fine.quad(tip(j,.045),tip(j,.063),tip(j+1,.063),tip(j+1,.045),bronze,K.bronze)
      }
    }
    const end=g.at(s*2.119,0,0)
    end.beam([0,2.848,0],[0,3.276,-.486],.068,.085,cedar,K.wood)
    end.detail(1).beam([0,3.227,-.413],[0,3.396,-.217],.075,.069,bronze,K.bronze)
    d.tri(profile(s*2.205,-.245),profile(s*2.205,0),profile(s*2.205,.245),jade,K.lacquer)
    for(const h of [2.912,3.247]){
      const tie=end.detail(2)
      tie.box(0,h,0,.212,.051,.216,jade,K.lacquer)
      if(!lite)tie.box(0,h+.022,0,.222,.014,.223,bronze,K.bronze)
    }
  }
  for(let j=0;j<4;j++){
    const a=profile((j-2)*1.122,0),b=profile((j-1)*1.122,0)
    g.tube(a,b,.068,.069,0x4f754d,7,K.bark)
    if(j) d.tube(a,[a[0]+.062,a[1],0],.081,.078,bronze,8,K.bronze,false)
  }
}

// Arc-length joints in the upper flagstone paths. The two edges follow
// the existing mitres exactly. Skip a folded inside turn or a stair nose.
export function pathSlabs(g:Build,line:XZ[],left:XZ[],right:XZ[],height:number,width:number){
  const rng=random(Math.round(width*23131)),d=g.detail(2)
  const lens=[0]
  for(let i=1;i<line.length;i++)lens.push(lens[i-1]+hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]))
  const total=lens.at(-1)!
  const cut=(s:number,f:number):XZ=>{
    let i=1
    while(i<line.length-1&&s>lens[i])i++
    const t=(s-lens[i-1])/(lens[i]-lens[i-1])
    const at=(j:number)=>mix(mix(left[i-1][j],right[i-1][j],f),mix(left[i][j],right[i][j],f),t)
    return [at(0),at(1)]
  }
  const narrow=width<2.2
  let gap=.091
  for(let i=0;gap<total-.43;i++){
    const start=gap,end=Math.min(total-.085,start+(narrow?.721:1.096)+rng()*.469)
    gap=end+.023+rng()*.023
    if(!narrow&&i%8>3)continue
    const u=narrow?.042:.12,v=1-u
    const mid=.5+.163*sin(i*1.19)
    const slices=narrow||i%3===0||lite?[u,v]:[u,mid,v]
    for(let j=1;j<slices.length;j++){
      const lo=slices[j-1]+.005,hi=slices[j]-.005
      const a=cut(start,lo),b=cut(start,hi),c=cut(end,hi),e=cut(end,lo)
      const points=[a,b,c,e]
      if(points.some(([x,z])=>abs(g.space.ground(x,z,height+.176,undefined,false).height-height)>.003))continue
      if(points.some(([x,z],k)=>{
        const [u,v]=points[(k+1)%4],[r,s]=points[(k+2)%4]
        return (u-x)*(s-v)-(v-z)*(r-u)>-.098
      }))continue
      const tone=blend(narrow?0x9daba4:0xb4bdb9,0xd8cfbe,.143+.632*rng())
      const center=cut((start+end)*.5,(lo+hi)*.5)
      const top=points.map(([x,z]):Pt=>[mix(x,center[0],.036),height+.005,mix(z,center[1],.036)])
      d.quad(top[0],top[1],top[2],top[3],tone,K.ashlar,
        [[0,0],[0,width],[end-start,width],[end-start,0]],undefined,
        [tint(tone,.893),tone,tint(tone,1.036),tint(tone,.936)])
      for(let k=0;k<4;k++){
        const [x,z]=points[k],[u,v]=points[(k+1)%4]
        const c=tint(tone,k%2?.934:.721)
        d.quad([x,height-.003,z],[u,height-.003,v],top[(k+1)%4],top[k],c,K.ashlar)
      }
    }
  }
}

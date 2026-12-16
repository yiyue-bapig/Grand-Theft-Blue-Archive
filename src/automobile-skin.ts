import {type Build,K} from './geometry'
import {compact} from './build-mode'
import {PI,half,abs,cos,sin,sat,smooth,max,min,mix,type Pt} from './math'
import type {Model} from './automobile-models'
import {paintFamily,span} from './automobile-body'
import {type Car,ink,graphite,chrome,steel,alloy,ivory,sides,panel,disk,bulb,ribbon} from './automobile-parts'
import {motorBay} from './automobile-action'
import {markTrim} from './vehicle-wear'

function unit(x:number,y:number,z:number):Pt{
  const q=1/Math.hypot(x,y,z)
  return [x*q,y*q,z*q]
}

// The doors in the coachbuilt range share the stock hinge/tooling. Blend
// the drawn waist back into the matching door press near both cuts. Bed
// rails and cabin openings are genuine steps, not grooves on a solid box.
export function formedHull(g:Build,c:Car,id:Model,cab:Car,far:boolean){
  const {W,A,B,R,arch,front,rear,tone,trim}=c
  const dy=c.seat.y-.23,dz=c.seat.z-.02,jamb=dz-.258,hinge=dz+.714
  const sport=id==='sports'||id==='supercar',utility=id==='truck'||id==='tow'
  const coach=id==='bus',monster=id==='monster',rally=id==='rally',offroad=monster||id==='suv'||rally
  const base=sport?.137:id==='suv'?.275:monster?.718:rally?.233:.247
  const shoulder=.836+dy,finish=paintFamily(c)
  const flare=(z:number)=>1-smooth(arch*.36,arch+.187,abs(abs(z)-A))
  const height=(z:number)=>{
    if(utility&&z<rear-.00001)return .826
    const nose=sat((z-front)/(B-front)),tail=sat((rear-z)/max(.01,B+rear))
    return shoulder-(sport?.226:coach?.042:.105)*nose**1.63-(sport?.083:0)*tail**2
      +flare(z)*(sport?.057:offroad?.021:0)*smooth(0,.34,max(z-front,rear-z))
  }
  const radius=(z:number,y:number,high=height(z))=>{
    const end=smooth(B-(sport?.493:.281),B,abs(z))
    const pos=sat((y-base)/max(.025,high-base))
    const lower=(1-smooth(0,.245,pos))*.039
    const tumble=(sport?.082:.062)*smooth(.71,1,pos)**2
    const scoop=(sport?.042:.017)*Math.exp(-((pos-.411)**2)*48)
    const crease=.012*Math.exp(-((pos-.713)**2)*180)
    const body=W-.026-(sport?.137:offroad?.084:.073)*end-lower-tumble-scoop+crease
      +flare(z)*(sport?.042:.026)*(1-smooth(.59,1,pos)*.56)
    if(high<shoulder-.25)return body
    const closure=(1-smooth(.019,.277,max(jamb-z,z-hinge)))*smooth(.23,.372,y-dy)
    return closure?mix(body,span(cab,z-dz,y-dy),closure):body
  }
  const side=(s:number,z:number,y:number,x=0,high=height(z)):Pt=>[s*(radius(z,y,high)+x),y,z]
  const faceNormal=(s:number,z:number,y:number,high:number):Pt=>{
    const eps=.003
    // Do not take a derivative through a height discontinuity at the bed.
    const u=utility&&abs(z-rear)<.005
    return unit(.006*s,radius(z,y-eps,high)-radius(z,y+eps,high),
      radius(z-eps,y,u?high:height(z-eps))-radius(z+eps,y,u?high:height(z+eps)))
  }
  const deck=(u:number,z:number):Pt=>{
    const h=height(z),a=abs(u),w=radius(z,h,h)
    const bulge=(1-a*a)*(.032+(sport?.008:.014)*smooth(front,front+.42,z))
    const flute=sport?.015:.008
    const ripple=((flute+.004)*Math.exp(-((a-.74)**2)*96)
      -flute*Math.exp(-((a-.566)**2)*96))*(1-smooth(.85,1,a))
    return [u*w,h+bulge+ripple,z]
  }
  const endCuts=far?[.11,.27]:[.027,.089,.167,.278,.419]
  const stations=[jamb,hinge,front,rear,0,-B,B]
  const segments=far?8:compact?16:22
  for(const s of sides){
    for(const u of endCuts)stations.push(s*(B-u))
    for(let i=0;i<=segments;i++)stations.push(s*A-arch*cos(PI*i/segments))
    const start=s>0?front:rear
    const count=far?3:8
    for(let i=1;i<count;i++)stations.push(mix(start,s*B,i/count))
  }
  stations.sort((a,b)=>a-b)
  const zs=stations.filter((v,i)=>!i||v-stations[i-1]>.00001)
  const layers=far?[0,.16,.65,1]:[0,.068,.116,.182,.364,.563,.679,.726,.816,.914,.965,1]
  const colors=far?[trim,tone,tone]:[ink,trim,trim,finish.low,tone,tone,finish.mid,tone,tone,finish.coat,tone]
  if(coach&&!far){
    layers.splice(9,0,.827,.838)
    colors.splice(9,0,tone,tone)
  }
  const width=(W-c.tread-.104)*2
  g.bevel(0,base,0,width,.103,2*B-.045,ink,K.rubber)
  for(const s of sides){
    for(let i=1;i<zs.length;i++){
      const a=zs[i-1],b=zs[i],middle=(a+b)*.5
      const well=abs(abs(middle)-A)<arch,opening=!far&&middle>jamb&&middle<hinge,bed=utility&&middle<rear
      const rim=(z:number)=>well?max(base,R+Math.sqrt(max(0,arch*arch-(abs(z)-A)**2))):base
      const piece=(z:number)=>{
        const high=bed?.826:height(z),low=rim(z),top=opening?.322+dy:high
        const levels=opening&&top<low?[]:layers.map(f=>max(low,min(top,mix(base,high,f))))
        const points=levels.map(y=>side(s,z,y,0,high))
        const norms=levels.map(y=>faceNormal(s,z,y,high))
        return {points,norms,levels,high,low}
      }
      const p=piece(a),q=piece(b)
      for(let j=1;j<p.levels.length&&j<q.levels.length;j++){
        const k=j-1,flatP=p.levels[j]-p.levels[k]<.000001,flatQ=q.levels[j]-q.levels[k]<.000001
        if(flatP&&flatQ)continue
        const stripe=coach&&!far&&middle>=rear&&middle<=jamb
        const col=stripe&&k===10?trim:stripe&&k===9?0xf7be4a:colors[k],kind=k===0?K.rubber:K.car
        if(flatP)g.tri(p.points[k],q.points[j],q.points[k],col,kind,undefined,[p.norms[k],q.norms[j],q.norms[k]])
        else if(flatQ)g.tri(p.points[k],p.points[j],q.points[k],col,kind,undefined,[p.norms[k],p.norms[j],q.norms[k]])
        else g.quad(p.points[k],p.points[j],q.points[j],q.points[k],col,kind,undefined,
          [p.norms[k],p.norms[j],q.norms[j],q.norms[k]])
      }
      if(far)continue
      if(!opening&&middle>rear&&middle<front){
        const l=side(s,a,p.high),r=side(s,b,q.high)
        g.quad(l,[s*(W-.157),p.high-.018,a],[s*(W-.157),q.high-.018,b],r,tone,K.car)
        g.quad([s*(W-.157),p.high-.018,a],[s*(W-.157),p.high-.158,a],
          [s*(W-.157),q.high-.158,b],[s*(W-.157),q.high-.018,b],c.hide,K.cloth)
      }
      if(!well)g.quad(side(s,a,base),side(s,b,base),[s*width*.48,base,b],[s*width*.48,base,a],ink,K.rubber)
    }
    if(far){
      for(const ax of sides){
        const d=g.at(s*c.track,R,ax*A,s*half)
        disk(d,0,0,c.tread*.5,R,c.tread,ink,K.rubber,12)
        disk(d,0,0,c.tread*.5+.002,R*.64,0,steel,K.car,12)
      }
      continue
    }
    // Rolled wheel opening, stepped arch lip and matte well. All stations
    // use the same tangent heights as the press above the springs.
    for(const dir of sides){
      const path=(offset:number,x:number)=>{
        const pts:Pt[]=[]
        const reach=arch+offset
        for(let i=base<R?-1:0;i<=segments+(base<R?1:0);i++){
          const angle=PI*sat(i/segments),z=A*dir-reach*cos(angle)
          const y=min(height(z)-.003,i<0||i>segments?base:max(base,R+reach*sin(angle)))
          pts.push(side(s,z,y,x))
        }
        return pts
      }
      const inner=path(-.002,.012),sideWall=inner.map(([,y,z]):Pt=>[s*(W-c.tread-.095),y,z])
      ribbon(g,inner,sideWall,ink,K.rubber,false)
      // A closed black return at the back keeps daylight off the tyre well.
      for(let i=1;i<sideWall.length;i++){
        const a=sideWall[i-1],b=sideWall[i]
        if(abs(a[2]-b[2])<.00001)continue
        g.tri([a[0],base-.001,dir*A],a,b,0x181f27,K.rubber)
      }
      const ridge=path(.009,.024),lip=path(offroad?.044:.022,.022),end=path(offroad?.062:.039,-.004)
      ribbon(g,inner,ridge,ink,K.rubber,false)
      ribbon(g,ridge,lip,offroad?graphite:finish.lip,K.car,false)
      ribbon(g,lip,end,offroad?trim:tone,K.car,false)
      if(offroad&&!compact){
        for(let j=2;j<segments;j+=4){
          const a=j*PI/segments,r=arch+.024,z=A*dir-r*cos(a),y=R+r*sin(a)
          if(y<=base||y>=height(z)-.009)continue
          disk(g.at(...side(s,z,y,.027),s*half),0,0,.001,.008,.009,steel,K.car,6)
        }
      }
    }
    for(const z of [jamb,hinge]){
      const gap=z===jamb?-.012:.012
      const ys=[.322,.422,.641,.73,.836]
      const curve=ys.map(y=>side(s,z,dy+y,.003))
      const inner=ys.map((y):Pt=>[s*(W-.132),dy+y,z+gap])
      ribbon(g,curve,inner,trim,K.car,false)
      for(let j=1;j<ys.length;j++)g.rod(curve[j-1],curve[j],.0045,finish.shut,K.rubber,5)
      const latch=g.at(s*(W-.087),dy+.615,z,z===jamb?0:PI)
      panel(latch,0,0,.008,.054,.11,.009,.011,alloy,K.car,2)
      latch.box(0,-.023,.01,.021,.049,.011,ink,K.rubber)
    }
    g.bevel(s*(W-.099),.283+dy,dz+.228,.142,.036,.985,steel,K.car,.009)
    const p=side(s,jamb,.322+dy),q=side(s,hinge,.322+dy)
    g.quad(p,q,[s*(W-.165),q[1]-.008,hinge],[s*(W-.165),p[1]-.008,jamb],trim,K.car)
    const lip=(z:number,y:number,k:number)=>side(s,z,y,k)
    const railLength=A-arch-.056
    if(dy>.1){
      // Tread-plate on the high cabs, stopping short of both steering tyres.
      const z=min(dz,railLength-.389)
      g.bevel(s*(W-.055),base-.031,z,.159,.046,.709,trim,K.car,.012)
      for(let j=-4;j<=4;j++)g.box(s*(W-.042),base+.015,z+j*.068,.11,.007,.018,steel)
    }else if(sport||rally){
      const rail=[-.991,-.894,.846,.996].map(q=>q*railLength)
      const line=(h:number,x:number)=>rail.map(z=>lip(z,base+h,x))
      ribbon(g,line(.108,.007),line(.052,.061),trim,K.car,false)
      ribbon(g,line(.052,.061),line(.029,.052),sport?steel:c.trim,K.car,false)
      ribbon(g,line(.029,.052),line(0,-.009),ink,K.rubber,false)
    }
    if(id==='suv'||rally){
      const h=shoulder-.117
      const sill=max(base+.14,.344+dy)
      const seal:[number,number][]=[
        [jamb,sill],[-A+arch+.134,sill],[-A+arch+.057,sill+.112],[-A+arch*.44,h-.06],[-A+arch*.31,shoulder]]
      const line=seal.map(([z,y])=>side(s,z,y,.006))
      for(let j=1;j<line.length;j++)g.rod(line[j-1],line[j],.0055,finish.shut,K.rubber,4)
      const z=-A+arch*.84
      const pull=g.at(...side(s,z,h,.002),s*half)
      panel(pull,0,0,.006,.202,.054,.021,.022,trim,K.car,2)
      panel(pull,0,.002,.022,.15,.024,.022,.011,steel,K.car,2,true)
    }
    if(coach){
      const h=.817
      for(let i=0;i<4;i++){
        const z=-1.097+i*.634
        const lock=g.at(...side(s,z,h,.004),s*half)
        panel(lock,0,0,.003,.594,.593,.01,.019,finish.shut,K.rubber,2)
        panel(lock,0,0,.007,.581,.58,.015,.016,tone,K.car,2)
        panel(lock,0,.218,.012,.147,.038,.006,.011,trim,K.car,2)
        lock.box(0,.215,.016,.095,.009,.007,steel,K.car)
      }
    }
    const marker=g.at(...side(s,A+.027,min(height(A)-.04,R+arch+.103),.01),s*half)
    panel(marker,0,0,.009,.108,.031,.017,.01,graphite,K.car,2)
    panel(marker,0,0,.012,.081,.017,.005,.007,ivory,s>0?bulb.left:bulb.right,1)
  }

  for(const dir of sides){
    const z=B*dir,frontEnd=dir>0,high=height(z)
    const shapedLid=frontEnd||sport||coach||rally||id==='suv'
    const lip=frontEnd?front:rear
    const point=(u:number,f:number):Pt=>{
      const y=mix(base,high,f)
      const crown=shapedLid?deck(u,z)[1]-high:0
      return [u*radius(z,y),y+crown*f**4,z+dir*.012*(1-u**4)*sin(PI*f)]
    }
    let last:Pt[]=[]
    const n=far?4:10
    for(const f of layers){
      const row=Array.from({length:n+1},(_,j)=>point(-1+2*j/n,f))
      if(last.length)ribbon(g,last,row,f<.19?trim:tone,K.car,false)
      last=row
    }
    if(!shapedLid)continue
    if(frontEnd)motorBay(g,c,far,high)
    const rows=zs.filter(v=>dir*(v-lip)>=-.00001)
    const sheet=(widths:number[],edge=false)=>{
      let last:Pt[]=[],prev:Pt[]=[]
      for(const v of rows){
        const points=widths.map(u=>deck(u,v)),ns=widths.map(u=>{
          const a=deck(u-.001,v),b=deck(u+.001,v)
          const j=deck(u,v-.001),k=deck(u,v+.001)
          return unit((a[1]-b[1])*.002,(b[0]-a[0])*.002,(b[0]-a[0])*(j[1]-k[1])+(b[1]-a[1])*(k[0]-j[0]))
        })
        for(let i=1;i<last.length;i++){
          const col=edge&&i===1?finish.seam:finish.coat
          g.quad(last[i-1],points[i-1],points[i],last[i],col,K.car,undefined,[prev[i-1],ns[i-1],ns[i],prev[i]])
        }
        last=points;prev=ns
      }
    }
    // The full-width headlamp supports and fenders stay in place when the
    // hood is detached. Only the detachable centre skin owns the hood bit.
    if(!frontEnd&&!sport){
      sheet(far?[-1,-.51,0,.51,1]:[-1,-.928,-.799,-.714,-.393,0,.393,.714,.799,.928,1])
      continue
    }
    const width=far?.79:.783
    for(const s of sides){
      sheet((far?[width,1]:[width,width+.009,.853,.939,1]).map(x=>s*x),!far)
      if(!far){
        const lip=rows.map(v=>deck(s*width,v))
        ribbon(g,lip,lip.map(([x,y,z])=>[x,y-.112,z]),graphite,K.rubber,false)
      }
    }
    const cap=frontEnd?markTrim(g):undefined
    sheet(far?[-width,0,width]:[-width,-.726,-.653,-.591,-.52,-.408,-.263,0,.263,.408,.52,.591,.653,.726,width])
    if(!far&&frontEnd){
      for(const s of sides){
        const slots=sport?5:3
        for(let j=0;j<slots;j++){
          const a=front+(sport?.18:.115)+j*(sport?.05:.035),b=a+.018
          if(b>=B-.091)break
          const p=(x:number,v:number):Pt=>{
            const q=deck(s*x,v)
            q[1]+=.0038
            return q
          }
          const u=.408-j*.019
          g.quad(p(.214,a),p(.223,b),p(u+.01,b),p(u,a),finish.shut,K.rubber)
          if(!compact)g.quad(p(.223,b),p(.224,b+.006),p(u+.012,b+.006),p(u+.01,b),alloy,K.car)
        }
      }
    }
    cap?.(3)
  }
}

// Rolled roof edge and transverse crown. A single headliner closes the
// space above the seats. A channel along each gutter catches a thin glint.
export function roofPress(g:Build,c:Car,id:Model,t:number,h:number,tip:number,far:boolean){
  const width=t+.052,a=c.rear-.061,b=tip+.061
  if(far){
    g.bevel(0,h-.018,(a+b)*.5,width*2,.098,b-a,c.trim,K.car,.041)
    return
  }
  const curve=(u:number,v:number):Pt=>{
    const end=smooth(.74,1,abs(v)),edge=smooth(.83,1,abs(u))
    return [u*(width-.056*end),h+.079-.017*u*u-.013*v*v-.061*edge-.031*end,mix(a,b,(v+1)*.5)]
  }
  const cols=[-1,-.966,-.919,-.862,-.83,-.816,-.64,-.35,0,.35,.64,.816,.83,.862,.919,.966,1]
  const rows=[-1,-.971,-.918,-.77,-.54,0,.54,.77,.918,.971,1]
  const shade=id==='supercar'||id==='suv'||id==='rally'?c.trim:c.tone
  const upper:Pt[]=[],norm:Pt[]=[]
  let left:Pt=[0,0,0],leftNormal:Pt=[0,1,0]
  for(let j=0;j<rows.length;j++){
    const v=rows[j]
    for(let i=0;i<cols.length;i++){
      const u=cols[i],p=curve(u,v),a=curve(u-.004,v),b=curve(u+.004,v),y=curve(u,v-.004),q=curve(u,v+.004)
      const n=unit((a[1]-b[1])/(b[0]-a[0]),1,(y[1]-q[1])/(q[2]-y[2]))
      if(j&&i){
        const groove=i===5||i===12
        const tint=groove?ink:shade
        g.quad(upper[i-1],upper[i],p,left,tint,groove?K.rubber:K.car,undefined,[norm[i-1],norm[i],n,leftNormal])
      }
      if(i===0||i===cols.length-1){
        const prev=upper[i]
        if(prev)g.quad(prev,p,[p[0],h-.021,p[2]],[prev[0],h-.021,prev[2]],c.trim,K.car)
      }
      if(i&&(j===0||j===rows.length-1)){
        g.quad(left,p,[p[0],h-.021,p[2]],[left[0],h-.021,left[2]],c.trim,K.car)
      }
      if(i){upper[i-1]=left;norm[i-1]=leftNormal}
      left=p;leftNormal=n
    }
    upper[cols.length-1]=left
    norm[cols.length-1]=leftNormal
  }
  g.flat(0,h-.021,(a+b)*.5,t*2+.022,b-a-.049,graphite,K.cloth)
  for(const s of sides){
    const bead=rows.map(v=>curve(s*.832,v))
    ribbon(g,bead,bead.map(([x,y,z])=>[x+s*.006,y+.003,z]),alloy,K.car,false)
  }
}

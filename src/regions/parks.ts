import type { City } from '../city'
import { K, strip, along } from '../geometry'
import { bench, ladder, lamp, lotusMark } from '../craft'
import { lilies, rock, shrub, tree } from '../flora'
import { grove,pathInsets } from './parksBamboo'
import { pathSlabs } from './parksGroveDetail'
import { boulder } from './parksStone'
import { bambooIsle } from '../ground'
import { PI, half, atan2, min, max, hypot, chaikin, random, ring, blend, type XZ } from '../math'
import { crag, distTo, shoal, stair, terrace, within } from './parksRelief'
import { listeningHall,kunlunGate } from './parksHalls'
import { whisperPaths,keepClear } from './parksWhisper'
import { westPark } from './parksWest'

const north:XZ[]=[[-21,105],[9,102],[46,93],[68,90],[81,100],[87,111],[92,128],[86,136],[79,133],
  [70,124],[58,119],[44,116],[36,117],[4,117],[-7,121],[-17,117]]
const crest:XZ[]=[[-12,107],[9,105],[44,96],[65,94],[76,102],[82,115],[77,121],[64,114],[50,110],
  [37,109],[17,109],[1,113],[-9,113]]
const west:XZ[]=[[-53,136],[-45,123],[-34,123],[-22,138],[-4,138],[-5,156],[-13,165],[-31,165],[-49,159],[-57,146]]
const hillock:XZ[]=[[-49,137],[-43,129],[-35,129],[-24,141],[-24,151],[-32,157],[-44,153],[-51,145]]
const south:XZ[]=[[8,144],[16,139],[31,139],[44,146],[59,144],[70,145],[78,153],[74,160],[18,168],[7,163]]
const ridge:XZ[]=[[18,151],[26,146],[36,146],[45,150],[66,149],[69,156],[29,162],[18,158]]
const rocks:[number,number,number,number][]=[
  // X, Z, top height, horizontal radius
  [-25,114,.65,1.49],[-24.4,111.55,1.29,1.4],[-23.1,109.51,2.09,1.34],[-21.93,107.55,2.91,1.28],[-21.8,105.38,3.72,1.47],
  [36,115.4,5.33,1.46],[38.3,114.2,6.19,1.62],[40.4,112.76,7.01,1.55],[42.6,111.72,7.84,1.41],[43.71,110.24,8.34,1.12],
  [70.6,127.1,.79,1.56],[72.57,128.68,1.58,1.48],[74.75,130.1,2.44,1.37],[76.34,131.86,3.16,1.39],[78.61,132.84,3.91,1.48],
  [-1.71,149.7,.82,1.43],[-2.12,152.29,1.62,1.51],[-2.42,154.83,2.41,1.42],[-3.59,156.92,3.27,1.51],
  [62.65,163.58,.64,1.33],[65.05,163.45,1.35,1.36],[67.48,163.46,2.12,1.47],[69.69,162.79,2.89,1.39],
  [71.65,161.52,3.49,1.36]
]
const bayPath=chaikin([[-40.5,110],[-34,116],[-27,116],[-22,122],[-15,131],[3,131.3],[19,127.6],
  [29,125.6],[35,132],[42,132]],2)
const soundPath=chaikin([[56,132],[66,132],[73,136],[78,145],[88,154]],2)
const fork=chaikin([[3.7,131],[1.3,139],[2,153],[-3.5,164],[-5,169]],2)
const highPath=chaikin([[16,116.46],[16,113.52],[22.9,113.1],[24.9,115.43],[28,115.55],[28,114.22]],2)
const summit=chaikin([[28,108.47],[28,104.7],[33,103.7],[43,102],[58,102],[68,107],[77,117]],3)
const low=.10,mid=4.63,high=8.82

function gallery(city:City){
  const g=city.g
  terrace(g,north,low,mid,0x347865,false,[16,117])
  terrace(g,crest,mid,high,0x306f5e,true,[28,109])
  terrace(g,west,low,4.21,0x367761,false,[-12,138])
  terrace(g,hillock,4.21,8.51,0x2f705f,true,[-24,146])
  terrace(g,south,low,3.93,0x367d69,false,[22,139])
  terrace(g,ridge,3.93,7.61,0x347460,true,[18,154])
  stair(city,16,117,low,mid,0,9.64,3.55,true)
  stair(city,28,109,mid,high,0,6.21)
  stair(city,-12,138,low,4.21,PI,7.18)
  stair(city,-24,146,4.21,8.51,half,8.9)
  stair(city,22,139,low,3.93,PI,8.51,3.55,true)
  stair(city,18,154,3.93,7.61,-half,6.82)
  for(const [x,z,h,r] of rocks)crag(g,x,z,h>5?mid-.07:0,h,r,r*.93,true,0x808787)
  shoal(city,-40.5,110,atan2(-18,-17))
  shoal(city,88,154,atan2(20,18))
  ladder(city,g,-5.1,low,172.1,-.11)
  ladder(city,g,1.6,low,99.34,PI-.05)
  const seams:(()=>void)[]=[]
  const pave=(path:XZ[],width:number,y:number)=>{
    const border=strip(g,path,width+.47,y,0xf8ecce,K.stone)
    const edge=strip(g,path,width,y+.008,0x839296,K.tileDark)
    const inset=strip(g,path,width-.44,y+.016,0xc5c7c3,K.paving)
    seams.push(()=>pathSlabs(g,path,inset.left,inset.right,y+.016,width-.44))
    g.space.polygon([...border.left,...border.right.slice().reverse()],y-.059,y+.016,'paving')
    const d=g.detail(1)
    for(const p of [edge.left,edge.right])strip(d,p,.082,y+.023,0xe4c585,K.stone)
  }
  pave(bayPath,4.62,.113)
  pave(soundPath,4.01,.115)
  pave(fork,3.49,.143)
  pave(highPath,1.97,mid+.012)
  pave(summit,1.76,high+.012)
  for(const [x,z]of [[3.7,131],[-12,131],[22,127.1]]){
    g.slab(ring(x,z,2.89,12),.092,.171,0xe5e3d7,K.paving,'paving')
    lotusMark(g,x,.181,z,1.67,0xf7dfaa,0x557e75)
    g.disc(x,.17,z,1.76,.035,'ground','paving')
  }
  // Mottled pale paths on the upper ledges connect viewpoints to the stairs.
  const trail=(path:XZ[],y:number)=>{
    const rnd=random(45)
    along(path,(a,b)=>{
      const [f,l]=g.span(a,b,y)
      const n=Math.ceil(l/.874)
      for(let j=0;j<n;j++){
        const x=(j+.5)*l/n-l/2
        f.detail(1).plate(ring(x,.2*(rnd()-.5),.407,7,rnd(),.73+.16*rnd()),.019+.002*j,blend(0x899287,0xc5c4af,rnd()),K.stone)
      }
    },false)
  }
  trail([[-12,138.5],[-12,143],[-14.6,146],[-16,146]],4.21)
  trail([[-25,146],[-36,146],[-42,141]],8.51)
  trail([[22,139.5],[22,143],[13,148],[10.4,154]],3.93)
  trail([[18.5,154],[26,154],[35,156],[48,155],[60,153]],7.61)
  trail([[15.2,113],[10,113],[2,116],[-8,116],[-16,112]],mid)
  // Stepping stones up the seaward face double as a place to dive back in.
  for(const [x,z,h] of [[-17,102.98,.79],[-14.55,102.95,1.62],[-12.25,102.95,2.49],[-10.02,102.97,3.31],[-7.81,103.1,4.07]])
    crag(g,x,z,-.31,h,1.386,1.27,true)
  for(const [x,z,h] of [[-14.5,100.1,.37],[-16.7,99.26,.76],[-18.82,97.89,1.2]])
    crag(g,x,z,-5.2,h,1.63,1.62,false)
  listeningHall(city)
  kunlunGate(city)
  whisperPaths(city)
  pathInsets(city,bayPath,4.62,.113)
  pathInsets(city,soundPath,4.01,.115)
  pathInsets(city,fork,3.49,.143)
  for(const fill of seams)fill()
}

function green(city:City){
  const g=city.g,rnd=random(60461)
  const seats=[[-43.2,140,8.51,-half],[46,99.1,high,PI],[28,157.6,7.61,0],[1.6,121.3,low,0],[61,126.21,low,0]]
  const lowClear=(x:number,z:number)=>{
    if(keepClear(x,z)||distTo(x,z,bayPath,false)<2.91||distTo(x,z,soundPath,false)<2.47||distTo(x,z,fork,false)<2.06)return true
    if(hypot(x-49,z-132)<9.06||hypot(x-1.6,z-121.3)<2.17||hypot(x-61,z-126.21)<2.1)return true
    // Keep the two landings, stairs, and the short walk beyond each ladder free.
    if(hypot(x+40.5,z-110)<5.38||hypot(x-88,z-154)<5.39||hypot(x+5.1,z-172.1)<3.3||hypot(x-1.6,z-99.34)<3.3)return true
    if(x>34&&x<64&&Math.abs(z-132)<3.12||x>18.7&&x<25.09&&z>130.42)return true
    if(x>13.44&&x<18.59&&z<126.65||x> -14.78&&x< -9.39&&z>130.6)return true
    if(z>120&&z<131&&x>17.6&&x<22.4&&Math.abs(z-127.41)<3.97)return true
    return rocks.some(([a,b,,w])=>hypot(x-a,z-b)<.764+w)
  }
  const upperClear=(x:number,z:number)=>{
    if(seats.some(([a,b])=>hypot(x-a,z-b)<2.05)||distTo(x,z,summit,false)<1.32||distTo(x,z,highPath,false)<1.22)return true
    if(x< -23&&z>138.5&&z<148.6&&x> -45||x>8.9&&x<64&&z>151.38&&z<157.1)return true
    return false
  }
  const groves=[
    [-37,119.4,low,7.5,5],[-30,110,low,9.56,8],[-19.82,131,low,9.1,6],[-5.6,125.42,low,10.4,7],
    [8.7,122.03,low,8.9,7],[10.1,135.93,low,7.8,5],[28.3,120.9,low,9.1,6],[37.4,124.3,low,11.39,8],
    [38.8,140.6,low,9.48,8],[54.34,121.7,low,11.9,9],[60.82,139.92,low,10.04,7],[65.3,126.4,low,8.2,6],
    [86.08,141.73,low,9.4,6],[3.98,146.74,low,8.34,7],[-.81,166.4,low,9.28,5],
    [-25.9,134.87,low,7.38,6],[2.67,168.45,low,6.71,4],
    [-48,135.35,4.21,6.8,4],[-13.42,155.83,4.21,8.16,5],[-38.37,136.27,8.51,9.61,6],
    [-30.91,150.42,8.51,6.81,5],[15.06,160.5,3.93,7.39,4],[58.74,159.58,3.93,7.9,5],
    [33.74,150.97,7.61,6.96,5],[51.36,155.32,7.61,7.73,6],
    [-4.25,109.81,high,7.85,6],[38.56,106.54,high,8.88,7],[60.69,98.04,high,7.53,5],
    [45.61,113.6,mid,9.15,7],[83.52,126.64,mid,8.3,7]
  ]
  for(const [x,z,y,h,n]of groves){
    const clear=y===low?lowClear:upperClear
    grove(g,x,y,z,h,n,clear)
    if(!clear(x-.488,z+1.02))boulder(g,x-.488,y-.132,z+1.02,.754,.721,.625,0x7d8985)
  }
  // The exposed eastern terrace and the low western landing are deliberately
  // sparser. Two staggered rows on both sides of the main trail close overhead.
  const plant=random(61033)
  for(const side of [-1,1]){
    let run=1.28+plant()*2.3
    along(bayPath,(p,q)=>{
      const [f,len]=g.span(p,q)
      while(run<len){
        const [x,z]=f.xz(run-len*.5,side*(3.78+plant()*1.05))
        const central=x> -18&&x<32
        if(x> -35&&x<34)grove(g,x,low,z,(central?10.2:7.6)+plant()*4.79,central?8:5,lowClear,1.55)
        if(central){
          const [u,v]=f.xz(run-len*.5+1.48,side*(6.22+plant()*1.155))
          grove(g,u,low,v,6.35+plant()*5.76,6,lowClear,1.72)
        }
        run+=(central?2.548:3.27)+plant()*1.73
      }
      run-=len
    },false)
  }
  // Isolated groups screen each turn of the side paths from the next one.
  // Small windows are left opposite the stair landings and among the seats.
  for(const [x,z,h,n,r]of [
    [6.14,135.49,11.3,9,1.47],[10.73,136.86,13.9,11,1.77],[14.75,138.39,11.5,9,1.85],
    [17.1,134.26,8.4,9,1.63],[12.38,140.08,13.63,7,1.64],[5.89,145.14,10.7,8,1.37],
    [24.79,131.7,12.35,8,1.39],[28.1,131.14,9.93,9,1.35],[28.73,133.25,12.2,7,1.17],
    [32.76,135.97,12.23,10,1.76],[35,137.6,9.76,9,1.74],[30.85,137.87,9.13,6,1.18],
    [24.93,137.92,11.3,6,.88],[2.32,123.42,11.3,7,1.26],[13.26,121.51,14.69,9,1.47],
    [22.76,119.79,13.78,11,1.77],[6.08,119.84,12.65,9,1.59],[.71,125.97,10.38,8,1.68],
    [-8.8,123.34,11.45,10,2.07],[-16.02,122.25,13.7,9,1.81],[-1.39,136.32,12.27,7,1.32],
    [61.14,122.38,11.3,8,1.74],[68.07,129.6,10.37,8,1.23],[57.39,137.12,8.95,9,1.7],
    [72.67,141.14,11.7,9,1.75],[82.77,141.81,10.06,9,1.48],[85.53,148.64,10.91,7,1.24]
  ])grove(g,x,low,z,h,n,lowClear,r)
  for(const [x,z,y,h]of [[74.4,111.5,high,10.65],[81.68,125.32,mid,12.73],
    [78.29,156.66,low,10.9],[-45.85,142.82,8.51,8.9],[-39.68,155.79,4.21,8.36],
    [26.64,158.61,7.61,8.28],[63.64,153.47,7.61,10.68],[88.12,141.69,low,7.68]]){
    tree(g,x,y,z,h,'pine')
  }
  // Small details follow the real contours. Keep a clean verge along the walks.
  const upper:[XZ[],number,number][]=[[crest,high,87],[ridge,7.61,72],[hillock,8.51,66]]
  for(const [poly,y,count]of upper){
    const xs=poly.map(([x])=>x),zs=poly.map(([,z])=>z)
    for(let i=0;i<count*2;i++){
      const x=min(...xs)+rnd()*(max(...xs)-min(...xs)),z=min(...zs)+rnd()*(max(...zs)-min(...zs))
      if(!within(x,z,poly)||distTo(x,z,summit,false)<1.35)continue
      if(seats.some(([u,v,h])=>y===h&&hypot(x-u,z-v)<2.53))continue
      const r=.33+rnd()*.516
      if(distTo(x,z,poly)<.61+1.34*r)continue
      if(i%7===0)shrub(g,x,y,z,r*1.4,r*.82,blend(0x3c835d,0x82aa48,rnd()))
      else if(i%4===0)rock(g.detail(1),x,y-.176,z,r*1.25,r*.74,r,0x83918a)
    }
  }
  for(const [x,z]of [[-34,112],[-23.79,124.9],[-16.1,126.5],[-6.8,135.34],[2.64,127.38],[8.84,134.75],[20.71,122.59],
    [31.17,121.92],[32.6,134.69],[38.14,136.68],[59.67,127.04],[67.3,136.4],[73.07,131.54],[75.37,143.91],
    [81.3,150.9],[4.7,141.71],[-1.74,146.11],[3.56,158.58],[-7.43,165.23]])
    lamp(city,g.at(0,low,0),x,z,'stone')
  for(const [x,z,y,yaw]of seats){
    bench(city,g.at(0,y,0),x,z,yaw,2.58)
    if(y===low)city.actions[city.actions.length-1].name='听风小坐'
  }
}

function shoreline(city:City){
  const g=city.g,rnd=random(30131)
  along(bambooIsle,(a,b,i)=>{
    const [f,len]=g.span(a,b)
    for(let x=-len*.5;x<len*.5;x+=1.51+2.11*rnd()){
      const [u,v]=f.xz(x,0)
      if(hypot(u+40.5,v-110)<19.7||hypot(u-88,v-154)<9.3||
        hypot(u+5.1,v-172.1)<3.15||hypot(u-1.6,v-99.34)<3.08)continue
      const r=1.36+rnd()*1.94
      const h=1.54+rnd()*3.16
      boulder(f,x,-4.58,.47,r,h,r*.782,blend(0x768593,0xa4aba7,rnd()),true)
      for(let j=0;j<3;j++){
        const n=.44+rnd()*.92
        const u=x+1.18*rnd(),v=-.42*r-.72*rnd(),height=.61+rnd()*1.17
        if(height>1.21)rock(f.detail(1),u,-4.09,v,n,height,.91*n,0x869098)
      }
    }
  })
  for(const [x,z,w,n]of [[12.51,95.1,3.4,22],[-24,97.1,2.72,16],[43.62,85.4,3.51,18],
    [-61.54,155.5,3.71,19],[81,166.52,2.26,9]])lilies(g,x,z,w,n)
}

export function populate(city:City){
  gallery(city)
  green(city)
  shoreline(city)
  city.spot(8,[10.85,.129,128.23],1.659)
  city.mark('西侧浅滩',[-40.5,.1,110],'浅滩')
  city.mark('东侧浅滩',[88,.1,154],'浅滩')
  city.walk(bayPath.slice(4,-5),1,false,.14)
  city.walk(summit.slice(7,-4),1,false,high+.027)
  city.effect('leaves',[39,6.42,125],6.3,19)
  city.effect('leaves',[-5,6.13,128],7,17)
  city.effect('leaves',[15.7,7.42,128.11],5.38,22)
  city.effect('leaves',[27.3,7.8,127.31],4.96,19)
  // Low ribbons of moisture stay off the paving. A break between the two
  // banks leaves the view of the mountain gate and its lettering clear.
  for(const [x,y,z,r]of [[9.4,.31,122.1,3.74],[13.54,.29,135.6,2.71],[23.34,.51,121.94,3.64],
    [30.71,.41,137.35,2.19],[36.6,.27,124.38,3.39],[59.31,.39,138.44,3.91],[72.46,.22,141.65,3.35]]){
    city.effect('mist',[x,y,z],r,5)
  }
  city.effect('firefly',[10,2.4,135],5.7,11)
  city.effect('fish',[12,-3.42,90],6,7)
  city.frame('竹径看山亭',[21.4,2.22,126.68],[48,7.33,132],50)
  city.frame('昆仑山入口',[9.82,1.613,128.816],[20.15,2.75,127.405],51)
  city.frame('北岭望莲池',[35,10.83,102],[0,4,0],55)
  westPark(city)
}

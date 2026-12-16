import {Build,K} from '../geometry'
import {sides,lantern} from '../craft'
import {TAU,PI,cos,sin,mix,tint,type Pt,type XZ} from '../math'
import type {City} from '../city'
import {grid,spin,sweep} from './harborForms'

const cedar=0x96543b,spar=0x5e362e,ochre=0xe4b265,hemp=0xd5ac72,brass=0xd89e4f
const wetGreen=0x174f50,black=0x2f383e,paint=0x307c73
const sheer=(t:number)=>.317+.5*t**4+.085*t**3
const width=(t:number)=>1.18-.19*t*t-.887*t**4-.059*t
const floor=(t:number)=>.042+.445*t**4+.057*t**3
// Every strake follows a common set of rib stations. The keel narrows, the
// sheer rises and both stems rake outward at the ends of the canoe.
function hull(t:number,v:number,k:number,offset=0):Pt{
  const spread=.21+.79*Math.sin(v*1.42)**.68
  return [4.399*t-.34*(1-v)*t**7,sheer(t)-1.221*(1-v),k*(width(t)*spread+offset)]
}
function strakes(g:Build){
  const d=g.detail(1),s=g.detail(2),outline:XZ[]=[]
  const seams=[0,.217,.375,.479,.52,.642,.742,.827,.895,.929,1]
  const tones=[0x142e35,0x104044,0x1b6060,0xd7bb79,0x945938,0xb1764b,0x9c5936,0x874a32,0xd2994d,0x61362e]
  for(const k of sides){
    for(let j=0;j<seams.length-1;j++){
      const a=seams[j],b=seams[j+1]
      grid(g,32,2,j===3||j===8?K.gold:K.wood,(i,h)=>{
        const t=i/16-1,v=mix(a,b,h*.5)
        const p=hull(t,v,k,h===1?.011:0)
        const n=.382*t+3.54*t**3+.059
        const slope=1.174*Math.max(.001,cos(v*1.42))*(1-v)
        const normal:Pt=[n/4.05,-slope,k],l=Math.hypot(...normal)
        const light=h===0?.78:h===1?1.04:.98
        return [p,[normal[0]/l,normal[1]/l,k/l],tint(tones[j],light),v*1.22,p[0]]
      })
    }
    const cap=(a:number,delta=0,offset=0):Pt=>{
      const t=2*a-1
      return [4.399*t,sheer(t)+delta,k*(width(t)*.994+offset)]
    }
    sweep(g,t=>cap(t,.022,-.037),36,.093,cedar,K.wood,9)
    sweep(d,t=>cap(t,.083,-.047),36,.036,ochre,K.wood)
    sweep(d,t=>cap(t,-.095,.003),36,.018,brass,K.gold,5)
    for(const x of [-.862,-.591,-.156,.303,.725]){
      // A thin hide strap holds the gunwale to a hull rib.
      const edge=cap((x+1)/2,.022,-.037)
      const mount=s.at(...edge)
      sweep(mount,t=>[.047-.094*t,.093*cos(t*TAU*2.37),.093*sin(t*TAU*2.37)],25,.016,0xb4915a,K.cloth,5)
      mount.tube([0,-.065,k*.055],[0,-.068,k*.102],.038,.022,brass,9,K.bronze)
    }
    for(let j=-9;j<=9;j++){
      const a=j*.094
      for(const v of [.72,.858]){
        const p=hull(a,v,k,.019)
        s.tube(p,[p[0],p[1],p[2]+.013*k],.014,.011,0x734031,6,K.bronze)
      }
    }
    for(let j=0;j<=32;j++){
      const t=j/16-1,p=cap(j/32)
      outline.push([p[0],-p[2]])
      if(j===32)break
      const a=cap(j/32,.036,-.056),b=cap((j+1)/32,.036,-.056)
      const t1=(j+1)/16-1
      g.quad(a,b,[b[0],floor(t1),b[2]*.874],[a[0],floor(t),a[2]*.874],0x774031,K.wood)
      if(j%3===1){
        const p=cap(j/32,-.057,.017)
        s.tube(p,[p[0],p[1],p[2]+k*.021],.025,.021,brass,6,K.gold)
        const c=cap(j/32,0,-.11)
        d.beam(c,[c[0],floor(t)-.016,c[2]*.788],.079,.068,spar,K.wood)
      }
    }
    if(k===-1)outline.reverse()
    for(let j=0;j<seams.length-1;j++){
      const a=seams[j],b=seams[j+1]
      g.quad(hull(k,a,-1),hull(k,b,-1),hull(k,b,1),hull(k,a,1),tones[j],K.wood)
    }
    const stem=(t:number):Pt=>[k*(4.059+.415*t+.078*t**5),sheer(k)-1.22+1.498*t,0]
    sweep(g,stem,14,t=>.08+.067*t**4,spar,K.wood,9)
    sweep(d,t=>stem(.843+t*.079),4,.142,brass,K.gold,10)
    const end=stem(1)
    d.post(...end,.128,.078,ochre,10,K.gold,.061)
    for(const sign of sides){
      const p=s.at(k*3.687,sheer(.84*k),sign*width(k*.84),sign===1?0:PI)
      const edge=(u:number,t:number):Pt=>{
        const a=k*(.741+.241*t)
        return hull(a,.836+u*.047 +.021*cos(PI*t*3),sign,.019)
      }
      for(let i=0;i<10;i++){
        const a=i/10,b=(i+1)/10
        s.quad(edge(a,a),edge(b,b),edge(b-.22,b),edge(a-.22,a),i%2?ochre:brass,K.gold)
      }
      p.tube([0,-.073,-.042],[0,-.073,.021],.035,.03,black,8,K.bronze)
      p.tube([0,-.073,.022],[0,-.073,.036],.026,.022,brass,6,K.gold)
    }
    // Flush decks, hand grips, and the raised stem chocks.
    for(let j=0;j<5;j++){
      const a=(.67+.065*j)*k,b=a+.063*k
      const q=(t:number,dir:number):Pt=>[4.399*t,sheer(t)-.046,width(t)*dir*.99]
      d.quad(q(a,-1),q(a,1),q(b,1),q(b,-1),j%2?0xb26c47:0x995a3a,K.wood)
    }
  }
  for(let j=0;j<28;j++){
    const a=j/14-1,b=(j+1)/14-1
    const p=(t:number,k:number):Pt=>[4.399*t,floor(t),k*width(t)*.971]
    g.quad(p(a,-1),p(a,1),p(b,1),p(b,-1),j%2?0xb47448:0xbd8352,K.wood)
  }
  const body=g.space.polygon(outline.map(a=>g.xz(...a)),g.y-.627,g.y+.595,'wood','platform')
  body.cap=(x,z)=>g.y+floor(g.local(x,z)[0]/4.399)
  d.bevel(0,.051,0,2.967,.049,1.716,0x633b2f,K.wood,.016)
  d.bevel(0,.099,0,2.916,.033,1.635,0xc7a36c,K.cloth,.013)
  for(const k of sides){
    d.bevel(2.549*k,.252,0,.439,.072,1.82,cedar,K.wood,.024)
    for(const a of sides)d.bevel(2.549*k,.074,.701*a,.117,.191,.108,spar,K.wood,.016)
    for(const x of [.312,1.377])d.bevel((x-.84)*k,.127,.599*k,.855,.146,.411,k===1?0x346a66:0x9d4232,K.cloth,.073)
  }
}

function canopy(city:City,g:Build){
  const d=g.detail(1),s=g.detail(2)
  const hoop=(x:number,t:number,extra=0):Pt=>{
    const a=t*PI,scallop=.049*(1-cos(x*TAU/1.122))*.5
    const flare=.107*(x/2.244)**6
    return [x,1.545+flare+(.772+extra)*sin(a)-scallop,(1.184+extra+flare*.336)*cos(a)]
  }
  grid(g,24,24,K.cloth,(i,j)=>{
    const x=(i-12)*.187,v=j/24,a=v*PI
    const pal=[0x366f65,0x316962,0x2c625d,0x39756a]
    const base=pal[Math.min(3,Math.floor(i/6))]
    const c=j===0||j===24?0x663e32:j===1||j===23?0xceb37c:tint(base,.932+.095*cos(i*3.14159/3))
    return [hoop(x,v),[0,sin(a),cos(a)],c,x,v*3.42]
  })
  for(let j=-2;j<=2;j++){
    const x=j*1.122
    sweep(g,t=>hoop(x,t,.011),23,.047,Math.abs(j)===2?spar:hemp,K.wood,7)
    sweep(d,t=>hoop(x,t,.051),23,.014,brass,K.gold,5)
    sweep(d,t=>hoop(x,t,-.054),23,.044,cedar,K.wood,6)
    for(const k of sides){
      if(j===-2||j===2){
        const pole=d.at(x*.931,0,k*1.015)
        spin(pole,[[.081,.16],[.081,.371],[.096,.404],[.068,.465],[.058,1.302],[.096,1.356],[.089,1.583]],spar,K.wood,11)
        pole.post(0,1.323,0,.088,.044,brass,12,K.gold)
        d.beam([x*.931,1.236,k*1.032],[x*.61,1.572,k*1.09],.077,.063,cedar,K.wood)
        if(k===j/2)lantern(city,g,x*.984,1.603,k*1.136,.205,0xff8843)
      }
      d.rod([x,1.593,k*.944],[x,1.486,k*1.146],.058,spar,K.wood)
    }
  }
  for(const k of sides){
    const edge=(t:number,offset=0):Pt=>{const p=hoop((t-.5)*4.512,k===1?0:1);p[1]+=offset;return p}
    sweep(g,t=>edge(t,-.036),24,.049,cedar,K.wood,7)
    sweep(d,t=>edge(t,.038),24,.018,brass,K.gold,5)
    // Scalloped binding and its stitched ochre hem follow the cloth drape.
    for(let i=0;i<40;i++){
      const point=(t:number,h:number,offset=0):Pt=>{
        const [x,y,z]=edge(t)
        return [x,y-.078-.059*sin(t*PI*4)**2+h,z+k*(.031+offset)]
      }
      const a=i/40,b=(i+1)/40
      s.quad(point(a,0),point(b,0),point(b,.083),point(a,.083),wetGreen,K.cloth)
      s.quad(point(a,.006,.004),point(b,.006,.004),point(b,.025,.004),point(a,.025,.004),ochre,K.gold)
      if(i%2===0)s.rod(point(a+.004,.052,.007),point(b-.004,.052,.007),.005,brass,K.cloth,4)
    }
    g.bevel(0,1.493,k*1.058,4.409,.118,.136,spar,K.wood,.031)
    // Rolled bamboo screens alternate between high and low on each side.
    for(let j=0;j<2;j++){
      const u=1.09*(j*2-1),height=j===0&&k===-1?.521:.169
      const y=1.53-height
      d.box(u,y,k*1.076,1.976,height,.031,0xb18952,K.wood)
      d.tube([u-1.022,y,1.093*k],[u+1.022,y,1.093*k],.079,.079,ochre,12,K.wood)
      for(const a of sides){
        d.tube([u+.713*a,y,1.093*k],[u+.713*a+.081,y,1.093*k],.085,.085,spar,10,K.wood)
        d.box(u+.751*a,y,1.103*k,.046,height,.069,spar,K.wood)
      }
      for(let i=0;i<height-.054;i+=.035)s.box(u,y+i,1.096*k,1.976,.013,.057,0x7b4c32,K.wood)
    }
  }
  const b=g.collider(0,1.493,0,4.476,.982,2.326,'roof','wood')
  b.cap=(x,z)=>g.y+1.572+.776*Math.sqrt(Math.max(0,1-(g.local(x,z)[1]/1.18)**2))
}

function rigging(g:Build){
  const d=g.detail(1),s=g.detail(2)
  for(const k of sides){
    const x=3.484*k,base=sheer(.79*k)-.041
    spin(d.at(x,base,-.251),[[.146,0],[.14,.053],[.062,.085],[.065,.249],[.125,.278],[.116,.319],[0,.334]],spar,K.wood,10)
    const f=d.at(x,2.833,-3.376)
    const crown=sheer(.79*k)+.144
    spin(f,[[.278,0],[.279,.052],[.219,.096],[.159,.111],[.127,.201],[.124,.507],[.178,.561],[.206,.592],[.21,.632],[.182,.664],[.112,.673],[.004,.674]],black,K.panel,18)
    f.post(0,.541,0,.183,.035,brass,16,K.gold)
    for(let j=0;j<4;j++){
      const a=(j+.5)*TAU/4
      f.post(.218*cos(a),.067,.218*sin(a),.037,.039,trim,6,K.panel)
    }
    const rope=(t:number):Pt=>{
      const u=Math.min(1,t/.829),v=Math.max(0,(t-.829)/.171)
      return [x+.156*t,mix(crown,2.941,u)-.254*u*(1-u)+.194*v,mix(-.287,-2.618,u)-.72*v]
    }
    sweep(d,rope,18,.037,hemp,K.cloth,8)
    for(let j=0;j<2;j++){
      const wrap=(t:number):Pt=>{
        const a=TAU*(t*2.75+.019),r=j===0?.158:.097
        return [x+r*cos(a),(j===0?3.087:crown)+t*.152,(j===0?-3.376:-.251)+r*sin(a)]
      }
      sweep(d,wrap,42,.032,hemp,K.cloth,6)
    }
    sweep(s,t=>{
      const p=rope(t),a=t*TAU*19
      return [p[0]+.036*cos(a),p[1]+.031*sin(a),p[2]+.024*sin(a)]
    },114,.009,ochre,K.cloth,4)
    sweep(s,t=>{
      const a=t*TAU*4,r=.127+t*.21
      return [x+k*.622+cos(a)*r,2.867,-3.578+sin(a)*r]
    },84,.032,hemp,K.cloth,6)
    for(const a of sides){
      const p=d.at(k*2.995,.237,a*.541)
      p.bevel(0,.213,0,.324,.056,.111,brass,K.gold,.024)
      p.post(0,.106,0,.031,.117,brass,7,K.gold)
    }
  }
  const oar=(t:number):Pt=>[.366+4.083*t,.722-1.269*t,.639+2.031*t]
  sweep(d,oar,9,t=>.051-.011*t,ochre,K.wood,8)
  for(const v of [.19,.238,.27,.73])sweep(s,t=>oar(v+.018*t),2,.061,spar,K.wood)
  const joint=d.at(...oar(.233),-.459)
  joint.bevel(0,-.132,0,.269,.08,.167,wetGreen,K.bronze,.021)
  for(const side of sides){
    joint.post(0,-.066,side*.075,.019,.174,brass,9,K.bronze)
    joint.oval(0,.103,side*.075,.034,.032,.034,ochre,K.gold,7,4)
  }
  joint.tube([0,.087,-.078],[0,.087,.078],.019,.019,black,8,K.panel)
  sweep(s,t=>{
    const [x,y,z]=oar(.02+.107*t),a=t*TAU*9
    return [x-.023*cos(a),y+.055*sin(a),z+.047*cos(a)]
  },56,.012,hemp,K.cloth,4)
  for(let i=-9;i<=9;i++)s.box(i*.147,.132,0,.005,.003,1.57,0x866945,K.cloth)
  for(const sign of sides){
    s.box(0,.132,sign*.766,2.791,.005,.024,wetGreen,K.cloth)
    s.box(0,.132,sign*.706,2.779,.005,.014,spar,K.cloth)
    for(let i=-2;i<=2;i++){
      const x=i*.484
      s.beam([x-.076,.141,sign*.733],[x+.007,.141,sign*.69],.024,.008,brass,K.gold)
      s.beam([x+.007,.141,sign*.69],[x+.081,.141,sign*.733],.024,.008,brass,K.gold)
    }
  }
  const blade=(u:number,t:number):Pt=>{
    const base=oar(.718+t*.282)
    const w=.056+.137*Math.sin(Math.PI*t*.805)**.72
    return [base[0]-.44*u*w,base[1]+.035*(1-u*u),base[2]+.895*u*w]
  }
  for(let j=0;j<9;j++)for(const k of sides)d.quad(blade(0,j/9),blade(k,j/9),blade(k,(j+1)/9),blade(0,(j+1)/9),
    j===6?brass:k>0?cedar:0xc58950,j===6?K.gold:K.wood)
}
const trim=0x899590

export function sampan(city:City,g:Build){
  const f=g.at(-112.26,-2.814,132.69)
  strakes(f)
  canopy(city,f)
  rigging(f)
}

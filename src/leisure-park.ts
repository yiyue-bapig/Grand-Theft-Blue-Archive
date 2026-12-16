import {K,type Build} from './geometry'
import {PI,TAU,abs,cos,hypot,mix,sin,smooth,type Pt} from './math'
import {turn,rosette} from './ornament'
import {flocks,canColors} from './leisure-market'
import {Place,ink,jade,cream,red,gold,bronze,cedar,walnut,pair,circle,plaque,sash,type Animate} from './leisure-parts'

function pigeon(site:Place,index:number){
  const ivory=index===2||index===5,body=ivory?0xfff4dd:0x9faebf,wing=ivory?0xf4e4cc:0x677a95
  const plumage=ivory?0xf7e8dd:0x425572
  const bird=site.part(g=>{
    g.oval(0,.138,.008,.086,.099,.151,body,K.plain,13,8)
    g.oval(0,.157,.061,.085,.102,.091,body,K.plain,11,7)
    for(const j of [-1,0,1]){
      const f=g.at(j*.035,.156,-.111,j*-.125)
      f.beam([0,0,0],[0,.043,-.148],.051,.019,wing,K.plain)
      f.beam([0,.032,-.112],[0,.043,-.147],.052,.02,plumage,K.plain)
    }
    for(const s of pair){
      g.rod([s*.031,.025,.015],[s*.027,.092,-.01],.009,0xc66a4c)
      for(const x of [-1,0,1])g.rod([s*.031,.025,.015],[s*.031+x*.024,.012,.055-.009*abs(x)],.005,0xcc7957)
    }
  })
  const head=site.part(g=>{
    g.oval(0,.034,.027,.069,.084,.069,plumage,K.plain,12,7)
    g.oval(0,.069,.026,.065,.041,.069,ivory?0xe0c7b9:0x537f73,K.silk,12,7)
    g.oval(0,.123,.039,.061,.059,.063,plumage,K.plain,13,9)
    g.tube([0,.115,.087],[0,.098,.147],.018,.003,0xd89462,7,K.bronze)
    g.oval(0,.121,.101,.012,.014,.016,cream)
    for(const s of pair){
      g.oval(s*.054,.133,.056,.011,.017,.017,0xea9338)
      g.oval(s*.062,.134,.057,.006,.011,.011,0x222328)
      g.oval(s*.067,.14,.062,.003,.004,.004,cream,K.lamp,5,3)
    }
  },0,.171,.079)
  bird.add(head)
  const wings=pair.map(s=>{
    const part=site.part(g=>{
      g.oval(s*.025,-.04,-.025,.037,.063,.119,wing,K.plain,10,6)
      for(let i=0;i<4;i++){
        const y=-.017*i-.014
        g.tube([s*.026,y,-.016],[s*.046,y-.015,-.201+i*.021],.022,.007,plumage,7)
        if(i<2)g.oval(.052*s,y-.013,-.073,.009,.018,.027,ivory?0xc9bdb0:0x42536d)
      }
    },s*.056,.2,.012)
    bird.add(part)
    return part
  })
  return {bird,head,wings}
}
export function birds(site:Place):Animate{
  // A slim seed kiosk sits off the tiled cycling line. The pigeons remain free.
  site.part(g=>{
    for(const s of pair){
      g.post(s*.183,0,0,.054,.819,cedar,8,K.wood)
      g.post(s*.183,.015,0,.07,.127,bronze,8,K.bronze)
    }
    g.bevel(0,.686,0,.62,.176,.46,jade,K.lacquer,.028)
    g.bevel(0,.852,0,.58,.029,.415,walnut,K.wood,.007)
    g.bevel(0,.887,.192,.613,.257,.046,jade,K.enamel,.013)
    plaque(g,0,.898,.154,.535,.223,'谷物')
    for(let i=-2;i<3;i++){
      g.post(i*.101,.862,-.062,.045,.084,0xc1915c,8,K.wood,.052)
      g.oval(i*.101,.945,-.062,.047,.014,.047,0xf3cd7c)
    }
  },2.43,0,.96,true)
  site.solid(2.43,.96,.58,1.14,.4)
  const group=Array.from({length:6},(_,i)=>pigeon(site,i))
  const target=site.part(g=>circle(g,.64,.023,0xffcc68,K.lamp,36,4))
  const cursor=site.part(g=>circle(g,.191,.032,0xf8ffff,K.lamp))
  const grains=Array.from({length:3},(_,j)=>site.part(g=>{
    for(let i=0;i<22;i++){
      const a=i*2.398+j,r=.087+.31*Math.sqrt(i/22)
      g.oval(cos(a)*r,.017,sin(a)*r,.019,.014,.027,i%4?0xe09f49:0xffde77,K.plain,6,4)
    }
  }))
  return (round,time)=>{
    const r=round?.id==='feed'?round:null
    target.visible=cursor.visible=!!r&&!r.finished&&!r.phase
    if(r&&target.visible){
      const [x,z]=flocks[r.target]
      target.position.set(-x,.026,z)
      target.rotation.y=time*.93
      cursor.position.set(-r.x,.031,r.z)
    }
    grains.forEach((part,i)=>{
      const landed=r?.landed[i]
      const casting=r&&r.phase===1&&r.turn===i&&r.age>=.66&&!landed
      part.visible=!!landed||!!casting
      if(landed){part.position.set(-landed[0],.012,landed[1]);part.scale.setScalar(1)}
      else if(r&&casting){
        const u=r.toss
        part.position.set(mix(-.139,-r.x,u),1.07*(1-u)+1.83*u*(1-u),mix(.453,r.z,u))
        part.scale.setScalar(.078+.92*u)
      }
    })
    group.forEach(({bird,head,wings},i)=>{
      const j=i>>1,s=i%2?1:-1
      const [x,z]=flocks[j],k=r?.order.indexOf(j)??-1,landed=r?.landed[k]
      const nearby=landed&&hypot(x-landed[0],z-landed[1])<.68
      const eating=nearby&&r?k===r.turn?smooth(1.23,1.88,r.age):1:0
      const pace=time*2.4+i*9.71
      const l=mix(-x+.32*s+.091*cos(pace*.68),-(landed?.[0]??0)+.32*s,eating)
      const m=mix(z+.12*s+.15*sin(pace*.41),(landed?.[1]??0)+s*.11,eating)
      const hop=nearby&&r&&k===r.turn?sin(eating*PI):0
      bird.position.set(l,.009+.048*hop+.013*abs(sin(pace*1.38))*(1-eating),m)
      bird.rotation.y=mix(s*(-PI+.23)+.53*sin(pace*.56),-s*1.89,eating)
      head.rotation.x=(.17+.14*sin(pace*1.6))+eating*(.65+.39*cos(pace*3.5))
      head.rotation.y=.28*sin(pace+.44)
      for(let n=0;n<2;n++)wings[n].rotation.z=pair[n]*(.08+.047*sin(pace)+hop*(1.02+.58*sin(time*28)))
    })
  }
}

function can(g:Build,col:number){
  turn(g,[[0,.032],[.009,.039],[.024,.044],[.129,.044],[.144,.038],[.15,.038]],col,K.enamel,16)
  g.post(0,.147,0,.041,.006,0xcededa,16,K.panel)
  g.post(0,.154,.008,.009,.002,ink,8,K.panel)
  g.post(0,.133,0,.043,.007,cream,16)
  g.post(0,.028,0,.045,.006,gold,16,K.bronze)
  rosette(g.at(0,.084,-.043,PI),cream,.03,0,6)
}
export function vending(site:Place):Animate{
  site.part(g=>{
    g.bevel(0,.03,0,1.43,2.174,.823,jade,K.enamel,.073)
    g.bevel(0,.067,-.388,1.31,2.05,.121,cream,K.enamel,.041)
    g.bevel(0,.771,-.444,1.188,1.05,.067,ink,K.darkGlass,.025)
    for(const j of [0,1,2]){
      const y=.812+j*.323
      g.bevel(0,y,-.484,1.112,.053,.077,bronze,K.enamel,.016)
      g.box(0,y+.266,-.485,1.102,.024,.024,0xffefa4,K.lamp)
      for(let i=0;i<9;i++){
        const x=.122*(4-i)
        can(g.at(x,y+.056,-.498),canColors[Math.floor(i/3)])
        g.bevel(x,y+.009,-.534,.088,.028,.021,cream,K.enamel,.006)
      }
    }
    plaque(g,0,1.865,-.467,1.153,.219,'冰镇饮品')
    g.bevel(-.434,.39,-.466,.219,.331,.112,ink,K.panel,.015)
    g.box(-.434,.652,-.529,.123,.017,.022,0x94f6d3,K.lamp)
    g.box(-.434,.532,-.529,.086,.014,.026,bronze,K.bronze)
    g.bevel(.098,.28,-.474,.773,.315,.084,ink,K.rubber,.024)
    g.bevel(.098,.25,-.562,.856,.088,.263,jade,K.enamel,.021)
    for(const s of pair){
      for(const j of pair)g.bevel(.56*s,0,.312*j,.153,.134,.155,walnut,K.rubber,.02)
      for(let i=0;i<8;i++)g.bevel(.713*s,.207+i*.043,.08,.019,.012,.37,ink,K.panel,.004)
    }
  },0,0,1.091,true)
  site.solid(0,1.09,1.421,2.2,.856)
  const glow=site.part(g=>sash(g,0,0,0,.357,.94))
  const cans=canColors.map(c=>site.part(g=>can(g,c)))
  return (round,t)=>{
    const r=round?.id==='vend'?round:null
    glow.position.set((1-(r?r.choice:Math.floor(t*.47)%3))*.366,1.289,.531)
    cans.forEach((m,i)=>{
      m.visible=!!r&&r.choice===i&&(r.phase===1||r.taken&&r.age<.36)
      if(!m.visible||!r)return
      const u=r.phase===1?unitDrop(r.age):1
      m.position.set(.081,.344+(1-u)*.197,.565-.076*u)
      m.rotation.z=(u-.5)*PI
    })
  }
}
function unitDrop(t:number){return smooth(.07,.49,t)-.16*sin(smooth(.49,.61,t)*PI)}

function football(g:Build){
  const d=.133
  g.oval(0,0,0,d,d,d,0xf9ebd6,K.rubber,20,12)
  for(let j=0;j<12;j++){
    const y=j<2?j===0?1:-1:j%2?.447:-.447,phi=(j-2)*PI/5
    const h=Math.sqrt(1-y*y),normal:Pt=[h*cos(phi),y,h*sin(phi)]
    const p=(a:number,r:number):Pt=>{
      const k=r*cos(a),v=r*sin(a),u=Math.sqrt((d+.002)**2-r*r)
      return [u*normal[0]-k*sin(phi)-v*y*cos(phi),u*y+v*h,u*normal[2]+k*cos(phi)-v*y*sin(phi)]
    }
    const id=j<2?0:j%2?PI/5:0
    for(let i=0;i<5;i++){
      const a=id+TAU*i/5,b=id+TAU*(i+1)/5
      const v=p(a,.049),w=p(b,.049)
      g.tri(p(0,0),w,v,ink,K.rubber)
      g.rod(v,p(a,.084),.0018,ink,K.rubber,4)
    }
  }
}
export function goal(site:Place):Animate{
  site.part(g=>{
    for(const s of pair){
      g.tube([s*1.8,0,0],[s*1.8,1.68,0],.051,.051,cream,10,K.enamel)
      g.beam([s*1.8,.043,1.1],[s*1.8,1.68,0],.045,.047,jade,K.panel)
      g.beam([s*1.8,.043,1.1],[s*1.8,.043,0],.056,.058,jade,K.panel)
      for(const h of [.219,.935,1.497])g.post(s*1.8,h,0,.053,.099,red,10,K.enamel)
      for(let i=1;i<9;i++){
        const y=1.658*i/9
        g.rod([s*1.8,y,0],[s*1.8,y,1.07-.62*y],.006,cream)
      }
    }
    g.tube([-1.82,1.67,0],[1.82,1.67,0],.054,.054,cream,10,K.enamel)
    g.rod([-1.82,.04,1.07],[1.82,.04,1.07],.031,jade,K.enamel)
    for(let i=-10;i<=10;i++)g.rod([i*.18,.039,1.07],[i*.18,1.667,.025],.006,cream)
    for(let j=1;j<10;j++)g.rod([-1.8,.163*j,1.079-.103*j],[1.8,.163*j,1.079-.103*j],.006,cream)
    for(const x of [-1.2,0,1.2])g.flat(x,.052,0,1.186,.061,cream,K.line)
    circle(g.at(.142,.032,-5.93),.38,.044,cream,K.line)
    for(const s of pair)g.flat(2.09*s,.036,-2.86,.046,5.742,cream,K.line)
  },0,0,6.36,true)
  site.solid(0,6.93,3.64,1.64,.86)
  const ball=site.part(football,.14,.14,.43,true)
  const mark=site.part(g=>{
    for(const s of pair)g.rod([s*.138,.354,.02],[s*.139,.74,.02],.012,bronze,K.bronze)
    g.bevel(0,.676,.007,.364,.085,.077,jade,K.panel,.012)
    for(const [rad,col] of [[.412,gold],[.335,red],[.25,cream],[.18,red],[.084,gold]]){
      const z=-.029+rad*.055
      g.tube([0,0,z],[0,0,z-.013],rad,rad,col,32,K.enamel)
    }
  })
  const shadow=site.part(g=>g.post(0,0,0,.125,.002,0x6e765e,13,K.paving))
  return (round,t)=>{
    const r=round?.id==='kick'?round:null
    ball.position.set(r?.ballX??.14,(r?.ballY??.14)+.016,r?.ballZ??.43)
    ball.rotation.x=r?.spin??0
    ball.rotation.y=r?.x??0
    shadow.position.set(ball.position.x,.033,ball.position.z)
    shadow.scale.setScalar(.92-.28*Math.min(1,ball.position.y))
    mark.position.set(-(r?.target??sin(t)*1.12),.93,6.36)
    mark.rotation.y=r?.phase===3&&r.bull?PI*4*smooth(0,.78,r.age-.53-r.flight):0
  }
}

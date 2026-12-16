import {K,type Build} from './geometry'
import {PI,half} from './math'
import {compact} from './build-mode'
import {face,ivory,ink,numeral,sides} from './venue-trim'
import type {Interior} from './venue-decor'

const petrol=0x145865,steel=0x98afb4,orange=0xfa9939,graphite=0x26343d,mint=0x9afbef
const kraft=[0xc88751,0xd49a5b,0xe3b982,0xc49870,0xe9d2ad]

function box(f:Build,n:number){
  const w=.48+n%3*.085,h=.31+n%4*.065,d=.4+n%2*.137
  f.box(0,0,0,w,h,d,kraft[n%5],K.wood)
  f.flat(0,h+.002,0,.069,d,0xeac17e,K.enamel)
  face(f,0,h-.099,d/2+.002,.069,.099,0xeac17e)
  face(f,-.122,.086,d/2+.002,.172,.104,ivory)
  face(f,-.168,.158,d/2+.004,.067,.019,n%2?orange:petrol)
  for(let i=0;i<(compact?3:7);i++)face(f,-.196+i*.022,.101,d/2+.004,i%3?.009:.018,.039,graphite)
  f.flat(w*.252,h+.002,.008,.13,.207,ivory,K.enamel)
}
function rack(f:Build,n:number){
  f.collider(0,0,0,5.67,3.36,1.44,'prop','metal').noClimb=true
  for(const s of sides){
    for(const x of [-2.78,0,2.78]){
      f.box(x,0,s*.665,.092,3.39,.094,petrol,K.panel)
      f.box(x,0,s*.665,.133,.414,.128,orange,K.panel)
    }
    f.beam([s*2.78,.21,-.654],[0,3.11,-.654],.062,.051,steel,K.panel)
    f.beam([s*2.78,3.11,-.671],[0,.21,-.671],.062,.051,steel,K.panel)
  }
  for(let i=0;i<3;i++){
    const y=.27+i*1.099
    f.box(0,y-.127,0,5.56,.127,1.354,orange,K.panel)
    f.box(0,y-.03,0,5.46,.03,1.292,steel,K.panel)
    for(const s of sides){
      const a=f.at(1.39*s,y,0),id=n*2+i+(s>0?3:0)
      face(a,0,-.11,.681,.26,.091,ivory)
      face(a,-.061,-.094,.683,.098,.06,petrol)
      for(const x of [-.841,0,.841])a.box(x,0,0,.161,.114,1.12,0xaf7650,K.wood)
      a.box(0,.114,0,2.266,.042,1.133,0xe6ba83,K.wood)
      for(let k=-1;k<=1;k++){
        if(k===1&&id%4===0)continue
        const b=a.at(k*.738,.156,.211,.052*((id+k)%4-2))
        box(b,id+k+1)
        if((id+k+1)%4===0)box(b.at(0,.31,0),id+k+2)
      }
    }
  }
}

// Both belt ends cover the full length of a parcel on either side of the seam.
function conveyor(r:Interior,x:number,reverse:boolean){
  const f=r.g.at(x,0,-2,reverse?PI:0)
  f.collider(0,0,0,1.7,1.03,11.32,'prop','metal').camera=false
  f.box(0,.652,0,1.344,.12,10.96,graphite,K.rubber)
  for(let i=-20;i<=20;i++){
    const z=i*.213
    f.tube([-.658,.75,z],[.658,.75,z],.092,.092,i%3?steel:0x718894,compact?6:8,K.panel)
  }
  for(const s of sides){
    for(let i=-2;i<=2;i++){
      f.box(s*.62,.027,i*2.21,.124,.719,.131,petrol,K.panel)
      f.box(s*.62,0,i*2.21,.201,.069,.193,graphite,K.rubber)
    }
    f.box(s*.707,.611,0,.123,.313,11.02,petrol,K.panel)
    f.box(s*.707,.891,0,.132,.042,11.02,orange,K.enamel)
    const end=f.at(0,0,s*5,s>0?0:PI)
    end.bevel(0,0,0,1.682,1.599,1.305,petrol,K.panel,.066)
    face(end.at(0,0,0,PI),0,.711,.656,1.295,.706,graphite,K.rubber)
    face(end,0,1.362,.658,1.393,.058,orange)
    for(let j=0;j<6;j++)face(end,0,.21+j*.073,.658,1.104,.034,graphite)
    end.box(0,1.598,0,1.543,.028,1.164,steel,K.panel)
    f.collider(0,0,s*5,1.682,1.599,1.305,'prop','metal').noClimb=true
    f.box(s*.765,.451,0,.192,1.622,.794,ink,K.panel)
    f.box(s*.664,.953,0,.022,1.029,.051,mint,K.lamp)
  }
  f.collider(0,0,0,1.728,2.156,.807,'prop','metal').noClimb=true
  f.bevel(0,1.97,0,1.757,.191,.851,orange,K.panel,.045)
  f.box(0,1.93,0,1.32,.041,.157,mint,K.lamp)
  // Scanning head travels on rails under the hood, with a matching
  // position indicator on its front lip. Both stop in a power outage.
  for(const s of sides){
    f.rod([s*.49,1.809,-.368],[s*.49,1.809,.368],.026,steel,K.bronze)
    for(const t of sides)f.box(s*.49,1.766,t*.354,.094,.209,.077,graphite,K.panel)
    f.box(s*.732,1.04,.422,.144,.776,.035,graphite,K.panel)
    for(let j=0;j<6;j++)f.box(s*.732,1.116+.101*j,.448,.084,.067,.019,j<4?mint:orange,K.lamp)
  }
  r.motion.move(f,'scanner',reverse?PI:0,()=>{
    f.bevel(0,1.733,0,1.216,.143,.139,steel,K.bronze,.02)
    f.box(0,1.692,0,1.108,.046,.078,mint,K.lamp)
  })
  for(const s of sides){
    const out=f.at(0,0,4.96*s,s>0?0:PI)
    out.box(0,1.625,0,.649,.279,.332,graphite,K.panel)
    face(out,0,1.663,.169,.572,.205,petrol)
    numeral(out,-.139,1.674,.175,0,.173,mint)
    numeral(out,.023,1.674,.175,x<0?1:2,.173,mint)
    face(out,.206,1.742,.177,.071,.072,orange,K.lamp)
  }
  for(let j=0;j<5;j++){
    const a=f.at((j%3-1)*.153,.843,0)
    r.motion.move(a,'parcel',j/5+(reverse?.094:.016),()=>box(a,j+(reverse?2:0)))
  }
  r.stop(x+(x<0?1.67:-1.67),.43,'sort','查看分拣线快递单',1.36)
}
function dock(f:Build,id:number){
  f.block(0,0,0,4.564,3.422,.252,graphite,K.rubber,'prop','metal').noClimb=true
  for(let j=0;j<13;j++){
    const y=.097+j*.216
    face(f,0,y,.128,4.08,.203,steel)
    face(f,0,y,.129,4.08,.022,0x68858a)
  }
  for(const s of sides){
    f.box(s*2.081,0,.134,.203,3.152,.146,petrol,K.panel)
    for(let i=0;i<6;i++)face(f,s*2.081,.141+i*.218,.209,.195,.114,orange)
    f.box(s*1.06,1.44,.132,1.26,.383,.044,graphite,K.panel)
    face(f,s*1.06,1.491,.158,1.124,.273,0x466777,K.enamel)
    f.flat(s*1.96,.005,1.27,.077,2.07,orange,K.enamel)
    f.box(s*1.334,3.089,.17,.931,.06,.142,ivory,K.lamp)
  }
  f.box(0,2.873,.123,4.531,.548,.128,petrol,K.panel)
  numeral(f,-.148,2.951,.19,0,.383,ivory)
  numeral(f,.148,2.951,.19,id,.383,ivory)
}
function trolley(f:Build){
  f.collider(0,0,0,1.33,1.668,.952,'prop','metal').camera=false
  f.box(0,.181,0,1.34,.113,.938,petrol,K.panel)
  for(const s of sides){
    for(const t of sides){
      f.tube([s*.54-.053,.104,t*.36],[s*.54+.053,.104,t*.36],.104,.104,graphite,9,K.rubber)
      f.post(s*.64,.284,t*.428,.035,1.38,steel,7,K.panel)
    }
    for(let i=1;i<7;i++)f.box(s*.64,.294+i*.22,0,.038,.028,.904,steel,K.panel)
    for(let i=0;i<2;i++)box(f.at(s*.309,.294+i*.375,0),i?3:1)
  }
  f.box(0,1.582,-.428,1.318,.073,.073,orange,K.panel)
  for(let i=-4;i<=4;i++)f.box(i*.14,.29,-.428,.026,1.321,.022,steel,K.panel)
}
function lockers(g:Build){
  const f=g.at(-4.39,0,8.53)
  f.block(0,0,0,4.517,2.296,.771,ink,K.panel,'prop','metal').noClimb=true
  for(let j=-3;j<=3;j++)for(let i=0;i<4;i++){
    const x=j*.633,y=.112+i*.509
    if(!j&&i===2){
      face(f,0,y,.389,.49,.411,petrol)
      face(f,0,y+.059,.392,.382,.297,mint,K.lamp)
      for(let k=0;k<3;k++)face(f,-.033,y+.114+k*.078,.394,.241,.026,petrol)
    }else{
      face(f,x,y,.39,.615,.489,(i+j)%3?ivory:0x8bc4c2)
      face(f,x+.232,y+.177,.394,.036,.134,ink)
      face(f,x-.23,y+.372,.394,.108,.062,orange)
    }
  }
  f.box(0,2.199,.04,4.613,.153,.96,petrol,K.panel)
  f.box(0,2.18,.458,4.465,.031,.067,mint,K.lamp)
  f.flat(0,.005,1.382,3.981,.069,orange,K.enamel)
}

// 'garage' remains the persistent address key for existing map links.
export function depot(r:Interior){
  const g=r.g
  const desk=r.desk(3.51,8.763)
  const scale=desk.at(-.956,0,0)
  scale.bevel(0,0,0,.831,.114,.709,petrol,K.panel,.023)
  scale.box(0,.114,0,.804,.036,.682,steel,K.panel)
  face(scale,0,.027,.356,.293,.066,mint,K.lamp)
  box(scale.at(0,.15,0,-.1),1)
  // Label printer with a protruding run of barcoded stock.
  const labels=desk.at(-.136,0,.084,-.18)
  labels.bevel(0,0,0,.451,.283,.372,graphite,K.panel,.046)
  labels.bevel(0,.163,0,.459,.118,.376,petrol,K.enamel,.029)
  labels.box(0,.091,.192,.362,.061,.031,ink,K.rubber)
  labels.quad([-.136,.006,.341],[.136,.006,.341],[.136,.117,.196],[-.136,.117,.196],ivory,K.cloth)
  for(let j=-5;j<=5;j++){
    const x=.019*j
    labels.beam([x,.04,.303],[x,.097,.229],j%2?.007:.013,.003,graphite,K.enamel)
  }
  g.box(3.51,2.871,8.763,3.398,.115,.479,petrol,K.panel)
  g.box(3.51,2.853,8.763,3.29,.021,.368,ivory,K.lamp)
  lockers(g)
  r.stop(-4.39,9.94,'locker','查询待送包裹',1.45)
  for(const s of sides){
    g.post(3.51+s*1.359,2.969,8.763,.022,1.231,steel,7,K.panel)
    dock(g.at(s*4.5,0,-11.724),s<0?1:2)
    conveyor(r,s*4.5,s<0)
    for(let j=0;j<2;j++)rack(g.at(s*12.7,0,-6.09+j*6.59,-s*half),j+(s>0?2:0))
    trolley(g.at(s*8.619,0,-6.36,-s*.37))
    trolley(g.at(s*8.016,0,4.197,s*.341))
    r.seat(g.at(s*11.986,0,8.39,-s*half),3.22,petrol)
    for(let i=-5;i<=4;i++)g.flat(s*1.441,.005,i*1.93,.081,1.269,ivory,K.enamel)
    for(const n of [2.99,6.024])g.flat(s*n,.005,-2,.069,12.213,orange,K.enamel)
    for(let j=0;j<3;j++){
      const z=3.51-j*4.21
      g.beam([0,.006,z],[s*.618,.006,z+.485],.098,.007,ivory,K.enamel)
    }
  }
}

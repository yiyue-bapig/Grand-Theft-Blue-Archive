import {Build,K} from './geometry'
import {cos,sin,TAU,tint} from './math'
import {furniture,palettes,type Piece} from './home-plan'
import {compact} from './build-mode'
import {face} from './venue-trim'

const gold=0xe8b755,ivory=0xfff7d5,ink=0x213852,leaf=0x388b6d
const two=[-1,1]

function legs(g:Build,w:number,d:number,h:number,c:number){
  for(const a of two)for(const b of two){
    const x=a*(w/2-.087),z=b*(d/2-.087)
    g.post(x,0,z,.037,h,c,6,K.wood,.052)
    g.post(x,.014,z,.041,.056,gold,6,K.bronze)
    g.post(x,h-.088,z,.061,.059,c,8,K.wood,.054)
    g.post(x,h-.044,z,.058,.014,gold,8,K.bronze)
  }
}
function book(g:Build,x:number,y:number,z:number,c:number){
  g.bevel(x,y,z,.239,.032,.163,c,K.cloth,.009)
  g.box(x,y+.008,z+.004,.228,.018,.166,ivory,K.plain)
  g.flat(x,y+.033,z,.098,.031,gold,K.gold)
  face(g,x+.069,y+.007,z+.088,.017,.021,gold,K.cloth)
}
function leafPanel(g:Build,base:number,x:number,r:number,c:number){
  for(let i=0;i<5;i++){
    const a=i*TAU/5
    g.oval(x+cos(a)*r*.57,base+sin(a)*r*.57,.034,r*.411,r*.42,.011,c,K.cloth,6,3)
  }
  g.oval(x,base,.048,r*.224,r*.224,.009,gold,K.gold,6,3)
}
function landscape(g:Build,col:number,night:boolean){
  g.box(0,0,0,.757,.61,.048,night?ink:ivory,K.cloth)
  g.oval(.167,.435,.023,.083,.083,.009,night?ivory:0xea724b,K.plain,10,5)
  for(let i=0;i<3;i++){
    const x=i*.204-.213,y=.22+.19*sin(i*2.32)
    g.tri([x-.156,.053,.028],[x+.029,y,.028],[x+.164,.053,.028],tint(col,1.23),K.cloth)
    g.tri([x-.163,.042,.03],[x+.027,y+.02,.03],[x+.101,.042,.03],col,K.cloth)
  }
  g.box(0,.011,.028,.712,.058,.009,night?0x388197:0x6cb3d8,K.cloth)
  g.box(-.285,.364,.029,.045,.095,.006,0xce4342,K.lacquer)
}
export function decorate(g:Build,p:Piece){
  const {w,d}=furniture[p.kind],{wood,trim,cloth,accent}=palettes[p.style]
  if(p.kind==='rug'){
    g.bevel(0,.004,0,w,.007,d,accent,K.cloth,.004)
    g.box(0,.011,0,w-.183,.0016,d-.183,trim,K.cloth)
    g.box(0,.013,0,w-.248,.0016,d-.248,cloth,K.cloth)
    for(let i=0;i<8;i++){
      const a=TAU*i/8
      g.at(0,0,0,a).oval(0,.015,.426,.114,.002,.323,trim,K.cloth,8,3)
      g.at(0,0,0,a).oval(0,.017,.386,.073,.002,.196,accent,K.cloth,7,3)
    }
    g.post(0,.016,0,.118,.005,gold,12,K.cloth)
    for(const s of two)for(let j=-9;j<=9;j++)g.box(s*(w/2-.034),.004,j*.114,.136,.004,.033,trim,K.cloth)
    for(const i of two)for(const j of two){
      const a=g.at(i*(w*.5-.387),.017,j*(d*.5-.387),TAU/8)
      a.flat(0,0,0,.283,.283,trim,K.cloth)
      a.flat(0,.001,0,.188,.188,accent,K.cloth)
      a.post(0,.001,0,.038,.003,gold,8,K.bronze)
    }
    return
  }
  if(p.kind==='chair'){
    legs(g,w,d,.377,wood)
    g.bevel(0,.347,0,w,.082,d,wood,K.wood,.027)
    g.bevel(0,.423,.015,w-.063,.06,d-.068,cloth,K.cloth,.024)
    for(const s of two)g.post(.246*s,.37,-.244,.036,.525,wood,7,K.wood)
    for(let i=-2;i<=2;i++)g.box(i*.085,.458,-.249,.027,.365,.024,wood,K.wood)
    g.bevel(0,.774,-.242,.58,.149,.077,wood,K.wood,.035)
    g.bevel(0,.818,-.198,.311,.059,.012,gold,K.gold,.006)
    for(const s of two){
      g.beam([s*.219,.151,-.223],[s*.219,.151,.214],.042,.038,wood,K.wood)
      g.post(s*.246,.701,-.244,.041,.041,gold,6,K.bronze)
      g.box(0,.316,.238*s,.469,.046,.029,accent,K.lacquer)
    }
    g.box(0,.229,-.235,.462,.039,.039,wood,K.wood)
    return
  }
  if(p.kind==='sofa'||p.kind==='arm'){
    legs(g,w,d,.228,wood)
    g.bevel(0,.118,0,w-.046,.193,d-.036,wood,K.wood,.032)
    g.bevel(0,.281,0,w,.055,d-.032,gold,K.bronze,.017)
    g.bevel(0,.297,-.318,w-.071,.67,.218,cloth,K.cloth,.087)
    for(const s of two){
      const edge=(w-.146)/2*s
      g.bevel(edge,.309,.035,.146,.333,d-.108,accent,K.cloth,.058)
      g.bevel(edge,.627,.033,.155,.068,d-.083,wood,K.wood,.031)
      g.bevel(edge,.677,.037,.09,.026,.465,gold,K.bronze,.011)
    }
    const n=p.kind==='sofa'?2:1,b=(w-.31)/n
    for(let i=0;i<n;i++){
      const x=(i-.5*(n-1))*b
      g.bevel(x,.326,.097,b-.009,.157,d-.217,cloth,K.cloth,.069)
      g.bevel(x,.482,-.238,b-.031,.391,.172,trim,K.cloth,.074)
      leafPanel(g.at(x,0,-.183),.686,0,.109,cloth)
      g.rod([x-b*.381,.417,.421],[x+b*.381,.417,.421],.007,trim,K.cloth,5)
      for(const s of two){
        g.box(x+s*b*.338,.579,-.149,.007,.217,.009,cloth,K.cloth)
        g.oval(x+s*b*.338,.681,-.136,.018,.018,.009,accent,K.lacquer,6,3)
      }
    }
    return
  }
  if(p.kind==='shelf'){
    g.bevel(0,.054,-.201,w,1.818,.044,wood,K.wood,.015)
    for(const s of two)g.box(s*(w-.069)*.5,0,0,.069,1.884,d,wood,K.wood)
    for(let j=0;j<=5;j++){
      const y=.056+.354*j
      g.bevel(0,y,0,w,.058,d,wood,K.wood,.01)
      g.box(0,y+.024,d*.5,w-.046,.01,.004,gold,K.gold)
      if(j===5)continue
      for(let k=0;k<12;k++){
        const x=(k-5.5)*.107,h=.187+.081*(.5+.5*sin(k*3.718+j*1.62))
        if(j%2===0&&k>7)continue
        const c=[cloth,accent,0xb45943,ivory,0x439d8a][(k*2+j*3)%5]
        g.box(x,y+.058,.026,.097,h,.257,c,K.cloth)
        face(g,x,y+.108,.157,.077,.013,gold,K.gold)
        face(g,x,y+.067+h*.62,.157,.057,.039,wood,K.cloth)
        if(!compact)face(g,x,y+.08,.157,.075,.007,trim,K.cloth)
      }
      if(j%2===0)for(let k=0;k<4;k++)book(g,.431,y+.061+.032*k,.035,k%2?cloth:accent)
    }
    return
  }
  if(p.kind==='divider'){
    for(let j=-1;j<=1;j++){
      const panel=g.at(j*.628,0,0,-j*.113)
      panel.bevel(0,.142,0,.628,1.608,.071,wood,K.wood,.02)
      panel.box(0,.216,0,.536,1.455,.082,trim,K.cloth)
      for(const s of two){
        const f=panel.at(0,0,0,s>0?0:Math.PI)
        f.box(0,.308,.042,.453,1.288,.012,cloth,K.cloth)
        f.rod([-.159,.34,.06],[.035,1.377,.06],.012,accent,K.plain)
        for(let k=0;k<4;k++){
          const x=.09*(k%2?1:-1)
          f.rod([-.127+.041*k,.561+k*.194,.062],[x,.653+k*.194,.062],.006,accent,K.plain,4)
          leafPanel(f.at(0,0,.041),.683+.194*k,x,.084,ivory)
        }
      }
      for(const s of two)panel.box(.219*s,0,0,.074,.151,.281,wood,K.wood)
      for(const s of two){
        panel.box(s*.279,.186,0,.013,1.52,.092,gold,K.bronze)
        panel.rod([-.29,1.678,s*.05],[.29,1.678,s*.05],.008,gold,K.bronze,5)
      }
      if(j===0)for(const s of two)for(const y of [.36,1.298]){
        panel.post(s*.313,y,0,.024,.179,gold,7,K.bronze)
        panel.box(s*.311,y+.034,0,.161,.09,.098,gold,K.bronze)
      }
    }
    return
  }
  if(p.kind==='lamp'){
    g.post(0,.001,0,.241,.084,wood,8,K.wood,.195)
    g.post(0,.084,0,.067,1.321,wood,8,K.wood,.034)
    g.post(0,1.093,0,.184,.479,p.on?0xffd484:cloth,6,p.on?K.lamp:K.cloth,.225)
    for(const y of [1.073,1.577])g.post(0,y,0,.245,.037,accent,6,K.lacquer)
    g.post(0,1.614,0,.175,.062,gold,6,K.gold,.036)
    for(let j=0;j<6;j++){
      g.at(0,0,0,j*TAU/6).rod([.184,1.078,0],[.225,1.579,0],.012,wood,K.wood,4)
      const f=g.at(0,0,0,(j+.5)*TAU/6)
      for(const s of two){
        f.rod([0,1.163,.172],[s*.069,1.302,.181],.007,accent,K.lacquer,4)
        f.rod([s*.069,1.302,.181],[0,1.491,.198],.007,accent,K.lacquer,4)
      }
      f.oval(0,1.314,.181,.031,.035,.016,gold,K.bronze,7,4)
    }
    g.post(0,.169,0,.071,.021,gold,8,K.bronze)
    g.post(0,.989,0,.079,.086,wood,8,K.wood,.044)
    return
  }
  if(p.kind==='plant'){
    g.post(0,.004,0,.176,.448,cloth,12,K.enamel,.238)
    g.post(0,.397,0,.252,.064,accent,12,K.enamel)
    g.post(0,.461,0,.214,.013,wood,12,K.wood)
    for(const y of [.119,.348])g.post(0,y,0,.18+y*.146,.017,gold,12,K.bronze)
    g.rod([0,.459,0],[.047,1.217,0],.043,wood,K.wood,7)
    for(let i=0;i<8;i++){
      const tree=g.at(0,0,0,i*2.401),y=.778+i*.069
      tree.rod([0,y-.202,0],[.188,y,0],.017,wood,K.wood,5)
      tree.oval(.191,y,0,.197,.103,.136,i%2?leaf:0x66a970,K.leaf,7,4)
      if(p.on){
        const c=i%2?0xffac95:ivory
        if(compact)tree.oval(.279,y+.08,.015,.073,.063,.074,c,K.petal,6,3)
        else{
          const bloom=tree.at(.266,y+.089,.017,TAU*.25)
          for(let k=0;k<5;k++){
            const a=TAU*k/5
            bloom.oval(cos(a)*.047,sin(a)*.047,0,.041,.041,.025,c,K.petal,6,3)
          }
          bloom.oval(0,0,.027,.025,.024,.016,gold,K.petal,6,3)
        }
      }
    }
    return
  }
  if(p.kind==='easel'){
    for(const s of two)g.rod([s*.378,0,.213],[s*.176,1.608,-.079],.033,wood,K.wood,5)
    g.rod([0,.016,-.353],[0,1.524,-.105],.039,wood,K.wood,5)
    g.bevel(0,.714,.126,.91,.076,.133,wood,K.wood,.021)
    g.box(0,.778,.043,.841,.751,.095,wood,K.wood)
    landscape(g.at(0,.84,.112),p.on?0x91b1cc:accent,p.on)
    for(let i=0;i<5;i++)g.post(.084+i*.072,.792,.155,.027,.014,[cloth,accent,gold,0xbf5250,ivory][i],7,K.lacquer)
    g.beam([-.371,.799,.163],[-.071,.801,.137],.014,.017,ink,K.wood)
    g.tube([-.072,.801,.137],[-.022,.801,.133],.019,.004,accent,6,K.cloth)
    return
  }
  const tea=p.kind==='tea',low=p.kind==='table',y=low?.442:tea?.852:.766
  legs(g,w,d,y,wood)
  g.bevel(0,y-.129,0,w-.089,.134,d-.063,accent,K.lacquer,.018)
  g.bevel(0,y,0,w,.064,d,wood,K.wood,.021)
  g.box(0,y+.018,d*.5,w-.039,.012,.008,gold,K.gold)
  const top=g.at(0,y+.064,0)
  if(tea){
    g.bevel(0,.139,0,w-.147,.603,d-.094,wood,K.wood,.023)
    for(const s of two){
      g.bevel(s*.269,.198,.297,.497,.472,.042,cloth,K.lacquer,.018)
      g.oval(s*.095,.43,.331,.027,.027,.014,gold,K.gold,6,3)
      top.post(s*.375,0,.114,.056,.101,ivory,8,K.enamel,.074)
      top.post(s*.375,.101,.114,.064,.005,wood,8,K.plain)
    }
    top.oval(0,.145,0,.177,.139,.151,accent,K.enamel,10,6)
    top.post(0,.264,0,.111,.04,cloth,10,K.enamel,.059)
    top.oval(0,.31,0,.029,.031,.029,gold,K.bronze)
    top.tube([.073,.106,0],[.259,.226,0],.067,.03,accent,8,K.enamel)
    for(let i=0;i<8;i++){
      const a=i*TAU/8,b=(i+1)*TAU/8
      top.rod([-.177+.074*cos(a),.149+.095*sin(a),0],[-.177+.074*cos(b),.149+.095*sin(b),0],.018,accent,K.enamel,5)
    }
  }else if(low){
    top.post(0,0,0,.214,.034,ivory,14,K.enamel,.257)
    for(let i=0;i<6;i++)top.oval(.14*cos(i*TAU/6),.081,.14*sin(i*TAU/6),.062,.049,.062,i%2?gold:0xf5cbad,K.cloth,7,4)
  }else{
    for(let i=0;i<4;i++)book(top,-.583,i*.032,-.076,i%2?accent:cloth)
    const page=top.at(0,0,.041,.16)
    page.bevel(0,.002,0,.518,.026,.328,ivory,K.cloth,.01)
    page.flat(0,.029,0,.012,.308,wood,K.cloth)
    for(let j=0;j<5;j++)for(const s of two)page.flat(.13*s,.029,.048*j-.097,j===4?.119:.173,.006,ink,K.cloth)
    top.rod([.019,.039,.038],[.225,.039,-.058],.009,ink,K.lacquer)
    top.tube([.019,.039,.038],[-.012,.032,.052],.009,.001,gold,5,K.bronze)
    for(const s of two){
      g.bevel(s*.446,.644,.36,.803,.103,.041,wood,K.wood,.009)
      g.box(s*.446,.68,.395,.127,.022,.026,gold,K.bronze)
    }
    top.post(.572,0,-.129,.078,.169,cloth,9,K.enamel)
    for(let k=-1;k<=1;k++)top.rod([.57,.084,-.135],[.57+.086*k,.316,-.135],.01,wood,K.wood,5)
  }
}

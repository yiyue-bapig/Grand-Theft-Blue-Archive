import { Build, K } from '../geometry'
import { ladder, railing, sides } from '../craft'
import type { City } from '../city'
import { PI, TAU, half, sin, cos, max, min, mix, type Pt, type XZ } from '../math'
import { veneer } from './eastTrim'

// Matte enamel plates, dark steel and a restricted palette for service markings.
const steel=0x222936, rubber=0x141c26, rib=0x455269, zinc=0x81909c, pipe=0x9db0bc
const shell=0xebece6, yellow=0xffbd29, em=0xffd555, white=0xe4faff

export function warning(g:Build,x:number,y:number,z:number,w:number,h:number,n=5){
  veneer(g,x,y,z,w,h,yellow)
  for(let j=0;j<n;j++){
    const u=x-w*.5+(j+.036)*w/n,a=w*.398/n,b=w*.424/n
    g.quad([u,y,z+.008],[u+a,y,z+.008],[u+a+b,y+h,z+.008],[u+b,y+h,z+.008],rubber)
  }
}

function lightbox(f:Build,w:number,h:number,label:string){
  const g=f.detail(1)
  g.box(0,-h*.58,0,w+.272,1.16*h,.194,steel)
  g.box(0,-h*.483,.062,w,.966*h,.112,rubber)
  g.box(-.481*w,-h*.435,.123,.118,.87*h,.041,yellow,K.lamp)
  g.sign(0,-h*.437,.146,w*.87,.865*h,label,0xffde81,rubber,'plate')
  g.box(.157*w,h*.51,.102,w*.53,.054,.046,white,K.lamp)
  const n=g.detail(2)
  for(let j=0;j<3;j++)n.box(-w*.45+j*.19,h*.481,.129,.121,.066,.044,zinc)
}

function stencil(g:Build){
  // Service chevrons are enamel inserts, not a tiled texture.
  const f=g.detail(2)
  for(let i=0;i<3;i++){
    const x=i*.186-.205
    f.quad([x,0,0],[x+.103,0,0],[x+.226,.213,0],[x+.122,.213,0],yellow)
  }
  veneer(f,-.041,-.118,.011,.681,.064,shell)
  veneer(f,-.206,-.252,.011,.351,.038,zinc)
}

function cooler(g:Build,w:number){
  const f=g.detail(1),n=g.detail(2)
  g.box(0,0,0,w,1.62,.521,steel)
  g.collider(0,0,.076,w,1.647,.667,'prop','metal')
  f.box(0,.144,.254,w-.168,1.283,.097,rubber)
  for(let j=0;j<7;j++){
    f.box(0,.269+j*.154,.328,w-.235,.064,.168,0x586574)
    n.box(0,.316+j*.154,.396,w-.242,.013,.03,zinc)
  }
  for(const s of sides){
    f.box((w*.5-.07)*s,.096,.319,.139,1.415,.156,shell)
    n.box((w*.5-.07)*s,.203,.403,.087,.238,.037,yellow)
  }
  f.box(0,1.468,.159,w+.107,.179,.535,shell)
}

// An exposed riser with flanged couplings, stand-off brackets and jogged ends.
function riser(g:Build,h:number,wide:boolean){
  const f=g.detail(1),n=g.detail(2)
  const w=wide?1.422:.966
  g.box(0,.263,.106,w,h-.334,.279,steel)
  g.collider(0,.251,.333,w,h-.334,.738,'wall','metal').noClimb=true
  f.box(0,.49,.283,w-.136,h-.743,.089,rubber)
  for(const s of sides){
    const x=s*w*.186
    const r=s===1?w*.154:w*.106,c=s===1?pipe:yellow
    g.rod([x,.876,.531],[x,h-.816,.531],r,c,K.plain,7)
    for(const i of sides){
      const y=i>0?h-.816:.876
      f.rod([x,y,.531],[x,y+i*.294,.245],r,c,K.plain,7)
      f.box(x,y+i*.291-.1,.248,r*2.25,.258,.081,rib)
    }
    for(let y=1.318;y<h-1.06;y+=3.586){
      f.post(x,y,.531,r*1.27,.13,rib,7)
      n.post(x,y+.129,.531,1.084*r,.073,s===1?yellow:pipe,7)
      n.box(0,y-.188,.329,w+.135,.108,.196,rib)
    }
  }
}

export function facade(g:Build,w:number,h:number,style:number,face:number,floors:number){
  const sw=(h-3.98)/floors,front=face===0
  const d=g.detail(1),n=g.detail(2)
  const depth=style===4?.475:style===3?.32:.276
  if(w<3.3){
    // Angled corner mullions wrap around the exposed floor plates.
    d.box(0,.042,.108,.179,h-.219,.277,steel)
    d.box(0,3.883,.225,.112,h-4.19,.208,style===1?yellow:shell)
    return
  }
  const count=max(1,Math.round(w/3.82))
  const m=w/count
  const selected=(style+face*3)%4
  for(let level=0;level<floors;level++){
    const y=3.963+sw*level
    // Narrow shadow gaps between separate modules make the seams visible
    // without outlining every edge at a distance.
    if(level!==0){
      const height=sw*(style===4||style===3&&(face===1||face===3)?.149:.251)
      g.box(0,y-height-.146,.12,w,.134,.46,steel)
      const k=selected===0&&level===floors-1?rib:shell
      for(let i=0;i<count;i++){
        const x=(i+.5)*m-w*.5
        g.box(x,y-height-.026,.124,m-.084,height,depth+.134,k,K.panel)
        if((i+level+selected)%3===0&&height>.494){
          const z=depth*.5+.202
          veneer(d,x-m*.269,y-height+.077,z,m*.326,.061,zinc)
          veneer(d,x-m*.297,y-height+.187,z,m*.271,.039,rib)
          if(i===count-1||i===0)veneer(d,x+m*.34,y-height+.157,z,.293,.209,yellow)
        }
      }
    }
    if((level+1)%2===0&&w>6.11&&selected!==1){
      const panel=g.at(0,y-.194,.208)
      panel.box(0,0,0,w-.436,.162,.628,steel)
      const len=w*.33
      panel.detail(1).box(w*.187,.036,.306,len,.066,.071,selected===2?yellow:white,K.lamp)
    }
  }
  for(const s of sides){
    const x=s*(w*.5-.31)
    g.box(x,.256,.137,.381,h-.465,.34,steel)
    g.collider(x,.236,.176,.371,h-.357,.409,'wall','metal')
    const spin=selected===3&&s>0
    const c=spin?yellow:shell
    g.box(x,3.749,.377,.451,h-3.807,depth,c,K.panel)
    d.box(x,.228,.319,.377,2.921,.187,rib)
    d.box(x,.513,.392,.393,.158,.091,yellow)
    for(let i=1;i<floors;i+=2){
      const y=3.972+sw*i
      d.box(x,y-.264,.417,.473,.207,depth+.064,steel)
      n.box(x,y-.246,.45,.487,.047,depth+.059,zinc)
    }
  }
  if(!front&&w>=5.5&&((face===2&&style!==2)||(face===1&&style%2===1))){
    const x=(w/2-(w>8?1.544:1.122))*(style%2?1:-1)
    riser(g.at(x,0,.221),h,w>8.2)
    if(w>7.2)cooler(g.at(-x,1.12,.193),1.892)
  }
  if(front){
    const plate=min(7.367,w-.77)
    g.box(0,3.057,.782,plate+.37,.133,2.061,steel)
    d.box(0,3.017,1.709,plate*.584,.067,.118,white,K.lamp)
    for(const s of sides){
      const x=(plate*.5-.315)*s
      d.box(x,.138,.499,.211,3.01,.434,steel)
      d.box(x,1.499,.752,.173,1.056,.113,yellow)
      n.box(x,.879,.751,.131,.354,.138,zinc)
    }
    stencil(g.at(plate*.389,3.171,1.843))
    if(w>8.27){
      d.box(-w*.325,3.669,.416,1.842,.443,.197,steel)
      warning(d,-w*.325,3.721,.531,1.655,.318,6)
    }
  }
  if((style===4||selected===2)&&!front&&w>5.384){
    const z=.48,base=3.745+sw*(floors-1)
    const a=w*.212
    g.box(0,base,z,2*a+.261,sw-.198,.353,steel)
    for(let i=0;i<6;i++){
      const y=base+.223+i*(sw-.74)/6
      d.box(0,y,z+.175,2*a,.237,.327,i===4?zinc:rib)
    }
    d.box(0,base+.156,z+.304,2*a+.232,.142,.123,yellow)
  }
}

// Suspended thermal main across the service road. Diagonal gussets and
// isolation clips tie the two pipes to the same frame as the catwalk.
function utilityTransfer(city:City){
  const g=city.g
  const [f,l]=g.span([192.311,-45.522],[213.802,-34.18],8.974)
  const d=f.detail(1),n=f.detail(2)
  const access=-l/3
  f.block(0,-.225,0,l,.225,2.054,steel,K.panel,'platform','metal')
  for(const s of sides){
    const z=s*.949
    f.box(0,-1.344,z,l,.209,.159,steel)
    f.box(0,-.074,z,l,.098,.226,yellow)
    const spans=s>0?[[-l/2,access-.821],[access+.821,l/2]]:[[-l/2,l/2]]
    for(const [a,b]of spans){
      f.box((a+b)/2,.916,z,b-a,.096,.092,zinc)
      f.box((a+b)/2,.424,z,b-a,.053,.065,rib)
      f.collider((a+b)/2,0,z,b-a,.953,.094,'rail','metal').camera=false
    }
    const y=s>0?-.717:-.831
    f.rod([-l/2,y,.473*s],[l/2,y,.473*s],s>0?.399:.271,s>0?pipe:0xe39b2f,K.plain,9)
    for(let j=0;j<=9;j++){
      const x=l*(j/9-.5)
      f.box(x,-1.385,z,.115,2.448,.122,steel)
      d.box(x,-1.437,0,.113,.146,2.163,rib)
      d.tube([x-.064,y,.473*s],[x+.062,y,.473*s],s>0?.441:.334,s>0?.441:.334,rib,9)
      n.box(x,.813,z,.183,.212,.144,yellow)
      if(j<9)d.beam([x,-1.292,z],[x+l/9,-.19,z],.108,.103,rib)
    }
  }
  ladder(city,f,access,0,1.029,0,9.163,false)
  warning(d,access,-.435,1.067,1.804,.298,7)
  for(const s of sides){
    const x=s*(l/2-1.135)
    f.block(x,-8.974,0,.514,8.715,2.154,steel,K.plain,'wall','metal')
    f.box(x,-8.766,0,.757,.748,2.475,zinc)
    f.box(x,-7.978,0,.686,.16,2.388,yellow)
    f.beam([x,-3.872,0],[x-3.068*s,-1.398,0],.634,.405,rib)
  }
  lightbox(f.at(0,-.718,1.183),4.217,1.049,'东岸动力')
  lightbox(f.at(0,-.718,-1.183,PI),4.217,1.049,'东岸动力')
  for(const x of [-6.17,6.17]){
    d.box(x,-1.618,0,2.312,.198,.387,rubber)
    d.box(x,-1.665,0,2.116,.065,.293,0xfff4d8,K.lamp)
    city.lamp(f,x,-1.853,0,1.336)
  }
  // The receiving bay on the north hall makes the pipe bridge's destination
  // legible at street level. Keep the rung approach clear on its south side.
  const dock=g.at(192.559,0,-50.756,half)
  dock.block(0,0,.474,7.714,.206,1.955,zinc,K.tileDark,'platform','metal')
  dock.block(0,.178,.141,6.975,5.973,.774,steel,K.plain,'wall','metal')
  dock.box(0,.235,.525,6.444,5.436,.27,rubber)
  const threshold=dock.detail(1)
  for(let j=0;j<15;j++){
    threshold.box(0,.434+j*.306,.688,5.452,.253,.109,j<7?rib:0x64717f)
    if(j===3||j===7)warning(threshold,0,.47+j*.306,.755,5.412,.181,17)
  }
  for(const s of sides){
    dock.box(s*3.077,.226,.619,.477,5.542,.357,shell)
    dock.box(s*3.077,.409,.824,.337,1.685,.166,yellow)
    threshold.box(s*3.077,2.547,.824,.122,1.613,.163,white,K.lamp)
    const t=dock.at(s*3.829,0,.154)
    riser(t,8.336,false)
  }
  dock.box(0,5.743,.571,8.378,.356,2.414,steel)
  dock.collider(0,5.743,.571,8.378,.356,2.414,'platform','metal')
  dock.box(0,5.783,1.831,8.149,.143,.081,yellow)
  lightbox(dock.at(0,5.347,.939),3.641,.699,'东岸动力')
  city.lamp(dock,0,4.13,1.46,1.951)
  city.mark('东岸管廊',f.p(access,0,0),'步道')
}

// Rotor grilles sit slightly in front of the housings. Straight blades behind
// the grille stay readable in a moving street-level shot.
function turbine(f:Build){
  const d=f.detail(1),n=f.detail(2)
  f.tube([0,0,0],[0,0,.146],.913,.882,rubber,16)
  d.tube([0,0,.122],[0,0,.234],.772,.779,rib,16)
  for(let j=0;j<9;j++){
    const a=j*TAU/9
    const p=(r:number,angle:number):Pt=>[r*cos(a+angle),r*sin(a+angle),.259+.088*r]
    d.quad(p(.124,0),p(.72,.082),p(.72,.488),p(.197,.211),steel)
  }
  d.tube([0,0,.259],[0,0,.349],.193,.142,yellow,9)
  for(let j=-6;j<=6;j++){
    const y=j*.11,dx=Math.sqrt(.725**2-y*y)
    veneer(n,0,y,.389,2*dx,.032,zinc)
  }
  for(const s of sides)veneer(d,s*.729,-.333,.359,.039,.666,zinc)
}

// Small, self-contained water-service plants at the quay and the inner bend.
function plant(city:City,f:Build){
  const n=f.detail(2)
  f.block(0,0,0,6.158,.22,3.65,zinc,K.tileDark,'platform','metal')
  f.block(0,.211,0,5.764,3.461,2.477,steel,K.panel,'wall','metal')
  f.collider(0,.718,0,5.603,2.661,3.328,'wall','metal')
  f.box(0,3.578,0,5.947,.266,2.775,shell,K.panel)
  f.box(0,.241,0,5.88,.419,2.583,rib)
  for(const s of sides){
    const front=f.at(0,0,0,s>0?0:PI)
    for(let j=0;j<2;j++){
      const x=-1.783+1.985*j
      front.box(x,.844,1.252,1.954,2.111,.172,shell,K.panel)
      turbine(front.at(x,1.919,1.345))
      warning(front,x,.914,1.349,1.09,.088,7)
    }
    const panel=front.at(2.075,0,1.278)
    panel.box(0,.804,0,1.389,2.213,.237,zinc)
    panel.box(0,1.583,.161,1.124,.928,.116,rubber)
    veneer(panel,0,1.713,.226,.912,.639,0x2f6c78,K.darkGlass)
    for(let j=0;j<10;j++){
      const h=.125+.267*Math.abs(sin(j*.979))
      veneer(n.at(0,0,0,s>0?0:PI),1.692+.087*j,1.822,1.518,.052,h,0x60f6dc,K.lamp)
    }
    panel.box(0,1.312,.154,1.182,.075,.106,yellow)
    front.box(0,3.151,1.237,5.687,.214,.339,rib)
    front.box(0,3.199,1.427,4.377,.087,.079,white,K.lamp)
    for(const y of [3.961,4.297]){
      f.rod([-2.161,y,s*.738],[2.161,y,s*.738],.12,y<4?zinc:yellow,K.plain,7)
    }
    f.box(s*2.289,3.497,0,.406,.897,1.842,steel)
    f.box(s*2.289,4.391,0,.461,.156,1.974,shell)
    cooler(f.at(s*2.857,.847,0,half*s),1.987)
  }
  city.lamp(f,0,2.891,1.85,1.149)
}

function crossing(g:Build){
  for(const s of sides){
    const edge=g.at(0,0,s*5.661,s===1?0:PI)
    const d=edge.detail(1)
    edge.flat(0,.054,0,3.288,.534,0xc58d35,K.tileDark)
    for(let j=-9;j<=9;j++){
      d.flat(.161*j,.069,0,.055,.446,0xffc13e,K.line)
    }
    const sign=edge.at(1.963,0,.16)
    sign.block(0,0,0,.242,2.761,.229,steel,K.plain,'prop','metal').camera=false
    sign.box(0,.224,0,.285,.617,.258,yellow)
    sign.box(0,2.341,0,.595,.794,.276,rubber)
    for(const a of [0,PI]){
      const symbol=sign.at(0,2.762,0,a)
      veneer(symbol,0,-.353,.154,.495,.663,0x255467)
      symbol.tri([-.197,-.273,.178],[.197,-.273,.178],[0,.245,.178],shell,K.lamp)
      for(let i=-1;i<=1;i++)veneer(symbol,.084*i,-.219,.193,.041,.079,steel)
      veneer(symbol,0,-.095,.196,.074,.163,steel)
    }
  }
}

// The new route runs on a skewed slab. All four vertices and the collision
// function share a single affine map, including both roof thresholds.
function skywalk(city:City){
  const g=city.g,d=g.detail(1),n=g.detail(2)
  const start=33,end=51.066,high=16.2,low=13.76,w=1.585
  const p=(u:number,t:number,y=0):Pt=>[mix(168.263,161.227,t)+u,mix(high,low,t)+y,mix(start,end,t)]
  const outline=(a:number,b:number):XZ[]=>[[168.263+a,start],[168.263+b,start],[161.227+b,end],[161.227+a,end]]
  const height=(_:number,z:number)=>mix(high,low,max(0,min(1,(z-start)/(end-start))))
  g.space.polygon(outline(-w,w),low-.327,high,'metal','platform',height)
  g.quad(p(-w,0),p(-w,1),p(w,1),p(w,0),rib,K.panel)
  g.quad(p(w,0,-.26),p(w,1,-.26),p(-w,1,-.26),p(-w,0,-.26),steel)
  for(const s of sides){
    const u=s*(w-.05)
    g.space.polygon(outline(u-.063,u+.063),low-.221,high+1.08,'metal','rail',(x,z)=>height(x,z)+1.08)
    for(const [y,width,h,col]of [[-.196,.174,.432,steel],[.022,.184,.068,yellow],[.49,.084,.06,zinc],[.943,.119,.097,yellow]]){
      g.beam(p(u,0,y),p(u,1,y),width,h,col)
    }
    g.beam(p(u*.79,0,.009),p(u*.79,1,.009),.076,.012,em,K.lamp)
    g.rod(p(u*.721,0,-.57),p(u*.721,1,-.57),.201,s>0?pipe:yellow,K.plain,8)
    for(let i=0;i<=10;i++){
      const t=i/10
      g.box(...p(u,t,-.385),.103,1.465,.125,steel)
      d.box(...p(u,t,.868),.146,.176,.161,steel)
      d.box(...p(u,t,.182),.109,.104,.126,yellow)
      if(i<10){
        g.beam(p(u,t,-.384),p(u,t+.1,i%2===0?.376:.159),.071,.113,rib)
        n.tube(p(u*.721,t,-.57),p(u*.721,t+.008,-.57),.228,.228,steel,8)
      }
    }
  }
  for(let i=0;i<30;i++){
    const t=(i+.5)/30
    d.box(...p(0,t,.002),2*w-.24,.017,.052,steel)
    n.box(...p(0,t+.002,.006),2*w-.24,.014,.026,zinc)
    if(i%5===2){
      d.box(...p(0,t,-.863),3.054,.159,.279,rib)
      d.box(...p(0,t,-.898),1.481,.082,.217,white,K.lamp)
    }
  }
  for(const t of [.103,.897]){
    const portal=g.at(...p(0,t))
    for(const s of sides){
      portal.block(s*1.61,-.84,0,.206,4.25,.245,steel,K.panel,'wall','metal')
      portal.box(s*1.61,.77,0,.236,.827,.268,yellow)
      portal.beam([s*1.61,2.122,0],[s*.8,3.093,0],.173,.168,rib)
    }
    portal.block(0,3.084,0,3.672,.342,.369,steel,K.panel,'wall','metal')
    portal.box(0,2.973,0,1.876,.126,.261,white,K.lamp)
    lightbox(portal.at(0,3.262,t<.5?-.245:.245,t<.5?PI:0),2.432,.609,'南院廊桥')
    city.lamp(portal,0,2.842,0,1.648)
  }
  ladder(city,g,166.033,13.76,57.58,half,13.999,false)
  railing(g,[155.203,51.287],[159.611,51.287],low,'dark')
  railing(g,[162.824,51.287],[163.922,51.287],low,'dark')
  railing(g,[163.922,51.287],[165.83,53.189],low,'dark')
  railing(g,[165.83,53.189],[165.83,56.709],low,'dark')
  railing(g,[165.83,58.463],[165.83,60.077],low,'dark')
  const endRail=g.at(166.033,13.76,57.58,half)
  endRail.box(0,-1.069,.047,1.948,.844,.081,steel)
  warning(endRail,0,-.944,.092,1.832,.523,7)
  city.mark('南院廊桥',p(0,.5),'步道')
  city.frame('廊桥俯瞰',p(.31,.79,1.672),[178,20.371,-11.71],58)
}

export function infrastructure(city:City){
  utilityTransfer(city)
  skywalk(city)
  plant(city,city.g.at(101.647,.07,69.475,.18))
  plant(city,city.g.at(216.977,0,-50.753,-half))
  crossing(city.g.at(133,0,-33,half))
  crossing(city.g.at(170,0,44))
}

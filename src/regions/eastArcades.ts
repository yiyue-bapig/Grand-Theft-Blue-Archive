import {Build,K} from '../geometry'
import {compact,lite} from '../build-mode'
import {sides} from '../craft'
import {PI,half,sin,cos,min,tint,type Pt} from '../math'
import {blue,deep,foil,gold,jade,lacquer,ochre,timber,tile,veneer} from './eastTrim'

// Each row belongs to one trade. Use the same pigment on the rain hood,
// side screens, rear loading door and the merchandise in the display bay.
export type Trade='paper'|'fans'|'tea'|'lanterns'|'porcelain'|'silk'|'blocks'|'herbs'
const glaze:Record<Trade,number>={
  paper:0x466882,fans:0x9f3936,tea:0x277067,lanterns:0xb44232,
  porcelain:0x426590,silk:0x744466,blocks:0x98462f,herbs:0x356c5d
}
const reed=0xb87942,cream=0xf5dbab,celadon=0x8ac1b7,stone=0x9096a0,ink=0x26354b
const paper=0xebd6ae,terra=0xb95236,iron=0x455569

// A folded paper sector with alternating raised creases and exposed bamboo
// ribs. The fan is clear of the backing so its silhouette casts a shadow.
function fan(g:Build,r:number,paint:number){
  const folds=compact?8:12
  const p=(i:number,q:number):Pt=>{
    const a=2.55*(i/folds-.5)
    return [r*q*sin(a),r*q*cos(a),.046*(i%2)]
  }
  for(let i=0;i<folds;i++){
    g.quad(p(i,.34),p(i,.976),p(i+1,.976),p(i+1,.34),i%2?tint(paint,.82):paint,K.silk)
    g.quad(p(i,.977),p(i,1),p(i+1,1),p(i+1,.977),gold,K.bronze)
    if(!compact&&i%2===0)g.beam([0,0,.024],p(i,.39),.014,.019,reed,K.wood)
  }
  for(const i of [0,folds])g.beam([0,0,0],p(i,1),.023,.036,reed,K.wood)
  g.tube([0,0,-.013],[0,0,.038],.048,.043,foil,6,K.bronze)
}

function display(g:Build,trade:Trade){
  const color=glaze[trade],fine=g.detail(3),n=compact?6:lite?7:9
  const book=(x:number,y:number,w:number,c:number)=>{
    g.box(x,y,0,w,.112,.133,c,K.cloth)
    veneer(g,x+.009,y+.018,.069,w-.041,.072,paper)
    if(!lite)veneer(fine,x-w*.317,y,.072,.028,.112,ink)
  }
  if(trade==='paper'){
    for(const s of sides){
      for(let i=0;i<3;i++)book(.55*s,.114*i,.51-.038*i,i%2?color:terra)
      const r=g.at(s*.479,.34,0)
      r.post(0,0,0,.101,.362,s===1?celadon:reed,n,K.enamel,.112)
      for(let i=-1;i<=1;i++){
        const x=.135*i
        r.rod([x*.38,.3,0],[x,.605+.063*i,0],.022,timber,K.wood,5)
        if(!compact)r.tube([x,.592+.063*i,0],[x*1.19,.763+.063*i,0],.036,.004,cream,5)
      }
    }
    // Hanging landscape scroll and two weighted lacquer rollers.
    const f=g.at(0,.393,-.073)
    veneer(f,0,0,0,.469,.828,cream,K.silk)
    for(const y of [0,.828])f.tube([-.27,y,.015],[.27,y,.015],.025,.025,reed,6,K.wood)
    for(const s of sides)f.rod([s*.199,.828,.015],[s*.136,.994,0],.009,ochre,K.bronze,4)
    f.tri([-.204,.098,.006],[.134,.098,.006],[-.096,.583,.006],0x719995)
    f.tri([-.087,.083,.009],[.211,.083,.009],[.116,.415,.009],0x416677)
  }else if(trade==='fans'){
    fan(g.at(.082,0,-.026),.814,cream)
    for(const s of sides)fan(g.at(s*.59,.005,.046),.346,s>0?color:jade)
  }else if(trade==='lanterns'){
    for(let j=-1;j<=1;j++){
      const top=j===0?.967:1.218,mid=top-.342
      const f=g.at(j*.53,0,0)
      f.post(0,top,0,.012,1.375-top,ochre,5,K.bronze)
      for(const s of sides){
        f.tube([0,mid,0],[0,mid+s*.255,0],.227,.131,j===0?cream:terra,n,K.lamp,false)
        f.post(0,mid+s*.265-.036,0,.142,.072,ink,n,K.lacquer)
        if(!compact)for(const k of [-1,0,1])
          f.rod([.174*k,mid,.225-.072*k*k],[.092*k,mid+s*.255,.134-.04*k*k],.009,reed,K.wood,4)
      }
      f.post(0,mid-.464,0,.047,.186,ochre,6,K.silk,.021)
    }
  }else if(trade==='porcelain'||trade==='tea'){
    for(let i=-1;i<=1;i++){
      const large=i===0,rad=large?.21:.176,paint=large?celadon:cream
      const f=g.at(i*.584,0,0),h=large?.851:.531
      if(trade==='porcelain'){
        const a=rad*.49
        f.tube([0,0,0],[0,h*.56,0],a,rad,paint,n,K.enamel)
        f.tube([0,h*.56,0],[0,h*.787,0],rad,a*.79,paint,n,K.enamel,false)
        f.post(0,h*.787,0,a*.79,h*.213,paint,n,K.enamel,a*1.033)
        f.post(0,h-.019,0,a*1.124,.035,color,n,K.enamel)
        f.post(0,h*.51,0,rad+.007,.055,color,n,K.enamel)
      }else{
        f.post(0,0,0,rad,h*.67,i>0?terra:color,n,K.lacquer)
        f.post(0,h*.63,0,rad*1.028,.052,gold,n,K.bronze)
        f.post(0,h*.63+.052,0,rad,.073,reed,n,K.wood,rad*.77)
        veneer(f,0,.066,rad+.003,rad*.56,h*.414,cream)
      }
      if(!lite)f.post(0,.013,0,rad*(trade==='tea'?1.02:.596),.027,gold,n,K.bronze)
    }
  }else if(trade==='silk'){
    for(let i=0;i<5;i++){
      const x=(i-2)*.319,h=.732+.158*((i+1)%3)
      const c=[gold,celadon,color,terra,cream][i]
      g.tube([x,0,-.012],[x+.082,h,-.012],.155,.14,c,n,K.silk)
      g.tube([x+.05,h*.62,-.012],[x+.057,h*.706,-.012],.151,.15,cream,n,K.silk,false)
    }
    g.tube([-.606,.727,.128],[-.076,.704,.128],.026,.026,reed,6,K.wood)
    g.quad([-.654,.027,.209],[-.157,.027,.209],[-.114,.703,.147],[-.577,.73,.147],color,K.silk)
    veneer(g,-.394,.079,.211,.468,.04,gold,K.silk)
  }else if(trade==='blocks'){
    for(let j=0;j<3;j++)book(-.525,j*.114,.57,ink)
    const f=g.at(.321,0,.018)
    f.box(0,0,0,.797,.127,.284,reed,K.wood)
    for(const s of sides)f.box(s*.314,.119,0,.076,.744,.112,terra,K.lacquer)
    f.box(0,.751,0,.874,.116,.127,reed,K.wood)
    f.post(0,.245,0,.088,.862,iron,7,K.bronze)
    f.box(0,.229,0,.521,.124,.177,ink,K.lacquer)
    f.beam([-.374,.984,0],[.393,1.143,0],.054,.061,ochre,K.bronze)
  }else{
    // Apothecary drawers and a small equal-arm balance.
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const x=-.692+i*.22,y=j*.19
      g.box(x,y,-.043,.211,.181,.14,reed,K.wood)
      veneer(g,x,y+.073,.031,.108,.053,gold,K.bronze)
    }
    const h=g.at(.403,0,.029)
    h.post(0,0,0,.163,.061,ink,n,K.lacquer)
    h.post(0,.059,0,.026,.855,gold,6,K.bronze)
    h.box(0,.831,0,.883,.038,.067,gold,K.bronze)
    for(const s of sides){
      h.post(s*.34,.323,0,.087,.057,gold,n,K.bronze,.155)
      for(const t of sides)h.rod([s*.34,.843,0],[s*.34+t*.134,.379,0],.009,ochre,K.bronze,4)
    }
  }
}

function pelmet(f:Build,w:number,c:number,short:boolean){
  const a=w*.5
  // The rain cover projects from the old timber lintel. Its return and the
  // two triangular cheeks enclose the soffit, including at street height.
  const z=short?.413:.618,y=short?3.246:3.185
  f.quad([-a,3.473,.059],[-a,y,z],[a,y,z],[a,3.473,.059],c,K.silk)
  f.quad([-a,y-.056,z],[a,y-.056,z],[a,3.37,.038],[-a,3.37,.038],tint(c,.622),K.cloth)
  for(const s of sides){
    f.tri([a*s,3.47,.059],[a*s,3.313,.059],[a*s,y-.053,z],tint(c,.821),K.cloth)
    if(!compact)f.detail(2).beam([s*(a-.024),3.449,.063],[s*(a-.024),y-.046,z],.058,.063,ochre,K.bronze)
  }
  f.box(0,y-.115,z,w+.046,.136,.059,c,K.silk)
  veneer(f.detail(2),0,y-.101,z+.033,w,.024,foil,K.silk)
}

export function shopfront(f:Build,w:number,trade:Trade,show:boolean,flip:boolean){
  const d=f.detail(1),n=f.detail(2),color=glaze[trade],a=w/2
  // Preserve the original footprint of each shuttered bay. Recess the
  // backing, which otherwise hides the glazing behind the shutter volume.
  f.box(0,.093,.032,w+.13,3.31,.097,deep,K.wood)
  f.box(0,3.308,.083,w+.11,.297,.241,timber,K.lacquer)
  const pane=show?0x875538:flip?0x937655:0x415b71
  f.quad([-a,1.183,.087],[a,1.183,.087],[a,3.16,.087],[-a,3.16,.087],
    pane,K.coloredGlass,undefined,undefined,[tint(pane,.48),tint(pane,.48),pane,pane])
  for(const s of sides){
    f.box(s*(a-.017),.152,.174,.128,3.224,.293,timber,K.lacquer)
    f.box(s*w*.247,.234,.173,w*.478,.782,.102,timber,K.wood)
    veneer(d,s*w*.247,.342,.228,w*.409,.519,flip?color:tint(color,.764),K.lacquer)
    d.box(s*(a-.05),1.132,.33,.087,2.197,.068,ochre,K.bronze)
    if(!compact){
      n.box(s*.139,.574,.241,.046,.169,.057,gold,K.bronze)
      n.box(s*(a-.011),.692,.311,.157,.069,.048,gold,K.bronze)
    }
  }
  f.box(0,1.076,.244,w+.136,.117,.459,ochre,K.wood)
  f.box(0,2.631,.187,w,.101,.28,timber,K.lacquer)
  const count=Math.round(w/.477)
  for(let i=1;i<count;i++){
    const x=w*(i/count-.5)
    if(!compact||i%2)veneer(d,x,2.725,.17,.056,.432,timber,K.wood)
    if(!lite&&i%2===1){
      for(const s of sides)n.beam([x,2.727,.196],[x+.175*s,3.031,.196],.043,.047,ochre,K.bronze)
    }
  }
  if(show){
    for(const s of sides){
      f.box(s*1.022,1.188,.201,.083,1.463,.241,timber,K.lacquer)
      const mw=a-1.207
      if(mw>.27){
        const x=(a+1.022)*.5*s
        veneer(d,x,1.246,.128,mw,1.341,tint(color,.65),K.cloth)
        if(!compact)for(const j of [-1,0,1])
          veneer(n,x+j*mw*.28,1.189,.193,.061,1.44,timber,K.lacquer)
      }
    }
    d.box(0,1.191,.284,1.974,.065,.472,reed,K.wood)
    d.box(0,2.526,.224,1.847,.068,.223,cream,K.night)
    display(d.at(0,1.256,.318),trade)
    pelmet(f,w*.732,color,false)
  }else{
    const cells=Math.max(3,Math.round(w/.862))
    for(let i=1;i<cells;i++){
      const x=w*(i/cells-.5)
      d.box(x,1.188,.157,.067,1.46,.129,timber,K.wood)
    }
    if(flip){
      for(const s of sides){
        const f=d.at(s*a*.482,2.069,.187)
        f.quad([-a*.477,0,.08],[a*.477,0,.08],[a*.477,.549,-.064],[-a*.477,.549,-.064],color,K.silk)
        f.box(0,-.045,.085,a*.973,.064,.069,reed,K.wood)
      }
    }else pelmet(d,w+.112,tint(color,.75),true)
  }
}

// Hinged rear loading doors share a lintel but no hanging lanterns. Their
// shallow recessed threshold stays against the original collision plane.
export function stockroom(f:Build,w:number,trade:Trade){
  const d=f.detail(1),n=f.detail(2),a=min(w*.362,1.431)
  f.box(0,.012,.078,a*2+.284,3.036,.175,timber,K.wood)
  for(const s of sides){
    const x=(a*.5+.015)*s
    f.box(x,.093,.168,a-.036,2.63,.146,tint(glaze[trade],.81),K.lacquer)
    for(const y of [.37,1.716,2.545]){
      d.box(x,y,.247,a-.097,.118,.064,timber,K.wood)
      if(!lite)n.box(s*(a-.168),y+.018,.286,.273,.078,.038,ochre,K.bronze)
    }
    if(!compact)d.beam([s*.117,.487,.257],[s*(a-.106),1.724,.257],.048,.094,reed,K.wood)
    d.box(.171*s,1.142,.248,.063,.361,.096,gold,K.bronze)
    veneer(d,x,1.897,.254,a-.156,.595,ink,K.darkGlass)
    if(!lite)for(let j=1;j<5;j++)veneer(n,x-a*.45+a*.18*j,1.875,.268,.039,.643,ochre)
  }
  d.box(0,2.972,.204,a*2+.443,.147,.51,blue,K.enamel)
  d.box(0,3.084,.223,a*2+.549,.066,.542,stone,K.capTile)
}

export function casement(f:Build,w:number,trade:Trade,side:boolean){
  const d=f.detail(1),n=f.detail(2),color=glaze[trade]
  const cap=side?3.083:2.982,a=w*.5+.088
  d.box(0,1.313,.117,w+.368,.124,.36,stone,K.ashlar)
  d.box(0,cap,.132,w+.426,.131,.361,timber,K.lacquer)
  for(const s of sides){
    const x=(a+.086)*s
    if(side){
      const q=d.at(x,1.431,.116,-half*s*.214)
      q.box(.158*s,0,0,.399,1.473,.114,color,K.lacquer)
      if(!compact)for(const y of [.173,1.141])q.box(.161*s,y,.052,.433,.109,.077,ochre,K.bronze)
      for(const y of [1.644,2.573])d.box((a+.044)*s,y,.083,.186,.117,.232,iron,K.bronze)
    }
    if(!lite||side)n.beam([s*a,cap-.33,.097],[s*a,cap+.014,.426],.091,.116,reed,K.wood)
  }
  if(!compact||side){
    d.quad([-a-.184,cap+.361,.023],[-a-.184,cap+.096,.46],[a+.184,cap+.096,.46],[a+.184,cap+.361,.023],color,K.capTile)
    d.box(0,cap+.053,.435,w+.578,.084,.092,blue,K.enamel)
  }
}

export function cornerPost(g:Build,w:number,d:number,trade:Trade){
  for(const i of sides)for(const j of sides){
    const f=g.at(i*w/2,0,j*d/2,Math.atan2(i,j)),a=f.detail(1)
    f.box(0,.062,0,.358,4.008,.389,timber,K.wood)
    a.box(0,.041,.024,.481,.543,.467,stone,K.ashlar)
    a.box(0,3.379,.044,.481,.219,.451,glaze[trade],K.lacquer)
    if(!compact){
      a.box(0,.518,.034,.428,.108,.486,ochre,K.bronze)
      a.box(0,3.547,.062,.591,.068,.448,gold,K.gold)
      f.detail(2).beam([0,3.406,.144],[0,4.007,.794],.161,.173,timber,K.wood)
    }
  }
}

// Curved rake, covered end grain, and a king-post truss over the plaster
// infill. The verge follows the four original roof stations exactly.
export function gableFinish(g:Build,w:number,d:number,h:number,height:(z:number)=>number,trade?:Trade){
  const W=w/2,D=d/2,accent=trade?glaze[trade]:jade
  for(const s of sides){
    const end=g.at(s*W,0,0,s*half),e=end.detail(1),n=end.detail(2)
    end.box(0,-.235,-.429,d+.166,.168,.973,timber,K.wood)
    e.box(0,-.148,.036,d+.096,.085,.119,ochre,K.bronze)
    end.box(0,-.123,-.634,.171,h+.119,.416,accent,K.lacquer)
    for(const j of sides){
      end.beam([0,.01,-.706],[j*D*.357,height(D*.357),-.706],.19,.164,reed,K.wood)
      for(let i=0;i<4;i++){
        const a=D*i/4,b=D*(i+1)/4
        // Close both exposed edges of the roof with a shaped bargeboard.
        const P=(x:number,t:number,z:number):Pt=>[j*x,height(x)+t,z]
        end.quad(P(a,-.172,.023),P(b,-.172,.023),P(b,.029,.023),P(a,.029,.023),tile.edge,K.capTile)
        if(!compact)e.beam(P(a,-.142,.039),P(b,-.142,.039),.068,.052,ochre,K.bronze)
      }
      if(!compact){
        e.beam([j*.236,height(.236)-.023,-.476],[j*.236,-.071,-.476],.083,.091,ochre,K.bronze)
        for(let k=0;k<3;k++){
          const x=D*(.3+.078*k)
          veneer(n,j*x,.025,-.84,.127,height(x)*.71,deep,K.darkGlass)
        }
      }
    }
    const cap=end.at(0,h-.083,0)
    cap.tube([0,0,.028],[0,0,.213],.221,.216,blue,8,K.enamel)
    if(!compact)cap.detail(1).tube([0,0,.205],[0,0,.242],.134,.119,gold,8,K.bronze)
    const f=g.at(0,0,D*s,s===1?0:PI)
    f.box(0,-.308,-.554,w-.077,.104,.751,lacquer,K.wood)
    f.detail(1).box(0,-.329,-.209,w+.046,.055,.132,accent,K.lacquer)
    if(!compact)for(let i=1;i<=3;i++){
      const z=D*i/4
      f.detail(2).beam([-.5*w,height(z)+.022,z-D],[.5*w,height(z)+.022,z-D],.071,.05,tile.edge,K.capTile)
    }
    for(const j of sides){
      const x=j*(W-.378)
      f.detail(1).box(x,-.421,-.608,.331,.184,1.193,accent,K.lacquer)
      if(!lite){
        f.detail(2).box(x,-.412,-.022,.346,.161,.104,gold,K.bronze)
        f.detail(2).beam([x-j*.486,-.728,-.766],[x,-.34,-.189],.17,.156,ochre,K.wood)
      }
    }
  }
}

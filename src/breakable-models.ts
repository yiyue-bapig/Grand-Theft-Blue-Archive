import type {DestructKind,DestructMaterial,DestructModel,DestructPart} from './destruct-api'
import {type Build,K,signUV} from './geometry'
import {cos,sin,TAU,type Pt,type XZ} from './math'

// Full bounds, with +Z facing the street. Parts are drawn once around their
// own pivots, then reused at rest and in flight without any mesh swaps.
export const destructionSize:Record<DestructKind,Pt>={
  stand:[2.18,2.46,1.30],dining:[1.46,1.06,.86],glass:[1.54,1.96,.42],
  hanging:[1.48,.85,.26],fence:[2.14,1.12,.44],trash:[.66,.97,.66],
  hydrant:[.66,.92,.44],timber:[.86,.78,.76],tile:[1.66,.35,.57]
}
const gold=0xe7b769,iron=0x324554,reed=0xcc9251,cedar=0x91512f,teal=0x217d7b
const red=0xb94331,milk=0xffedcd,porcelain=0xeefff6,ends=[-1,1]
type Put=(material:DestructMaterial,at:Pt,size:Pt,draw:(g:Build)=>void,yaw?:number)=>void

function market(put:Put){
  for(const side of ends){
    put('wood',[side*.87,1.14,0],[.125,2.31,.86],g=>{
      for(const z of [-.374,.374]){
        g.box(0,-1.14,z,.067,2.24,.067,cedar,K.wood)
        g.box(0,-1.14,z,.091,.084,.091,iron,K.enamel)
        g.box(0,.966,z,.079,.066,.079,gold,K.bronze)
      }
      g.box(0,-.87,0,.099,.08,.83,cedar,K.wood)
      g.box(0,1.092,0,.104,.062,.846,cedar,K.wood)
    })
    put('wood',[0,.57,side*.398],[1.88,.54,.08],g=>{
      for(let i=0;i<4;i++)g.box(0,-.256+i*.131,0,1.86,.124,.038,i%2?reed:0xdaac68,K.wood)
      for(const x of [-.816,.816])g.box(x,-.27,side*.024,.057,.54,.028,cedar,K.wood)
    })
    // Separate sloping cloth panels, a stitched hem and a scalloped valance.
    put('cloth',[0,2.214,side*.322],[2.18,.492,.654],g=>{
      for(let i=0;i<9;i++){
        const x=(i-4)*.24,c=i%2?milk:0xe05b3b,z=side*.31
        g.beam([x,.214,-z],[x,-.002,z],.24,.037,c,K.cloth)
        g.box(x,-.14,z,.24,.147,.029,c,K.cloth)
        g.tri([x-.12,-.139,z],[x,-.224,z],[x+.12,-.139,z],c,K.cloth)
        g.box(x,-.124,z,.24,.018,.033,gold,K.silk)
      }
    })
  }
  put('wood',[0,2.402,0],[2.18,.085,.08],g=>g.box(0,-.04,0,2.18,.08,.08,teal,K.lacquer))
  put('wood',[0,.871,0],[1.996,.074,.99],g=>g.bevel(0,-.037,0,1.996,.074,.99,teal,K.lacquer,.014))
  for(let i=0;i<3;i++){
    const x=(i-1)*.623,col=[0xf29a33,0x99bc51,0xdd5141][i]
    // Packed fruit stays inside the woven tray. Loose fruit on top has a
    // separate round body and a centred pivot for each rolling piece.
    put('reed',[x,1.025,0],[.604,.234,.775],piece=>{
      const g=piece.at(0,-.032,0)
      g.box(0,-.085,0,.591,.035,.747,cedar,K.wood)
      for(const side of ends){
        g.box(side*.285,-.056,0,.031,.14,.71,reed,K.wood)
        g.box(0,-.056,side*.365,.601,.14,.03,reed,K.wood)
        g.box(0,-.023,side*.38,.207,.079,.009,milk,K.plain)
        for(let j=0;j<=i;j++)g.box((j-i/2)*.042,-.008,side*.384,.024,.046,.006,col,K.plain)
      }
      for(const side of ends)for(let j=-1;j<=1;j++)
        g.oval(side*.114,.048,.206*j,.108,.1,.107,col,K.enamel,6,4)
    })
    for(const s of i===1?[-1]:ends)put('fruit',[x,1.171,s*.104],[.22,.218,.212],g=>{
      g.oval(0,0,0,.106,.095,.106,col,K.enamel,7,4)
      g.tri([0,.09,0],[.056,.109,.033],[.109,.088,-.025],0x366f40)
    })
  }
}

function tea(put:Put){
  for(const side of ends){
    put('wood',[side*.587,.352,0],[.138,.704,.754],g=>{
      for(const z of [-.31,.31]){
        g.box(0,-.352,z,.09,.704,.09,cedar,K.lacquer)
        g.box(0,-.345,z,.095,.062,.095,gold,K.bronze)
      }
      g.box(0,-.156,0,.059,.061,.646,cedar,K.wood)
      g.box(0,.252,0,.115,.1,.729,cedar,K.lacquer)
    })
    put('wood',[0,.668,side*.31],[1.124,.105,.075],g=>{
      g.box(0,-.052,0,1.124,.104,.057,red,K.lacquer)
      g.box(0,-.043,0,1.11,.012,.066,gold,K.bronze)
    })
  }
  put('wood',[0,.744,0],[1.46,.08,.86],g=>g.bevel(0,-.04,0,1.46,.08,.86,0x814336,K.lacquer,.019))
  put('cloth',[0,.714,0],[.416,.16,.86],g=>{
    g.box(0,.07,0,.416,.01,.855,0x347f82,K.silk)
    for(const s of ends){
      g.box(0,-.08,s*.423,.416,.153,.013,teal,K.silk)
      g.box(0,-.056,s*.428,.416,.011,.004,gold,K.silk)
    }
  })
  put('tile',[0,.922,-.071],[.358,.256,.211],g=>{
    g.post(0,-.128,0,.06,.024,iron,9,K.enamel)
    g.oval(0,-.024,0,.103,.09,.103,porcelain,K.enamel,10)
    g.post(0,.047,0,.082,.033,teal,10,K.enamel,.04)
    g.post(0,.08,0,.018,.026,gold,8,K.bronze,.022)
    g.tube([.064,-.03,0],[.16,.062,0],.037,.019,porcelain,7,K.enamel)
    for(const s of ends)g.rod([-.073,s*.04-.016,0],[-.147,s*.035-.016,0],.014,teal,K.enamel)
    g.rod([-.147,-.065,0],[-.147,.033,0],.014,teal,K.enamel)
  })
  for(const s of ends){
    put('tile',[s*.391,.847,-.17],[.165,.126,.165],g=>{
      g.post(0,-.063,0,.045,.095,porcelain,9,K.enamel,.078)
      g.post(0,.032,0,.079,.014,teal,9,K.enamel)
      g.post(0,.046,0,.068,.002,cedar,9)
    })
    put('tile',[s*.391,.853,.134],[.331,.138,.331],g=>{
      g.post(0,-.069,0,.099,.042,porcelain,11,K.enamel,.162)
      g.post(0,-.032,0,.163,.008,teal,11,K.enamel)
      for(let j=0;j<3;j++){
        const a=j*TAU/3
        g.oval(.066*cos(a),.014,.066*sin(a),.058,.046,.055,milk,K.plain,6,4)
      }
    })
    put('wood',[s*.61,.79,0],[.05,.022,.31],g=>{
      for(const x of [-.013,.013])g.tube([x,.002,-.154],[x,-.002,.154],.009,.005,cedar,5,K.lacquer)
    })
  }
}

function screen(put:Put){
  for(const s of ends){
    put('metal',[.706*s,.986,0],[.112,1.905,.109],g=>{
      g.bevel(0,-.949,0,.086,1.899,.089,iron,K.enamel,.012)
      for(const y of [-.81,.79])g.box(0,y,0,.101,.068,.098,gold,K.bronze)
    })
    put('metal',[0,1.052+s*.853,0],[1.54,.11,.136],g=>{
      g.bevel(0,-.055,0,1.54,.11,.135,teal,K.enamel,.016)
      g.box(0,-.027,0,1.41,.014,.1358,gold,K.bronze)
    })
  }
  // A single flush pane split into closed, unequal facets. Edge faces are
  // revealed only after the pieces separate. UVs span the unbroken pane.
  const rim:XZ[]=[[-.663,.254],[.156,.254],[.663,.254],[.663,1.22],[.663,1.85],[-.254,1.85],[-.663,1.85],[-.663,.82]]
  for(let i=0;i<rim.length;i++){
    const poly:XZ[]=[[.092,1.13],rim[i],rim[(i+1)%rim.length]]
    const bounds=(k:number)=>{const v=poly.map(p=>p[k]);return [Math.min(...v),Math.max(...v)]}
    const [x0,x1]=bounds(0),[y0,y1]=bounds(1),x=(x0+x1)/2,y=(y0+y1)/2
    put('glass',[x,y,0],[x1-x0,y1-y0,.044],g=>{
      const face=(k:number,z:number):Pt=>[poly[k][0]-x,poly[k][1]-y,z]
      const uv=poly.map(([a,b]):XZ=>[.5+a/1.326,(b-.254)/1.596])
      g.tri(face(0,.022),face(1,.022),face(2,.022),0x8dcfda,K.coloredGlass,uv)
      g.tri(face(2,-.022),face(1,-.022),face(0,-.022),0x8dcfda,K.coloredGlass,uv.reverse())
      for(let j=0;j<3;j++){
        const k=(j+1)%3
        g.quad(face(j,-.022),face(k,-.022),face(k,.022),face(j,.022),0xcafffa,K.enamel)
      }
    })
  }
}

function boards(put:Put){
  for(const s of ends){
    put('metal',[s*.48,.714,.015],[.066,.238,.09],g=>{
      for(const y of [-.068,.021])g.box(0,y,0,.044,.072,.047,gold,K.bronze)
      g.box(0,-.114,0,.031,.22,.031,iron,K.enamel)
    })
    put('cloth',[s*.615,.082,.023],[.074,.164,.073],g=>{
      g.post(0,-.082,0,.032,.106,red,7,K.silk,.014)
      g.post(0,.024,0,.025,.038,gold,7,K.bronze)
      g.post(0,.062,0,.009,.02,iron,6)
    })
  }
  for(let i=0;i<3;i++)put('wood',[(i-1)*.49,.404,.024],[.493,.487,.152],g=>{
    g.bevel(0,-.243,0,.489,.486,.129,0x583826,K.lacquer,.012)
    for(const side of ends)g.box(0,.219*side-.008,.068,.489,.016,.013,gold,K.bronze)
    if(i!==1)g.box((i-1)*.23,-.214,.068,.015,.428,.013,gold,K.bronze)
    const [l,t,r,b]=signUV(g.geo.atlas.slot('四季新茶',milk,0x176561,'plaque'))
    const u=l+(r-l)*i/3,v=l+(r-l)*(i+1)/3
    g.quad([-.245,-.199,.066],[.245,-.199,.066],[.245,.199,.066],[-.245,.199,.066],0xffffff,K.sign,[[u,b],[v,b],[v,t],[u,t]])
  })
}

function barrier(put:Put){
  for(const s of ends){
    put('wood',[.946*s,.59,0],[.159,1.056,.16],g=>{
      g.box(0,-.527,0,.109,.982,.109,red,K.lacquer)
      for(const y of [-.505,.378])g.box(0,y,0,.132,.05,.132,iron,K.bronze)
      g.post(0,.434,0,.079,.094,gold,8,K.bronze,.041)
    })
    put('wood',[0,.58+s*.296,0],[1.99,.136,.11],g=>{
      g.box(0,-.065,0,1.977,.13,.08,red,K.lacquer)
      for(const z of [-.041,.041]){
        g.box(0,.028,z,1.855,.014,.004,gold,K.bronze)
        for(const x of [-.698,.698])g.box(x,-.046,z,.182,.059,.01,milk,K.panel)
      }
    })
    put('wood',[0,.58,s*.024],[1.82,.501,.047],g=>{
      g.beam([-.9,s*.223,0],[.9,-s*.223,0],.043,.056,0xb76542,K.lacquer)
    })
  }
  put('metal',[0,.58,0],[.278,.278,.145],g=>{
    g.tube([0,0,-.065],[0,0,.065],.137,.137,gold,8,K.bronze)
    g.tube([0,0,-.072],[0,0,.072],.114,.114,teal,8,K.enamel)
  })
}

function waste(put:Put){
  put('metal',[0,.083,0],[.64,.166,.64],g=>{
    g.post(0,-.083,0,.31,.096,iron,12,K.enamel)
    g.post(0,.013,0,.318,.045,gold,12,K.bronze)
    g.post(0,.058,0,.294,.025,teal,12,K.enamel)
  })
  put('metal',[0,.46,0],[.563,.64,.563],g=>{
    g.post(0,-.32,0,.257,.631,iron,12,K.enamel,.279)
    g.post(0,.311,0,.271,.004,0x172833,12)
  })
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    put('wood',[.28*sin(a),.454,.28*cos(a)],[.276,.604,.066],g=>{
      for(const s of ends){
        const p=g.at(s*.071,0,0,s*TAU/24)
        p.box(0,-.302,0,.127,.595,.033,i%2?0xb78250:reed,K.wood)
        for(const y of [-.249,.222])p.box(0,y,.017,.017,.016,.009,gold,K.bronze)
      }
    },a)
  }
  put('metal',[0,.797,0],[.66,.136,.66],g=>{
    g.post(0,-.068,0,.324,.078,teal,12,K.enamel)
    g.post(0,.01,0,.33,.028,gold,12,K.bronze)
    g.post(0,.038,0,.306,.024,teal,12,K.enamel)
  })
  put('metal',[0,.913,0],[.644,.114,.644],g=>{
    g.post(0,-.057,0,.32,.11,teal,12,K.enamel,.247)
    g.post(0,.053,0,.198,.004,0x112c36,12)
  })
}

function water(put:Put){
  put('metal',[0,.286,0],[.324,.434,.324],g=>{
    g.post(0,-.217,0,.16,.079,red,10,K.enamel,.112)
    g.post(0,-.138,0,.112,.355,red,10,K.enamel)
    g.post(0,-.073,0,.121,.032,gold,10,K.bronze)
  })
  put('metal',[0,.577,0],[.317,.256,.317],g=>{
    g.post(0,-.128,0,.135,.243,red,12,K.enamel)
    for(const y of [-.127,.09])g.post(0,y,0,.158,.038,0xe75835,12,K.enamel)
  })
  for(const s of ends)put('metal',[.217*s,.565,0],[.226,.207,.207],g=>{
    g.tube([-s*.112,0,0],[s*.063,0,0],.086,.081,red,10,K.enamel)
    g.tube([.024*s,0,0],[s*.08,0,0],.1,.1,gold,10,K.bronze)
    g.tube([.08*s,0,0],[s*.112,0,0],.052,.052,iron,6,K.enamel,true,false)
  })
  put('metal',[0,.8,0],[.314,.196,.314],g=>{
    g.post(0,-.098,0,.156,.055,gold,12,K.bronze)
    g.post(0,-.043,0,.151,.1,0xe45136,12,K.enamel,.066)
    g.post(0,.057,0,.051,.041,iron,6,K.enamel)
  })
}

function freight(put:Put){
  for(const s of ends){
    put('wood',[0,.39,s*.34],[.86,.78,.08],g=>{
      for(let i=0;i<5;i++)g.box(0,-.384+.154*i,-.017*s,.848,.15,.033,i%2?reed:0xdcab6e,K.wood)
      for(const x of [-.385,.385]){
        g.box(x,-.39,.018*s,.089,.78,.041,cedar,K.wood)
        for(const y of [-.326,.307])g.box(x,y,.038*s,.02,.02,.004,iron,K.bronze)
      }
      g.beam([-.352,-.329*s,.014*s],[.352,.329*s,.014*s],.026,.087,0xb37241,K.wood)
    })
    put('wood',[s*.397,.39,0],[.066,.779,.618],g=>{
      for(let i=0;i<5;i++)g.box(-s*.009,-.384+i*.154,0,.04,.15,.618,i%2?reed:0xc58144,K.wood)
      for(const z of [-.217,.217])g.box(s*.016,-.389,z,.026,.778,.044,iron,K.bronze)
      g.box(s*.014,-.101,0,.005,.202,.258,milk,K.panel)
      for(const z of [-.049,.049]){
        g.box(s*.019,-.06,z,.006,.096,.018,red,K.lacquer)
        g.box(s*.019,.024,z,.007,.026,.064,red,K.lacquer)
      }
    })
    put('wood',[0,.39+s*.357,0],[.8,.066,.596],g=>{
      for(let j=0;j<4;j++)g.box(0,-.027,(-1.5+j)*.149,.783,.054,.144,reed,K.wood)
      for(const z of [-.217,.217])g.box(0,s*.027-.006,z,.795,.012,.044,iron,K.bronze)
    })
  }
}

function eaves(put:Put){
  for(let i=-3;i<=3;i++)put('tile',[i*.234,.158,0],[.234,.282,.564],g=>{
    const glaze=i%2?0x39556a:0x365063
    g.box(0,-.117,0,.233,.045,.52,glaze,K.capTile)
    g.tube([0,-.033,-.268],[0,-.033,.229],.105,.105,glaze,10,K.capTile)
    g.tube([0,-.033,.221],[0,-.033,.265],.111,.109,0x547383,10,K.enamel)
    g.tube([0,-.033,.264],[0,-.033,.279],.062,.063,gold,8,K.bronze)
    g.tube([0,-.033,.278],[0,-.033,.282],.039,.037,glaze,6,K.enamel)
  })
  put('tile',[0,.284,.147],[.156,.13,.156],g=>{
    g.post(0,-.065,0,.076,.028,gold,8,K.bronze,.058)
    g.post(0,-.037,0,.058,.098,teal,8,K.enamel,.012)
  })
}

export function destructionModel(_g:Build,kind:DestructKind):DestructModel{
  const [w,h,d]=destructionSize[kind],parts:DestructPart[]=[]
  const model:DestructModel={w,h,d,parts}
  const draw={stand:market,dining:tea,glass:screen,hanging:boards,fence:barrier,
    trash:waste,hydrant:water,timber:freight,tile:eaves}
  draw[kind]((material,at,size,draw,yaw)=>parts.push({at,size,material,draw,yaw}))
  if(kind==='glass'||kind==='fence')model.base=g=>{
    for(const s of ends){
      const x=(kind==='glass'?.706:.946)*s
      g.bevel(x,0,0,kind==='glass'?.128:.182,.074,d,iron,K.bronze,.017)
      for(const z of [-.147,.147])g.post(x,.074,z,.019,.01,gold,6,K.bronze)
    }
  }
  if(kind==='hydrant'){
    model.jet=[0,.077,0]
    model.base=g=>{
      g.post(0,0,0,.217,.064,iron,12,K.bronze)
      g.post(0,.064,0,.172,.01,red,12,K.enamel)
      g.post(0,.074,0,.104,.003,0x1b283b,10)
      for(let i=0;i<6;i++)g.post(.188*cos(TAU*i/6),.064,.188*sin(TAU*i/6),.018,.014,gold,6,K.bronze)
    }
  }
  if(kind==='hanging')model.base=g=>{
    for(const x of [-.48,.48]){
      g.box(x,.745,-.114,.113,.101,.032,iron,K.bronze)
      g.box(x,.799,-.026,.058,.042,.207,iron,K.bronze)
    }
  }
  if(kind==='tile')model.base=g=>g.box(0,0,0,1.654,.057,.494,0x617887,K.stone)
  return model
}

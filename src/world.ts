import {City} from './city'
import {Studio} from './render'
import {terrain} from './ground'
import {lotus} from './lotus'
import {skyline} from './skyline'
import {meadow} from './meadow'
import {populate as courts} from './regions/courts'
import {populate as east} from './regions/east'
import {populate as fair} from './regions/fair'
import {populate as falls} from './regions/falls'
import {populate as harbor} from './regions/harbor'
import {populate as kindergarten} from './regions/kindergarten'
import {populate as market} from './regions/market'
import {populate as palace} from './regions/palace'
import {populate as parks} from './regions/parks'
import {populate as rainlotus} from './regions/rainlotus'
import {populate as terminal} from './regions/terminal'
import {populateCare} from './care-yard'

// Explicit ordering keeps procedural geometry and its material indices identical
// in a long-running development server and in a fresh offline build.
const regions={courts,east,fair,falls,harbor,kindergarten,market,palace,parks,rainlotus,terminal}
function* assemble(studio:Studio){
  const city=new City(studio)
  terrain(city)
  skyline(city)
  lotus(city)
  yield 0
  const area=new URLSearchParams(location.search).get('area')
  const only=area?.split(',')
  const list=Object.entries(regions).filter(([name])=>!only||only.includes(name))
  for(let i=0;i<list.length;i++){
    list[i][1](city)
    yield (i+1)/(list.length+1)
  }
  if(!only||only.includes('care'))populateCare(city)
  meadow(city)
  yield 1
  city.commit()
  return city
}

// Tooling and map generation share exactly the same deterministic builders.
export function build(studio:Studio){
  const job=assemble(studio)
  let item=job.next()
  while(!item.done)item=job.next()
  return item.value
}
export async function buildDuringLoad(studio:Studio,progress:(portion:number)=>void){
  const job=assemble(studio)
  let last=performance.now()
  for(;;){
    const item=job.next()
    if(item.done)return item.value
    if(performance.now()-last>110||item.value===1){
      progress(item.value)
      // Let image decoders, WASM and loading UI run between whole districts.
      // No simulation starts until the complete collision world is available.
      await new Promise<void>(done=>setTimeout(done,0))
      last=performance.now()
    }
  }
}

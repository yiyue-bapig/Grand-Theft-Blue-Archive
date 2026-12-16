import type {City} from './city'
import type {Kisaki} from './kisaki'
import {Place,type Animate} from './leisure-parts'
import {birds,vending,goal} from './leisure-park'
import {restaurant,antiquities,arcade} from './leisure-shops'
import {fishing,stones,lookout,bronzeBell} from './leisure-river'
import {easel,prism,wind,teaTable} from './leisure-studio'
import {leisureSites,type LeisureId} from './leisure-sites'

const makers:Record<LeisureId,(spot:Place)=>Animate>={
  feed:birds,vend:vending,kick:goal,food:restaurant,goods:antiquities,claw:arcade,fish:fishing,
  skip:stones,view:lookout,bell:bronzeBell,paint:easel,prism,chime:wind,tea:teaTable
}
export function buildPlaces(city:City,actor:Kisaki){
  return leisureSites.map(site=>{
    const place=new Place(city,actor,site)
    const animate=makers[site.id](place)
    animate(null,0)
    return {site,root:place.root,animate}
  })
}

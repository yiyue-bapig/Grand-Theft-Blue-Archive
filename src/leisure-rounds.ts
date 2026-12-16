import {Feed,Counter,Goods,Claw,Kick} from './leisure-market'
import {Fishing,Skipping,View,Bell} from './leisure-water'
import {Painting,Prism,Chimes,Tea} from './leisure-garden'
import type {PlaySound} from './leisure-round'
import type {LeisureId} from './leisure-sites'

export function startRound(id:LeisureId,sound:PlaySound,seed:number){
  switch(id){
    case 'feed':return new Feed(sound,seed)
    case 'vend':case 'food':return new Counter(id,sound,seed)
    case 'goods':return new Goods(sound,seed)
    case 'kick':return new Kick(sound,seed)
    case 'claw':return new Claw(sound,seed)
    case 'fish':return new Fishing(sound,seed)
    case 'skip':return new Skipping(sound,seed)
    case 'view':return new View(sound,seed)
    case 'bell':return new Bell(sound,seed)
    case 'paint':return new Painting(sound,seed)
    case 'prism':return new Prism(sound,seed)
    case 'chime':return new Chimes(sound,seed)
    case 'tea':return new Tea(sound,seed)
  }
}
export type LeisureRound=ReturnType<typeof startRound>

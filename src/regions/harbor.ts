import type {City} from '../city'
import {PI} from '../math'
import {institute} from './harborTea'
import {pier} from './harborQuay'
import {harborStreet} from './harborStreet'

export function populate(city:City){
  // Local +X follows the horizontal ridge in the reference illustration.
  const quay=city.g.at(-111,0,107,-Math.atan2(2,3))
  const hall=quay.at(0,.148,0)
  institute(city,hall)
  pier(city,quay)
  harborStreet(city)
  city.spot(7,quay.p(0,0,19.58),quay.yaw+PI)
  city.frame('研究所临水门',quay.p(-5.1,2.1,22.69),quay.p(.31,4.279,5.16),55)
  city.frame('炼丹术研究所',quay.p(-4.31,9.177,40.874),quay.p(2.81,6.85,1.96),46)
  city.frame('百味标本台',hall.p(.47,1.67,.52),hall.p(-5.86,1.87,-4.48),62)
  city.frame('云纹悬鼎',hall.p(-.44,6.55,5.18),hall.p(-1.92,6.59,.713),50)
  city.frame('药斗与葫芦',hall.p(-4.77,1.64,-2.276),hall.p(-6.05,1.69,-4.76),48)
}

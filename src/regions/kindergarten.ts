import type { City } from '../city'
import { classroom } from './kindergartenClass'
import { playground } from './kindergartenPlay'
import { schoolRoofs } from './kindergartenRoof'
import { schoolCourse } from './kindergartenCourse'
import { schoolYard } from './kindergartenYard'
import { schoolHardware } from './kindergartenTech'

export function populate(city:City){
  const g=city.g
  schoolYard(city,g)
  classroom(city,g.at(-114,.161,-33.2))
  schoolRoofs(city,g)
  schoolHardware(g)
  schoolCourse(city,g)
  playground(city,g)
  city.spot(6,[-118,.076,-4.392],Math.PI-.426)
  city.mark('梅花园主楼',[-118,.073,-24.841],'教学')
  city.mark('园务处',[-133.103,.071,-9.24],'园务')
  city.frame('梅花园主楼',[-115.5,5.64,-12.05],[-116,6.43,-26.1],58)
  city.frame('幼稚园操场',[-100.408,2.08,-3.658],[-115.7,5.392,-23],63)
  city.frame('梅花园钟声',[-150.97,27.88,29.214],[-120,7,-23],57)
  city.frame('梅花园教室',[-118.03,1.81,-32.94],[-125.53,1.76,-33.44],57)
  city.frame('教室讲桌',[-122.55,1.86,-33.03],[-123.6,1.086,-33.46],41)
  city.frame('梅花观察记',[-123.047,1.928,-37.463],[-125.54,1.929,-38.242],58)
  city.frame('园务公示',[-132,1.67,-6.78],[-133.1,1.86,-10.03],49)
  city.frame('梅花园南门',[-117.091,1.693,10.53],[-118,2.274,3.88],53)
}

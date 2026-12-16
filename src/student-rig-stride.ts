import {smooth} from './math'
import {legScale} from './streetlife-size'

// Distance travelled between two landings of the same shoe, in model
// space. A short shuffle still has its own contact and recovery. Changing
// style shifts cadence but never separates shoe strikes from their sound.
export function stridePeriod(style:number,speed:number){
  const walk=smooth(.08,1.32,speed)
  const jog=smooth(1.39,2.72,speed)
  // A companion catching a sprinting player takes longer airborne
  // strides rather than cycling the same small jog four times a second.
  const run=smooth(2.68,6.91,speed)
  const bearing=style>=20?-.024:style>=12&&style<16?.044:style%2?-.029:.021
  const step=1+bearing+.009*((style*7+5)%9-4)
  return (.385+.698*walk+.384*jog+1.48*run)*step
}

export function studentStride(style:number,speed:number,scale:number){
  return stridePeriod(style,speed)*legScale*scale
}

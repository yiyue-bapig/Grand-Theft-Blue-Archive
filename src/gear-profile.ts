// Fictional arcade balancing. A shared game clock keeps NPC animation cues,
// hand props, and the player's HUD in sync. Index zero is the unarmed slot.
export const gearCycle=[0,.29,.147,.092,.97,1.39] as const
export const gearLoadTime=[0,1.39,1.84,1.57,2.06,2.32] as const
export const gearCapacity=[0,12,24,30,5,1] as const
// Readable differences per hit, with separate balance for local play,
// background encounters and the normalized vehicle condition meter.
export const gearPower=[0,23,34,13,79,100] as const
export const gearIncoming=[0,10,15,6,28,36] as const
export const gearPeer=[0,9,13,5,22,29] as const
export const gearWear=[0,.018,.026,.012,.078,1] as const
// Arcade feedback distances. The animation and the simulation read the
// same scale, including the frame in which a vehicle becomes a wreck.
const spreadScale=1.68
export const wideImpact={
  scale:spreadScale,people:3.75*spreadScale,vehicles:4.55*spreadScale,objects:5.24*spreadScale
} as const

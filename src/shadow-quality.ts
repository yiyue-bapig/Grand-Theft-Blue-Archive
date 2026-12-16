import type {Quality} from './render'

// All four cascades change live. Geometry budgets are chosen separately at boot.
const levels=[
  [1024,1280,1536,1984],
  [1408,1664,1792,2304],
  [2944,3712,3712,4352]
]
export const shadowSizes=(quality:Quality)=>levels[quality]

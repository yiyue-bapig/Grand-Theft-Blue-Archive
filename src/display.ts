export const resolutions=[720,1080,1440] as const
export type Resolution=typeof resolutions[number]

// A preset specifies vertical pixels. The viewport supplies only the aspect
// ratio, so browser zoom and OS scaling cannot multiply the chosen size.
export function sceneSize(lines:number,scale:number,width=window.innerWidth,height=window.innerHeight){
  const aspect=Math.max(1,width)/Math.max(1,height)
  // Limit unusually wide windows without stretching the picture.
  const h=Math.min(lines,4096/aspect)*scale
  return {w:Math.max(8,Math.round(h*aspect)),h:Math.max(8,Math.round(h))}
}

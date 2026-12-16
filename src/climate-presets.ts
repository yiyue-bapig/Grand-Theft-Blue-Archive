// Persisted ids 0, 1 and 2 predate the rest of the weather cycle.
// Kept independent of Three.js so the renderer and the simulation agree
// on every endpoint, including an immediate scene load or a photo preview.
export type Atmosphere={
  rain:number
  snow:number
  cover:number
  wetness:number
  cloudCover:number
  mist:number
  windStrength:number
  hazeScale:number
}
export const weatherNames=['晴朗','雨后','大雨','多云','阴天','小雨','薄雾','大雪','阵风']
export const weatherPresets:readonly Atmosphere[]=[
  {rain:0,   wetness:0,   cloudCover:0,   mist:0,   windStrength:.22,hazeScale:1},    // 晴天
  {rain:0,   wetness:.93, cloudCover:.28, mist:.14, windStrength:.22,hazeScale:.94},  // 雨后
  {rain:1,   wetness:1,   cloudCover:1,   mist:.28, windStrength:.94,hazeScale:1.36}, // 大雨
  {rain:0,   wetness:0,   cloudCover:.48, mist:.04, windStrength:.45,hazeScale:1.04}, // 多云
  {rain:0,   wetness:0,   cloudCover:.91, mist:.11, windStrength:.56,hazeScale:1.15}, // 阴天
  {rain:.41, wetness:.66, cloudCover:.80, mist:.21, windStrength:.49,hazeScale:1.23}, // 小雨
  {rain:0,   wetness:.09, cloudCover:.34, mist:.92, windStrength:.11,hazeScale:1.68}, // 薄雾
  {rain:0,   wetness:.05, cloudCover:.76, mist:.50, windStrength:.46,hazeScale:1.34}, // 大雪
  {rain:0,   wetness:0,   cloudCover:.26, mist:.08, windStrength:1,  hazeScale:1.05}  // 阵风
].map((sky,i)=>({...sky,snow:i===7?1:0,cover:i===7?1:0}))

export const gustWave=(t:number)=>.69+.21*Math.sin(t*1.96)+.1*Math.sin(t*4.04+.13)
export const gustAt=(strength:number,time:number)=>strength*gustWave(time)

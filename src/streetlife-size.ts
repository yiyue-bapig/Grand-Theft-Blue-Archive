import {smooth,type Pt} from './math'
import {springAnchors} from './spring-template'

// Clothes are cut on a common pattern. Fit that pattern and the rest
// skeleton together, preserving shoe height, knee centres and seam lines.
// Never scale an animated bone: rotations should preserve joint lengths.
// Bake once from Spring. NPCs keep their own skeletons and pose updates.
// Keep a five-head silhouette from sole to crown, excluding the halo.
const heel=.074,hip=.778,neck=1.231,shoulder=1.141,knee=.424
const [crown,arm,pelvis,kneeLine,ankle,neckBase]=springAnchors.map(h=>h*.001)
export const legScale=(pelvis-ankle)/(hip-heel)
const torsoSlope=(arm-pelvis)/(shoulder-hip),collarSlope=(neckBase-arm)/(neck-shoulder)
const kneeLift=kneeLine-(ankle+(knee-heel)*legScale)
export function lower(y:number){
  return y<=heel?y*(ankle/heel):ankle+(y-heel)*legScale+
    kneeLift*(smooth(heel,knee,y)-smooth(knee,hip,y))
}
export const legX=.983
// The clothing, its piping and the body must share one continuous fit.
// Bring the waist in under the ribcage and carry the neck very slightly
// behind the breastbone. Z=0 is the local ankle line, not the world origin.
export const widthAt=(y:number)=>legX-.195*smooth(.789,1.145,y)-.036*(1-smooth(.09,.33,y))
  -.081*(smooth(.747,.913,y)-smooth(.913,1.088,y))
export const depthAt=(y:number)=>.89+.023*(1-smooth(.082,.34,y))
  -.039*(smooth(.764,.923,y)-smooth(.923,1.085,y))
export const axisAt=(y:number)=>.011*smooth(.786,.967,y)-.025*smooth(.967,1.224,y)
// Shorten both arm segments without scaling any hand or its attached prop.
// In particular the handle, the glove and the wrist translate identically.
export const armLift=(y:number)=>.041*(1-smooth(.744,1.141,y))
export const armSlope=(y:number)=>-.041*derivative(.744,1.141,y)
export const heightAt=(y:number)=>y<=hip?lower(y):y<shoulder?pelvis+(y-hip)*torsoSlope:
  arm+(y-shoulder)*collarSlope+.0092*smooth(1.205,1.252,y)
export const chin=crown*4/5
// Crown heights measured in the four source patterns, without the halos.
// Reuse one calibration at every detail level to keep the eyes, glasses
// and attachments registered as the player moves toward a character.
const crowns=[1.5706401,1.5707747,1.5579993,1.5612793]
const heads=crowns.map(y=>[.903,(crown-chin)/(y-neck),.889] as const)
export function headAt(y:number,role=0){
  return chin+(y-neck)*heads[role][1]
}
export function fitJoint(x:number,y:number,z:number,top:boolean,role=0):Pt{
  if(top)return [x*heads[role][0],headAt(y,role),z*heads[role][2]+axisAt(neck)]
  return [x*widthAt(y),heightAt(y),z*depthAt(y)+axisAt(y)]
}
// A continuously narrowing shoulder line keeps collars, backpacks and
// sleeves coincident. Its derivative also tilts surface normals.
function derivative(lo:number,hi:number,y:number){
  return y<=lo||y>=hi?0:6*(y-lo)*(hi-y)/(hi-lo)**3
}
export const widthSlope=(y:number)=>-.195*derivative(.789,1.145,y)+.036*derivative(.09,.33,y)
  -.081*(derivative(.747,.913,y)-derivative(.913,1.088,y))
export const depthSlope=(y:number)=>-.023*derivative(.082,.34,y)
  -.039*(derivative(.764,.923,y)-derivative(.923,1.085,y))
export const axisSlope=(y:number)=>.011*derivative(.786,.967,y)-.025*derivative(.967,1.224,y)
export const heightSlope=(y:number)=>y<=heel?ankle/heel:y<=hip?legScale+
  kneeLift*(derivative(heel,knee,y)-derivative(knee,hip,y)):y<shoulder?torsoSlope:
  collarSlope+.0092*derivative(1.205,1.252,y)
export const fitSeat=lower(.478)
export const boundsHeight=headAt(1.763,2)

// The four existing dock workers have their own shorter pattern.
export const dockLegScale=.786,dockLegX=.831
export const dockLower=(y:number)=>y<=heel?y*.898:heel*.898+(y-heel)*dockLegScale
export const dockFitSeat=dockLower(.478)
const dockHeight=(y:number)=>y<=hip?dockLower(y):dockLower(hip)+(y-hip)*.83
const dockHead=(y:number)=>dockHeight(neck)-.0054+(y-neck)*.881
const dockWidth=(y:number)=>dockLegX-.051*smooth(.86,1.155,y)+.031*(1-smooth(.09,.274,y))
const dockDepth=(y:number)=>.818+.046*(1-smooth(.09,.265,y))
export const dockFit={
  legScale:dockLegScale,legX:dockLegX,lower:dockLower,
  axisAt:(_:number)=>0,axisSlope:(_:number)=>0,
  skull:[.954,.881,.934],headAt:dockHead,
  widthAt:dockWidth,depthAt:dockDepth,heightAt:dockHeight,
  widthSlope:(y:number)=>-.051*derivative(.86,1.155,y)-.031*derivative(.09,.274,y),
  depthSlope:(y:number)=>-.046*derivative(.09,.265,y),
  heightSlope:(y:number)=>y<=heel?.898:y<=hip?dockLegScale:.83,
  fitJoint:(x:number,y:number,z:number,top:boolean):Pt=>top?[x*.954,dockHead(y),z*.934]:[x*dockWidth(y),dockHeight(y),z*dockDepth(y)]
}
export const campusFits=heads.map((skull,role)=>({
  legScale,legX,lower,skull,headAt:(y:number)=>headAt(y,role),
  widthAt,depthAt,heightAt,widthSlope,depthSlope,heightSlope,axisAt,axisSlope
}))
export const isDock=(id:number)=>id>=8&&id<12

import {cos,sin,TAU} from './math'

const colours=[
  {rim:'#603632',dark:'#61343a',iris:'#a96349',light:'#e9b274',bounce:'#ffdfb1',brow:'#945945'},
  {rim:'#30344f',dark:'#2a354e',iris:'#577598',light:'#8ec8db',bounce:'#d0f2fc',brow:'#994d5b'},
  {rim:'#2e243e',dark:'#30233f',iris:'#6d587e',light:'#b79ac7',bounce:'#f6cdea',brow:'#493145'},
  {rim:'#3a263c',dark:'#392a44',iris:'#755987',light:'#be95c4',bounce:'#f3cfeb',brow:'#73464b'}
]
type Paint=string|CanvasGradient
function brush(c:CanvasRenderingContext2D){
  function shape(path:string,ink:Paint,line=0){
    const p=new Path2D(path)
    if(line){c.lineWidth=line;c.strokeStyle=ink;c.stroke(p)}
    else{c.fillStyle=ink;c.fill(p)}
  }
  function oval(x:number,y:number,w:number,h:number,ink:Paint,rotation=0){
    c.beginPath();c.ellipse(x,y,w,h,rotation,0,TAU);c.fillStyle=ink;c.fill()
  }
  function wash(x:number,y:number,w:number,h:number,ink:string,alpha=1){
    c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha*=alpha
    const f=c.createRadialGradient(0,0,0,0,0,1)
    f.addColorStop(0,ink+'ff');f.addColorStop(.48,ink+'82');f.addColorStop(1,ink+'00')
    oval(0,0,1,1,f);c.restore()
  }
  return {shape,oval,wash}
}

// The second tile is sampled on the moving cornea. Coordinates are in a
// 104-pixel circle with an extra margin of dark colour for mip filtering.
// Both irises use the same light direction, even as the eyes look sideways.
function iris(c:CanvasRenderingContext2D,palette:typeof colours[number]){
  const {rim,dark,iris,light,bounce}=palette
  const {shape,oval,wash}=brush(c)
  c.fillStyle=rim;c.fillRect(0,0,512,512)
  c.translate(256,64)
  const radial=c.createLinearGradient(0,-49,0,49)
  radial.addColorStop(0,rim);radial.addColorStop(.298,dark)
  radial.addColorStop(.54,iris);radial.addColorStop(.872,light);radial.addColorStop(1,bounce)
  oval(0,0,48.6,48.85,radial)
  wash(3,28,40,22,bounce,.47)
  wash(-21,6,23,19,light,.31)
  // A darker cap from the upper lid and a broken fan along the lower arc.
  shape('M-48 -8Q-46 -49 0 -49Q42 -49 48 -9Q31 -19 12 -12Q-11 -3 -48 -8Z',dark+'ad')
  for(let j=-7;j<=7;j++){
    const a=.184*j+.034*sin(12.2*j)
    const r=27+3.7*cos(j*3.26),h=39+4.1*sin(j*5.38)
    const line='M'+r*sin(a)+' '+r*cos(a)+'L'+h*sin(a)+' '+h*cos(a)
    shape(line,(j%3?bounce:light)+(j%2?'52':'77'),j%4?1.14:1.66)
  }
  shape('M-37 19Q-22 39 10 34Q28 31 40 15Q25 42 1 41Q-24 40 -37 19Z',bounce+'89')
  shape('M-26 31Q-12 40 10 37L1 42Q-15 42 -26 31Z','#fff5ee99')
  const pupil=c.createLinearGradient(0,-15,0,16)
  pupil.addColorStop(0,'#291d37');pupil.addColorStop(.74,dark);pupil.addColorStop(1,iris)
  oval(0,-2.1,11.7,16.3,pupil)
  oval(-.2,-3.3,8.2,12.2,'#241830a9')
  shape('M-10 7Q-4 16 10 8Q4 19 -7 14Z',light+'39')
  wash(-28,-8,16,15,'#ffffff',.42)
  oval(-27,-8,7.3,6.55,'#fffefa',-.322)
  oval(-19.3,-12.6,2.7,2.7,'#fffdf8')
  oval(25.4,11.6,3.6,3.12,'#fff8ffcf')
  oval(15.7,25.8,1.42,1.63,'#fffdffe3')
  oval(-26.2,13,1.36,2.51,bounce+'bc',.48)
  oval(-12.6,29.1,1.53,1.27,'#fff6eccc')
}

export function drawStudentFace(c:CanvasRenderingContext2D,role:number,closed:boolean){
  const palette=colours[role]
  c.save()
  c.beginPath();c.rect(0,0,512,512);c.clip()
  c.lineCap='round';c.lineJoin='round'
  if(closed){iris(c,palette);c.restore();return}
  const {shape,oval,wash}=brush(c)
  const skin=c.createLinearGradient(0,147,0,509)
  skin.addColorStop(0,['#f9d9ce','#f5d0ce','#f4c9cb','#ffdfd1'][role])
  skin.addColorStop(.28,['#ffe8d9','#ffebe0','#ffe6e7','#ffe9df'][role])
  skin.addColorStop(.61,['#fff1e7','#fff5eb','#fff0ed','#fff0e9'][role])
  skin.addColorStop(.89,['#ffece1','#ffefe4','#ffe9e5','#ffe9df'][role])
  skin.addColorStop(1,'#f7c0b2')
  c.fillStyle=skin;c.fillRect(0,0,512,512)
  const warmth=c.createRadialGradient(256,325,113,256,325,208)
  warmth.addColorStop(0,'#f29b8900');warmth.addColorStop(.68,'#ee907f0c')
  warmth.addColorStop(1,'#d7747a49')
  c.fillStyle=warmth;c.fillRect(0,0,512,512)
  if(role<2){
    // Broad penumbra of the fringe. The actual notches belong to the hair
    // mesh, so an exposed eye corner never sits under a painted hard edge.
    const shadow=c.createLinearGradient(0,245,0,role===0?345:337)
    shadow.addColorStop(0,'#ae5c6335');shadow.addColorStop(.61,'#ba647221')
    shadow.addColorStop(.83,'#d1807f12');shadow.addColorStop(1,'#faaa9600')
    c.fillStyle=shadow;c.fillRect(0,0,512,384)
  }else if(role===2){
    wash(256,345,204,51,'#985678',.117)
  }else{
    const hem=c.createLinearGradient(0,78,0,191)
    hem.addColorStop(0,'#b9534f43');hem.addColorStop(1,'#f7937a00')
    c.fillStyle=hem;c.fillRect(0,0,512,192)
  }
  for(const side of [-1,1]){
    c.save()
    c.translate(256,323);c.scale(side,1)
    wash(116,48,66,26,'#f47f80',[.253,.201,.149,.197][role])
    wash(113,49,35,16,'#f89087',.121)
    wash(85,-14,68,43,'#d88784',.117)
    wash(131,-11,27,19,'#cc6371',.115)
    wash(95,11,44,12,'#f7958c',.155)
    for(let j=0;j<4;j++){
      const x=103+j*8,y=44+1.7*sin(j*2.37+side*.41)
      shape('M'+x+' '+y+'l-3 '+(j===1||j===2?8.1:5.4),role===2?'#d871741f':'#d871745b',1.55)
    }
    oval(122,36,2.84,1.03,'#fff9f4bc',-.18)
    const brow=[
      'M36 -76Q67 -96 133 -80Q94 -86 57 -77Q38 -71 36 -76Z',
      'M33 -73Q67 -91 131 -74Q81 -83 48 -70Q33 -68 33 -73Z',
      'M34 -54Q79 -77 132 -73Q89 -72 49 -53Q36 -50 34 -54Z',
      'M34 -58Q70 -69 129 -74Q86 -65 51 -56Q37 -53 34 -58Z'
    ][role]
    const dye=c.createLinearGradient(29,0,131,0)
    dye.addColorStop(0,palette.brow+'ad')
    dye.addColorStop(.32,palette.brow);dye.addColorStop(1,palette.brow+'ab')
    shape(brow,dye)
    c.restore()
  }
  // Nose, mouth and lower lip sit on the measured profile. The moving
  // mouth line is supplied by the expression shader, including at rest.
  wash(256,376,15.7,12.1,'#e88779',.157)
  wash(251,369,7,8.4,'#fffdf4',.523)
  shape('M255 376Q256 379 258 378','#ba675c83',1.67)
  oval(253,371.3,1.84,1.19,'#fffdf6ca')
  wash(256,434,27,8.8,'#ef8d84',.136)
  oval(256,442.1,11.8,1.93,'#dd887626')
  oval(255,440.4,5.8,1.24,'#fffdf8b8')
  c.restore()
}

// One local atlas tile per tenant. The drawings fit a 100-unit square.
// Compensate for the aspect ratio of a long shop fascia when drawing type.
const marks:Record<string,string>={
  clinic:'M50 88C40 77 12 56 12 34A21 21 0 0 1 50 23A21 21 0 0 1 88 34C88 56 60 77 50 88Z M36 44H64 M50 30V58',
  station:'M50 10L85 23V49Q85 74 50 90Q15 74 15 49V23Z M29 41L50 27L71 41 M32 56L50 44L68 56 M50 45V70',
  impound:'M17 84V29L50 12L83 29V84H17Z M41 72V35H55A11 11 0 0 1 55 57H41',
  clothes:'M49 33C33 12 16 21 17 33C18 45 48 48 50 46C52 48 82 45 83 33C84 21 67 12 51 33L51 57L22 84L50 71L79 84L51 57 M36 41L24 62 M65 41L77 62',
  mart:'M14 42H86L79 81H21Z M27 43L41 18 M73 43L59 18 M35 55V69 M50 55V69 M65 55V69',
  dealer:'M11 59L20 47L31 29H69L80 47L89 59V75H76V67H24V75H11Z M20 47H80 M23 56H33 M67 56H77',
  workshop:'M64 10L52 23L58 40L75 46L90 31Q95 62 64 60L34 87Q15 94 14 74L41 42Q37 12 64 10Z M28 74L30 72',
  garage:'M50 9L88 29V72L50 93L12 72V29Z M12 29L50 49L88 29 M50 49V93 M31 19L69 39V54',
  furniture:'M23 62V37Q23 23 36 23H64Q77 23 77 37V62 M23 48Q8 41 8 55V73H92V55Q92 41 77 48 M24 61H76 M21 73V81 M79 73V81',
  tea:'M16 43Q19 77 49 77Q74 75 75 43Z M76 46Q99 41 87 57L71 63 M16 84H80 M36 33Q26 24 38 13 M54 33Q44 24 56 13',
  kitchen:'M50 34C32 10 12 29 30 49C3 50 15 83 38 72C40 98 69 94 64 72C91 84 96 52 71 49C90 26 62 10 50 34Z M42 55A9 9 0 1 1 60 55A9 9 0 1 1 42 55',
  alchemy:'M24 81C4 65 24 45 34 43C17 20 52 5 64 24Q71 32 62 43C87 54 94 75 70 82Q46 89 24 81Z M31 43H66 M47 19Q40 10 56 8 M40 63H58 M49 54V72',
  arcade:'M37 34H63Q82 27 89 67Q89 91 66 70L60 63H40L34 70Q11 91 11 67Q18 27 37 34 M25 50H42 M33 42V58 M63 53H65 M74 45H76 M50 34V20H64',
  gym:'M50 11A39 39 0 1 1 49.9 11 M11 50H89 M50 11V89 M23 23Q46 50 23 77 M77 23Q54 50 77 77',
  photo:'M11 34H30L37 22H61L68 34H89V80H11Z M52 41A15 15 0 1 1 51.9 41 M74 43H78',
  home:'M84 62Q62 91 32 77Q0 54 29 24L47 15Q27 62 84 62Z M71 16L75 30L89 34L75 38L71 52L67 38L53 34L67 30Z'
}
export function storefrontType(ctx:CanvasRenderingContext2D,id:string,name:string,ink:string,serif:string,sans:string){
  const classic=['tea','home','kitchen','clothes','furniture','alchemy','station'].includes(id)
  const warehouse=id==='garage'||id==='impound'
  const trim=classic?'#f7d991':warehouse||id==='workshop'?'#ffd36b':id==='arcade'?'#8ffff6':'#c1f5f0'
  ctx.save()
  ctx.strokeStyle=ctx.fillStyle=trim
  ctx.lineWidth=4
  if(classic){
    ctx.stroke(new Path2D('M18 43Q33 43 33 17H479Q479 43 494 43V213Q479 213 479 239H33Q33 213 18 213Z'))
    for(const y of [29,223])ctx.fillRect(50,y,411,3)
  }else{
    for(const y of [14,231])ctx.fillRect(14,y,484,8)
    if(warehouse||id==='dealer'||id==='workshop'){
      for(let j=0;j<3;j++){
        const x=450+16*j
        ctx.fill(new Path2D('M'+x+' 59l8 0 11 54 -11 54 -8 0 11 -54Z'))
      }
    }else for(const y of [39,193])ctx.fillRect(469,y,18,21)
  }
  ctx.save()
  ctx.translate(21,41);ctx.scale(.811,1.709)
  ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=6.35
  ctx.stroke(new Path2D(marks[id]))
  ctx.restore()
  ctx.fillRect(109,62,3,132)
  ctx.fillStyle=ink
  ctx.font='bold '+(classic?162:154)+'px '+(classic?serif:sans)
  ctx.fillText(name,warehouse||id==='dealer'||id==='workshop'?283:294,132,warehouse||id==='dealer'||id==='workshop'?306:330)
  ctx.restore()
}

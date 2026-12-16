// Generated from geometry by tools/gear-sideviews.mjs at package time.
// Only the generated side views are included.
const views=typeof Image==='undefined'?{}:import.meta.glob<string>('./sideviews/*.webp',{
  query:'?inline',import:'default',eager:true
})

export const gearNames=['徒手','手枪','步枪','冲锋枪','狙击枪','火箭筒'] as const
export const gearColors=['#ffe031','#e2e6f0','#ff7272','#81cbff','#e2bd78','#95aff1']

const ink='#19395f',silver='#83b3dd',ivory='#deefff',light='#ffffff'
const face=(color:string,d:string)=>'<path fill="'+color+'" d="'+d+'"/>'
const rim=(d:string)=>'<path class="gear-rim" fill="none" stroke="#eef2ec" stroke-width="4.5" d="'+d+'"/>'+
  '<path fill="'+ink+'" fill-rule="evenodd" d="'+d+'"/>'
const fist=rim('M82 44 87 19 103 14 110 18 114 9H132L136 16 150 15 155 24 165 25 169 43 154 71 151 93H95L92 76 78 56Z')+
  face(ivory,'M87 42 91 23 103 19 107 22 104 39ZM110 41 117 14H129L132 20 129 45ZM134 44 138 21 147 20 151 26 147 45ZM152 46 156 29 162 30 164 42 158 50Z')+
  face(silver,'M93 24l12-2-2 6-12 2ZM117 18h11v6h-12ZM139 24h10l-1 6h-10ZM82 55l10-10 30 3 3 9-13 5-13-1-2 4 14 3 18-8 3-12 25 4-11 18H96Z')+
  face(light,'M84 54l9-9 28 4-1 4-29-3ZM103 73h42l-1 6h-40Z')+
  face(gearColors[0],'M99 81h47l-1 7h-45Z')

// A centred fit uses each slot's real aspect ratio for the side elevation.
export function gearIcon(style:number,box?:[number,number,number,number]){
  const position=box?' x="'+box[0]+'" y="'+box[1]+'" width="'+box[2]+'" height="'+box[3]+'"':''
  const src=views['./sideviews/'+style+'.webp']
  const frame=src&&box?'0 0 '+box[2]+' '+box[3]:'0 0 240 104'
  const art=src?'<image width="100%" height="100%" preserveAspectRatio="xMidYMid meet" href="'+src+'"/>':fist
  return '<svg class="gear-art"'+position+' viewBox="'+frame+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" stroke-linejoin="round">'+art+'</svg>'
}

import type {GuideLeg} from './guide-path'
type Edge={from:number,cost:number,leg:GuideLeg}
type Seed={id:number,cost:number}
type Graph={head:Uint32Array,from:Uint32Array,weights:Float64Array,kind:Uint8Array}
export type RouteTree={costs:Float64Array,next:Int32Array,way:Uint8Array}
export const legs:GuideLeg[]=['foot','car','boat','lift','swim']

// Also used verbatim in the local worker. Keep this a pure calculation
// on numeric arrays: no world objects, input, timing or DOM dependencies.
function search(g:Graph,seeds:Seed[],reuse?:RouteTree){
  const n=g.head.length-1,limit=g.from.length+seeds.length
  const result=reuse??{costs:new Float64Array(n),next:new Int32Array(n),way:new Uint8Array(n)}
  const {costs,next,way}=result
  costs.fill(Infinity);next.fill(-1)
  // At most one successful relaxation per edge. Preserve insertion order
  // and strict tie rules of the directed campus paths.
  const ids=new Uint32Array(limit),values=new Float64Array(limit)
  let size=0
  function push(id:number,value:number){
    let i=size++
    while(i>0){
      const j=(i-1)>>1
      if(values[j]<=value)break
      ids[i]=ids[j];values[i]=values[j];i=j
    }
    ids[i]=id;values[i]=value
  }
  for(const e of seeds){costs[e.id]=e.cost;push(e.id,e.cost)}
  while(size){
    const id=ids[0],cost=values[0]
    size--
    if(size){
      const v=values[size]
      let i=0
      for(;;){
        let j=2*i+1
        if(j>=size)break
        if(j+1<size&&values[j+1]<values[j])j++
        if(values[j]>=v)break
        ids[i]=ids[j];values[i]=values[j];i=j
      }
      ids[i]=ids[size];values[i]=v
    }
    if(cost>costs[id])continue
    for(let j=g.head[id];j<g.head[id+1];j++){
      const from=g.from[j],value=cost+g.weights[j]
      if(value>=costs[from])continue
      costs[from]=value;next[from]=id;way[from]=g.kind[j]
      push(from,value)
    }
  }
  return result
}

export class RouteSearch {
  private readonly graph:Graph
  private worker?:Worker
  private request=0
  private signature=''
  private ready?:RouteTree
  private failed=false
  constructor(nodes:{links:Edge[]}[]){
    const head=new Uint32Array(nodes.length+1)
    for(let i=0;i<nodes.length;i++)head[i+1]=head[i]+nodes[i].links.length
    const count=head[nodes.length]
    const from=new Uint32Array(count),weights=new Float64Array(count),kind=new Uint8Array(count)
    let i=0
    for(const node of nodes)for(const edge of node.links){
      from[i]=edge.from;weights[i]=edge.cost;kind[i]=legs.indexOf(edge.leg);i++
    }
    this.graph={head,from,weights,kind}
  }
  private key(seeds:Seed[]){
    let key=''
    for(const s of seeds)key+=s.id+'/'+s.cost+';'
    return key
  }
  private stop(){
    this.worker?.terminate()
    this.worker=undefined
  }
  private fail(){
    this.failed=true
    this.stop()
  }
  // Only a highlighted map destination can start a job. The worker sees
  // immutable graph data and a handful of validated terminal connections.
  prepare(seeds:Seed[]){
    if(this.failed||typeof Worker==='undefined'||!seeds.length)return
    const key=this.key(seeds)
    if(this.signature===key&&(this.worker||this.ready))return
    this.signature=key
    this.ready=undefined
    try{
      if(!this.worker){
        const code='const search='+search.toString()+
          ';let graph;self.onmessage=({data:m})=>{if(m.graph){graph=m.graph;return}'+
          'const r=search(graph,m.seeds);self.postMessage({id:m.id,r},[r.costs.buffer,r.next.buffer,r.way.buffer])}'
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
        try{this.worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
        const w=this.worker
        w.onerror=e=>{e.preventDefault();if(this.worker===w)this.fail()}
        w.onmessageerror=()=>{if(this.worker===w)this.fail()}
        w.onmessage=({data})=>{
          if(this.worker===w&&data.id===this.request)this.ready=data.r
        }
        w.postMessage({graph:this.graph})
      }
      this.worker.postMessage({id:++this.request,seeds})
    }catch{this.fail()}
  }
  close(){this.stop();this.request++}
  run(seeds:Seed[],reuse?:RouteTree){
    // The game never waits for a job. Recheck the exact connections in
    // case a gate changed, the target moved or the player switched modes.
    if(this.ready&&this.key(seeds)===this.signature){
      const r=this.ready
      this.ready=undefined
      this.signature=''
      return r
    }
    return search(this.graph,seeds,reuse)
  }
}

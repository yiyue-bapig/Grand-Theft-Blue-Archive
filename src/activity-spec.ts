// One on-location game lives in this panel. Stage content is trusted local code.
// The host owns the title, progress, key hints, input, confirmation and score.
export type ActionKey='up'|'left'|'down'|'right'|'ok'
export type MiniPose='stretch'|'pluck'|'sample'|'study'|'toss'|'turn'|'listen'|''
export type Tone='tick'|'hit'|'miss'|'flip'|'chime'|'do'|'re'|'mi'|'sol'|'la'
export interface ActivityHost{
  stage:HTMLElement
  time:()=>number // simulation clock (same as the square's morning routine)
  cue:(sound:Tone)=>void
  pose:(name:MiniPose)=>void
  score:(points:number,step:number,total:number)=>void
  say:(message:string,mode?:'ok'|'bad'|'neutral')=>void
  hint:(keys:ActionKey[],text:string)=>void
  done:(value:number,stars:number,summary:string)=>void // 1..3 stars on completion, 0 on fail
}
export interface MiniRound{
  update:(dt:number,age:number)=>void // simulation seconds since start
  press:(key:ActionKey)=>void
  release?:(key:ActionKey)=>void
}

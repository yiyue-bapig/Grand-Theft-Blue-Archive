import {Skeleton} from 'three'

// Three updates a skeleton once per WebGL render, even when the light,
// several mirrors and the screen all share the same interpolated pose.
// Share only within a frozen scene. Portal drawing can rebase a hierarchy
// during a draw, and is intentionally left on the regular update path.
let serial=0,current=0
export function beginPoseFrame(frozen:boolean){
  const previous=current
  current=frozen?++serial:0
  return previous
}
export function endPoseFrame(previous:number){current=previous}

export class FrameSkeleton extends Skeleton {
  private submitted=0
  override update(){
    if(current!==0&&this.submitted===current)return
    this.writePose()
    this.submitted=current
  }
  protected writePose(){super.update()}
}

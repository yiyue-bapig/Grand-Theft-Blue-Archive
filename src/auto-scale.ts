// Only change the scene buffer. Neither simulation time nor CSS/HUD coordinates
// depend on this factor. Isolated stalls don't trigger a target reallocation.
export class AutoScale {
  private level=0
  private ceiling=1
  private quality=-1
  private enabled=false
  private settle=0
  private span=0
  private count=0
  private slow=0
  private fast=0
  private delayRecovery=0
  private lines=0
  private get scale(){return Math.max(.5,this.ceiling*[1,.87,.75][this.level])}
  configure(quality:number,ceiling:number,enabled:boolean,lines=1080){
    if(this.quality!==quality||ceiling!==this.ceiling||enabled!==this.enabled||lines!==this.lines){
      this.lines=lines
      this.quality=quality
      this.ceiling=ceiling
      this.enabled=enabled
      this.level=this.delayRecovery=0
      this.resume()
    }
    return this.scale
  }
  resume(){
    this.span=this.count=this.fast=this.slow=0
    this.settle=1.5
  }
  update(delta:number){
    if(!this.enabled)return this.scale
    // A pause/focus change sends a zero delta. A genuinely slow computer
    // may need more than 250 ms per frame for a while: keep adapting there.
    if(delta<=0){this.resume();return this.scale}
    if(this.settle>0){this.settle-=delta;return this.scale}
    this.delayRecovery=Math.max(0,this.delayRecovery-delta)
    this.span+=Math.min(delta,.1)
    this.count++
    if(this.span<.8)return this.scale
    const rate=this.count/this.span
    this.span=this.count=0
    this.slow=rate<34?this.slow+1:0
    this.fast=rate>50?this.fast+1:0
    if(this.slow>=2&&this.level<2){
      this.level++
      this.delayRecovery=12
      this.resume()
    }else if(this.fast>=9&&this.level>0&&this.delayRecovery===0){
      this.level--
      this.resume()
    }
    return this.scale
  }
}

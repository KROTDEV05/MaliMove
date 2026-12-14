export type Point={x:number,y:number,z:number,visibility?:number}
export type Frame={points:Point[],angle:number,valid:boolean,raised:boolean,straight:boolean,level:boolean,single:boolean,aligned:boolean}
export const blank:Frame={points:[],angle:0,valid:false,raised:false,straight:false,level:false,single:false,aligned:false}
const seen=(p:Point)=>p && (p.visibility??1)>.53&&p.x>0&&p.x<1&&p.y>0&&p.y<1
function angle(s:Point,h:Point,e:Point){
  const a=[h.x-s.x,h.y-s.y,h.z-s.z], b=[e.x-s.x,e.y-s.y,e.z-s.z]
  const len=Math.hypot(...a)*Math.hypot(...b)
  return len?Math.round(Math.acos(Math.min(1,Math.max(-1,a.reduce((n,v,i)=>n+v*b[i],0)/len)))*180/Math.PI):0
}
export function measure(points:Point[][],world:Point[][],move:number):Frame{
  if(points.length!==1||!world[0])return blank
  const p=points[0],w=world[0]
  const ok=(...ids:number[])=>ids.every(i=>seen(p[i]))
  const raised=ok(11,12,15,16)&&p[15].y<p[11].y-.03&&p[16].y<p[12].y-.03
  const both=move===2
  const valid=ok(11,12,14,16,23,24)&&(!both||ok(13,15))
  const width=Math.max(.03,Math.abs(p[11].x-p[12].x))
  const straight=valid&&Math.abs((p[11].x+p[12].x-p[23].x-p[24].x)*.5)<.34*width
  const level=valid&&Math.abs(w[11].y-w[12].y)<.12
  const right=valid?angle(w[12],w[24],w[14]):0
  const a=both&&valid?Math.min(right,angle(w[11],w[23],w[13])):right
  const span=Math.abs(w[14].x-w[12].x),depth=Math.abs(w[14].z-w[12].z)
  const aligned=valid&&(both?Math.hypot(w[15].x-w[16].x,w[15].y-w[16].y,w[15].z-w[16].z)<.28:
    a<30||a>150||(move===0?depth>=span*.72:span>=depth*.72))
  return {points:p,angle:a,raised,valid,single:true,straight,level,aligned}
}
export class Counter {
  phase:'down'|'up'|'hold'|'return'='down'
  reps=0
  held=0
  peaks:number[]=[]
  peak=0
  last=0
  resetHold(){this.held=0;this.last=0;this.phase='down';this.peak=0}
  next(frame:Frame,now:number,target:number,hold:number){
    const elapsed=now-this.last
    if(!frame.valid||!frame.single||elapsed>800){this.resetHold();if(!frame.valid||!frame.single)return false}
    this.last=now
    const low=frame.angle<Math.min(42,target*.6)
    if(this.phase==='down'||this.phase==='return'){
      if(low)this.phase='up'
      return false
    }
    if(!frame.aligned||!frame.straight||frame.angle<target-(this.phase==='hold'?4:0)){
      this.held=0;this.peak=0;this.phase='up';return false
    }
    this.peak=Math.max(this.peak,frame.angle)
    if(this.phase==='hold')this.held+=Math.min(elapsed,350)/1000
    this.phase='hold'
    if(this.held+.0001<hold)return false
    this.reps++;this.peaks.push(this.peak);this.peak=0;this.held=0;this.phase='return'
    return true
  }
}
const edges=[[0,2],[2,7],[0,5],[5,8],[9,10],[11,12],[11,13],[13,15],[12,14],[14,16],[15,17],[15,19],[15,21],[16,18],[16,20],[16,22],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[27,31],[28,30],[28,32]]
export function drawPose(c:CanvasRenderingContext2D,p:Point[],good:boolean){
  const {width:w,height:h}=c.canvas
  c.lineCap='round';c.lineWidth=4;c.strokeStyle=good?'#62f9c1':'#d3b1ff';c.shadowColor='#270b6666';c.shadowBlur=5
  for(const [a,b] of edges){
    if(!seen(p[a])||!seen(p[b]))continue
    c.beginPath();c.moveTo(p[a].x*w,p[a].y*h);c.lineTo(p[b].x*w,p[b].y*h);c.stroke()
  }
  c.fillStyle='#fff';c.lineWidth=2
  p.forEach((v,i)=>{if(seen(v)){c.beginPath();c.arc(v.x*w,v.y*h,i<11?2.4:5,0,Math.PI*2);c.fill();c.stroke()}})
}

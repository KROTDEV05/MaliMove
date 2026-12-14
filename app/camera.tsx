'use client'
import {useEffect,useRef,useState} from 'react'
import { Camera, FlipHorizontal2, RotateCw, ScanLine, X, Grid2X2, ScanFace, KeyRound, RefreshCcw } from 'lucide-react'
import {api,Back,errors,Privacy,Retry,useApp} from './common'
import {usePrompt} from './voice'
import {faceFrames} from './intake'
import {drawPose,Frame,measure} from './motion'

export async function library(file:string){
  const url=new URL(file,window.location.origin).href
  return import(/* @vite-ignore */ url)
}
type PoseModel={detectForVideo:(input:HTMLCanvasElement,time:number)=>{landmarks:Frame['points'][], worldLandmarks:Frame['points'][]}}
let detector:Promise<PoseModel>|undefined
async function loadPose(){
  if(!detector)detector=library('/vision/pose.js').then(async m=>{
    const vision=await m.FilesetResolver.forVisionTasks('/vision')
    return m.PoseLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:'/vision/pose.task'},runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.55,minTrackingConfidence:.55})
  }).catch(e=>{detector=undefined;throw e})
  return detector
}
let faces:Promise<any>|undefined
async function loadFaces(){
  if(!faces)faces=library('/face/scan.js').then(async m=>{
    await Promise.all([m.nets.tinyFaceDetector,m.nets.faceLandmark68TinyNet,m.nets.faceRecognitionNet].map(net=>net.loadFromUri('/face')))
    return m
  }).catch(e=>{faces=undefined;throw e})
  return faces
}
async function openVideo(video:HTMLVideoElement){
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720}},audio:false})
  video.muted=true;video.playsInline=true;video.srcObject=stream
  try{await video.play()}catch(e){stream.getTracks().forEach(t=>t.stop());throw e}
  return stream
}
function copyFrame(video:HTMLVideoElement,c:HTMLCanvasElement,rotation:number){
  const w=video.videoWidth,h=video.videoHeight
  const scale=Math.min(1,960/Math.max(w,h))
  const width=Math.round((rotation%180?h:w)*scale),height=Math.round((rotation%180?w:h)*scale)
  if(c.width!==width||c.height!==height){c.width=width;c.height=height}
  const ctx=c.getContext('2d',{willReadFrequently:true})!
  ctx.save();ctx.translate(c.width/2,c.height/2);ctx.rotate(rotation*Math.PI/180)
  ctx.drawImage(video,-w*scale/2,-h*scale/2,w*scale,h*scale);ctx.restore()
  return ctx
}
export function Gesture(props:{progress:(v:number)=>void,ready:()=>void,done:()=>void,error:(s:string)=>void}){
  const cb=useRef(props);cb.current=props
  useEffect(()=>{
    let active=true,stream:MediaStream|undefined,timer=0
    const video=document.createElement('video'), canvas=document.createElement('canvas')
    const close=()=>{active=false;window.clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());video.srcObject=null}
    async function start(){
      try{
        stream=await openVideo(video)
        if(!active){close();return}
        const pose=await loadPose()
        if(!active)return
        cb.current.ready()
        let since=0,previous=0
        function loop(){
          if(!active)return
          if(!stream?.active)throw Error()
          if(document.hidden||video.readyState<2){since=0;return}
          copyFrame(video,canvas,Number(localStorage.getItem('mali-rotation')||0))
          const now=performance.now()
          const r=pose.detectForVideo(canvas,now)
          if(!measure(r.landmarks,r.worldLandmarks,0).raised||now-previous>700)since=0
          else since=since||now
          previous=now
          const value=since?Math.min(1,(now-since)/3000):0
          cb.current.progress(value)
          if(value===1){close();cb.current.done()}
        }
        function tick(){
          if(!active)return
          try{loop();timer=window.setTimeout(tick,100)}catch{close();cb.current.error('camera')}
        }
        tick()
      }catch{if(active){close();cb.current.error(stream?'model':'camera')}}
    }
    start()
    return close
  },[])
  return null
}
type Capture={vector:number[],confirm:number[]}
type CameraProps={
  enroll?:boolean; index?:number; skeleton?:boolean; hud?:boolean; hideVideo?:boolean
  onFrame?:(f:Frame,time:number)=>void; onFace?:(data:Capture)=>void
  onError?:(key:string)=>void; onReady?:()=>void; close?:()=>void
}
export function CameraView(props:CameraProps){
  const {t,speak}=useApp()
  const canvas=useRef<HTMLCanvasElement>(null),cb=useRef(props);cb.current=props
  const [turn,rotate]=useState(()=>Number(localStorage.getItem('mali-rotation')||0))
  const [mirror,flip]=useState(()=>localStorage.getItem('mali-reflect')!=='0')
  const [grid,gridOn]=useState(false),[state,set]=useState('wait'),[fps,rate]=useState(0)
  const [problem,err]=useState(''),[retry,again]=useState(0)
  const [accepted,count]=useState(0)
  const isFace=!!props.onFace
  useEffect(()=>{
    let active=true,stream:MediaStream|undefined,timer=0
    const video=document.createElement('video'), frame=document.createElement('canvas')
    const output=canvas.current!
    const close=()=>{active=false;window.clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());video.srcObject=null}
    function fail(key:string){if(!active)return;close();err(key);cb.current.onError?.(key)}
    async function start(){
      set('wait');err('');count(0)
      try{
        stream=await openVideo(video)
        if(!active){close();return}
        stream.getVideoTracks()[0].onended=()=>fail('camera')
        set('load')
        const pose=isFace?null:await loadPose(), face=isFace?await loadFaces():null
        if(!active)return
        set(isFace?'front':'ready');cb.current.onReady?.()
        let first:number[]|null=null,step=0,frames=0,last=performance.now(),lost=0,since=0
        let sampleTime=-1,samples=0
        const sum=new Float64Array(128)
        function restartCapture(){first=null;step=0;samples=0;sum.fill(0);count(0)}
        async function tick(){
          if(!active)return
          try{
            if(!stream?.active) return fail('camera')
            if(document.hidden||video.readyState<2){timer=window.setTimeout(tick,180);return}
            const now=performance.now()
            if(isFace&&sampleTime===video.currentTime){timer=window.setTimeout(tick,24);return}
            sampleTime=video.currentTime
            copyFrame(video,frame,turn)
            if(output.width!==frame.width||output.height!==frame.height){output.width=frame.width;output.height=frame.height}
            const ctx=output.getContext('2d')!
            if(cb.current.hideVideo){ctx.fillStyle='#24183e';ctx.fillRect(0,0,output.width,output.height)}
            else ctx.drawImage(frame,0,0)
            if(pose){
              const {landmarks,worldLandmarks}=pose.detectForVideo(frame,now)
              const f=measure(landmarks,worldLandmarks,cb.current.index||0)
              if(cb.current.skeleton)drawPose(ctx,f.points,f.straight&&f.aligned)
              cb.current.onFrame?.(f,now)
            }else{
              const matches=await face.detectAllFaces(frame,new face.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:.52})).withFaceLandmarks(true).withFaceDescriptors()
              if(!active)return
              const match=matches[0]
              if(matches.length!==1||match.detection.box.width<frame.width*.17){
                if(++lost>=5||matches.length>1)restartCapture()
                set(matches.length>1?'many':match?'closer':'front')
              }else{
                lost=0
                const mark=match.landmarks.positions
                const ratio=(mark[30].x-mark[36].x)/(mark[45].x-mark[36].x)
                const deviation=Math.abs(ratio-.5)
                if(step&&!cb.current.enroll&&now-since>18000)restartCapture()
                if(!step){
                  set('front')
                  if(deviation<.14){first=Array.from(match.descriptor);step=1;since=now;set('turn')}
                }else if(step===1){
                  set('turn')
                  if(deviation>.195){step=2;set('back')}
                }else if(cb.current.enroll&&first){
                  if(deviation>=.14){set('back')}
                  else{
                    const sample=Array.from(match.descriptor) as number[]
                    if(Math.hypot(...sample.map((v,i)=>v-first![i]))>.43){restartCapture();set('front')}
                    else{
                      set('holdFace')
                      sample.forEach((v,i)=>{sum[i]+=v})
                      count(++samples)
                      if(samples===faceFrames){
                        const vector=Array.from(sum,v=>v/samples)
                        set('finished');close();cb.current.onFace?.({vector,confirm:sample});return
                      }
                    }
                  }
                }else if(deviation<.14&&first){
                  const second=Array.from(match.descriptor) as number[]
                  if(Math.hypot(...second.map((v,i)=>v-first![i]))>.43){step=0;first=null;set('front')}
                  else{set('finished');close();cb.current.onFace?.({vector:first,confirm:second});return}
                }
              }
            }
            frames++
            if(now-last>1000){rate(Math.round(frames*1000/(now-last)));last=now;frames=0}
            if(active)timer=window.setTimeout(tick,Math.max(12,(isFace?(cb.current.enroll?54:125):70)-(performance.now()-now)))
          }catch{fail('model')}
        }
        tick()
      }catch{fail(stream?'model':'camera')}
    }
    start()
    return close
  },[isFace,turn,retry])
  const tip=({
    wait:t('กำลังเปิดกล้อง…','Opening camera…','正在打开摄像头…'),
    load:t('กำลังเตรียมตัวตรวจจับ…','Preparing tracker…','正在加载模型…'),
    holdFace:t('มองกล้องนิ่ง ๆ สักครู่ค่ะ','Keep looking into the camera','请继续注视摄像头'),
    front:t('มองตรงเข้ากล้อง','Look into the camera','请正视摄像头'),
    turn:t('หันหน้าช้า ๆ ไปด้านข้างเล็กน้อย','Slowly turn your head a little','请稍微转头'),
    back:t('มองตรงอีกครั้ง','Look straight ahead again','请再次正视摄像头'),
    closer:t('ขยับเข้าใกล้กล้องอีกนิด','Move a bit closer','请靠近一些'),
    many:t('ให้อยู่ในกล้องเพียงคนเดียว','One person only','请确保画面中只有一人'),
    finished:t('กำลังตรวจสอบ…','Checking…','正在验证…')
  } as Record<string,string>)[state]
  usePrompt(speak,!isFace?'':problem?'unavailable':state==='holdFace'?'facewait':state==='front'||state==='back'?'ready':['turn','closer','many'].includes(state)?state:'',problem?errors(problem,t):tip||'',180)
  const mirrorLabel=t('กลับภาพ','Mirror','镜像'),rotateLabel=t('หมุนภาพ','Rotate','旋转'),calib=t('ตารางจัดตำแหน่ง','Alignment grid','校准网格')
  return <div className="cameraView">
    <canvas ref={canvas} style={{transform:mirror?'scaleX(-1)':undefined}}/>
    {!problem&&<>
      {isFace&&!['wait','load'].includes(state)&&<div className="oval"/>}
      {grid&&<div className="gridLines"/>}
      <div className="camTools">
        <button title={rotateLabel} aria-label={rotateLabel} onClick={()=>{const a=(turn+90)%360;rotate(a);localStorage.setItem('mali-rotation',String(a))}}><RotateCw/>{turn}°</button>
        <button title={mirrorLabel} aria-label={mirrorLabel} aria-pressed={mirror} onClick={()=>{flip(!mirror);localStorage.setItem('mali-reflect',mirror?'0':'1')}}><FlipHorizontal2/></button>
        <button title={calib} aria-label={calib} aria-pressed={grid} onClick={()=>gridOn(!grid)}><Grid2X2/></button>
        {props.close&&<button aria-label={t('ปิดกล้อง','Close camera','关闭摄像头')} onClick={props.close}><X/></button>}
      </div>
      {props.enroll&&<div className="faceProgress"><progress max={faceFrames} value={accepted}/><strong>{accepted} / {faceFrames}</strong></div>}
      {tip&&<div className={'camTip '+(['wait','load'].includes(state)?'loading':'')}><ScanLine/>{tip}</div>}
      {(grid||props.hud)&&<output>{fps} FPS · {canvas.current?.width} × {canvas.current?.height}</output>}
    </>}
    {problem&&<div className="cameraError mid"><Retry msg={problem} retry={()=>again(a=>a+1)}/></div>}
  </div>
}
export function FaceScan(){
  const {t,go,login,speak}=useApp()
  const [status,setStatus]=useState('check'),[session,reset]=useState(0)
  useEffect(()=>{let here=true
    api('status').then(d=>{if(here)setStatus(d.faces?'consent':'empty')}).catch(()=>{if(here)setStatus('server')})
    return()=>{here=false}
  },[session])
  usePrompt(speak,status==='consent'?'agree':status==='empty'?'newface':status==='badface'?'other':status==='server'?'retry':'',status==='empty'?t('ยังไม่มีใบหน้าที่ลงทะเบียน','Please use PIN instead.','请使用 PIN。'):t('ยืนยันใบหน้า','Choose face scan or PIN.','请选择人脸识别或 PIN。'))
  const here=useRef(true)
  useEffect(()=>{here.current=true;return()=>{here.current=false}},[])
  async function scan(data:Capture){
    setStatus('check')
    try{const p=await api('face',data);if(here.current)login(p)}catch(e){if(here.current)setStatus((e as Error).message)}
  }
  return <main className="center">
    <section className="pane scanPane">
      <div className="topline"><Back onClick={()=>go('home')}/><h2>{t('สแกนใบหน้า','Face scan','人脸识别')}</h2></div>
      {status==='scan'?<CameraView onFace={scan} close={()=>go('home')}/>:<div className="mid scanMessage">
        <ScanFace className="emblem"/>
        {status==='check'?<p>{t('กำลังตรวจสอบ…','Checking…','正在验证…')}</p>:status==='empty'?<p>{t('ยังไม่มีใบหน้าที่ลงทะเบียน ใช้ PIN หรือแตะลงทะเบียนคนไข้ใหม่ได้เลยค่ะ','Use a PIN or register a new patient to add a face.','暂无人脸记录。请使用 PIN 或登记新患者。')}</p>:status==='consent'?<>
          <p>{t('ระบบจะส่งเฉพาะค่าที่วัดจากใบหน้าไปเปรียบเทียบกับข้อมูลในฐานของเว็บไซต์นี้','Face measurements will be compared with enrolled profiles in this site’s database.','系统将面部特征数据与本站已注册资料进行比对。')}</p>
          <button className="primary" onClick={()=>setStatus('scan')}><Camera/>{t('ยินยอมและเปิดกล้อง','Agree & start camera','同意并打开摄像头')}</button>
        </>:<Retry msg={status} retry={()=>reset(x=>x+1)}/>}
      </div>}
      <Privacy/>
      <button className="outline" onClick={()=>go('pin')}><KeyRound/>{t('กดรหัส 4 ตัวแทน','Use 4-digit PIN','使用 4 位 PIN')}</button>
    </section>
  </main>
}

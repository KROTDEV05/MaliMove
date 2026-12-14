'use client'
import React,{useContext,createContext,useEffect,useRef,useState} from "react"
import {X, ChevronLeft, ChevronRight, Minus, Plus, ShieldCheck, RefreshCcw} from 'lucide-react'

export const langs=['ไทย','English','中文'], locales=['th-TH','en-US','zh-CN']
export type Text=(th:string,en:string,cn:string)=>string
export type Plan={goal:number,target:number,hold:number}
export const defaultPlan:Plan={goal:10,target:90,hold:1.5}
export type Role='patient'|'face'|'admin'|'pt'
export type Profile={role:Role, name:string, patient?:string, plan?:Plan, expiresIn:number}
export type Person={id:string,name:string,hn?:string,plan:Plan,hasFace:boolean,created:number}
export type Result=Plan & {id:string, move:number, reps:number, angle:number, duration:number, mode:'live'|'manual'|'demo',created:number}
export const moves=(t:Text)=>[
  t('ยกแขนขวาไปด้านหน้า','Right arm forward','右臂前举'),
  t('กางแขนขวาด้านข้าง','Right arm to the side','右臂侧举'),
  t('ประสานมือยกขึ้นเหนือศีรษะ','Raise both hands together','双手交握上举')
]
export const instructions=(t:Text)=>[
  t('ค่อย ๆ ยกแขนขวาไปข้างหน้า ค้างไว้ แล้วลดแขนลงช้า ๆ','Slowly raise your right arm forward. Hold, then lower gently.','右臂慢慢向前抬起，保持片刻后缓慢放下。'),
  t('กางแขนขวาออกด้านข้างช้า ๆ ลำตัวตรง ค้างไว้ แล้วลดแขนลง','Raise your right arm out to the side. Stay upright, hold, then lower.','保持身体直立，慢慢向侧面抬起右臂，保持后放下。'),
  t('ประสานมือทั้งสองข้าง ค่อย ๆ ยกขึ้นเท่าที่สบาย ค้างไว้ แล้วลดลง','Clasp your hands. Lift only as far as comfortable, hold, then lower.','双手交握，慢慢举到舒适的高度，保持后放下。')
]
export const safety=(t:Text)=>t('ทำตามที่นักกายภาพแนะนำ หยุดทันทีหากเจ็บหรือเวียนศีรษะ','Follow your therapist’s advice. Stop if you feel pain or dizziness.','请遵循治疗师的指导。若疼痛或头晕，请立即停止。')
export const errors=(key:string,t:Text)=>({
  denied:t('ไม่มีสิทธิ์เข้าใช้งาน กรุณาเข้าสู่ระบบใหม่','Access denied. Sign in again.','请重新登录。'),
  expired:t('หมดเวลาใช้งาน กรุณาเข้าสู่ระบบใหม่','Session expired. Please sign in again.','登录已过期，请重新登录。'),
  age:t('ตรวจสอบวันเกิดหรืออายุ 1–120 ปี','Check date of birth or age (1–120).','请检查出生日期或年龄（1–120岁）。'),
  phone:t('กรอกเบอร์โทร 9 หรือ 10 หลัก','Enter 9 or 10 digits.','电话应为 9 或 10 位。'),
  hn:t('ใช้ตัวอักษรอังกฤษ ตัวเลข หรือขีดกลาง 3–24 ตัว','Use letters, digits or hyphens (3–24).','使用 3–24 个字母、数字或连字符。'),
  hnused:t('รหัส HN นี้ซ้ำ กรุณาเลือกใหม่','HN in use. Choose another.','此编号已被使用。'),
  setup:t('รหัสตั้งค่าครั้งแรกไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง','Check the owner setup code and try again.','请检查首次设置码。'),
  admin:t('กรุณาใช้บัญชีผู้ดูแลระบบ','An administrator is required.','请使用管理员账户。'),
  duplicate:t('มีชื่อผู้ใช้นี้แล้ว','Username already in use.','该用户名已被使用。'),
  invalid:t('ตรวจสอบข้อมูลที่กรอกอีกครั้ง','Please check your entries.','请检查输入。'),
  badlogin:t('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง','Incorrect username or password.','用户名或密码错误。'),
  badpin:t('ไม่พบรหัสนี้ ลองใหม่หรือเรียกเจ้าหน้าที่','PIN not found. Retry or ask staff.','PIN 无效，请重试或联系工作人员。'),
  badface:t('ยืนยันใบหน้าไม่ได้ ลองอีกครั้งหรือใช้ PIN','Face not recognized. Try again or use a PIN.','未能识别人脸。请重试或使用 PIN。'),
  sameface:t('ใบหน้านี้อาจลงทะเบียนแล้ว โปรดตรวจสอบ','This face may already be enrolled.','此人脸可能已注册。'),
  pinused:t('รหัสนี้ใช้ไม่ได้ กรุณาเลือก PIN ใหม่','Choose a different PIN.','请选择其他 PIN。'),
  limit:t('ลองหลายครั้งเกินไป รอ 1 นาทีแล้วลองอีกครั้ง','Too many attempts. Try again in 1 minute.','尝试次数过多，请等候一分钟。'),
  camera:t('ใช้กล้องไม่ได้ โปรดตรวจสอบกล้องและสิทธิ์ของเบราว์เซอร์','Check your camera and browser permissions.','请检查摄像头和浏览器权限。'),
  model:t('โหลดตัวตรวจจับไม่ได้ โปรดลองอีกครั้ง','Could not start detection. Try again.','无法启动识别，请重试。'),
  motion:t('ดูภาพกล้องอย่างเดียว ไม่สามารถตรวจจับท่าทางได้','Motion tracking unavailable.','无法识别动作。')
} as Record<string,string>)[key]||t('เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง','Connection failed. Please try again.','连接失败，请重试。')

let token=''
type Responses={
  register:{ok:boolean,hn:string},patient:{ok:boolean,hn:string},edit:{ok:boolean,hn:string},
  intake:{team:{id:string,name:string,role:string}[],record:import('./intake').Intake|null,self:string},
  pin:Profile & {token:string}, face:Profile & {token:string}, staffLogin:Profile & {token:string},addStaff:Profile & {token:string},
  status:{ready:boolean,faces:boolean,setup:boolean},list:{people:Person[]},queue:{calls:Array<{id:string,created:number,device:string}>},
  call:{id:string},checkCall:{status:string},history:{items:Result[]}
}
export async function api<A extends string>(action:A,data:object={}):Promise<A extends keyof Responses?Responses[A]:{ok:boolean}>{
  const currentToken=token
  const reply=await fetch('/api/kiosk',{method:'POST',cache:'no-store',headers:{'content-type':'application/json','x-mali-session':token},body:JSON.stringify({...data,action}),signal:AbortSignal.timeout(15000)})
  if(reply.headers.get('content-type')?.includes('application/json')===false)throw Error('server')
  const body=await reply.json() as {error?:string}
  if(currentToken!==token)throw Error('expired')
  if(body.error==='expired'&&currentToken)window.dispatchEvent(new Event('mali-session-expired'))
  if(body.error||!reply.ok)throw Error(body.error||'server')
  return body as A extends keyof Responses?Responses[A]:{ok:boolean}
}
export const setToken=(key='')=>{token=key}
export const deviceName=()=>{const k='mali-name';let device=localStorage.getItem(k);if(!device){device='MALI-'+crypto.randomUUID().slice(0,4).toUpperCase();localStorage.setItem(k,device)}return device}
export function chime() {
  try{
    const ctx=new AudioContext()
    for(const [i,frequency] of [659,880].entries()){
      const osc=ctx.createOscillator(), g=ctx.createGain(), start=ctx.currentTime+i*.17
      osc.frequency.value=frequency;osc.connect(g);g.connect(ctx.destination)
      g.gain.setValueAtTime(.001,start);g.gain.exponentialRampToValueAtTime(.08,start+.02);g.gain.exponentialRampToValueAtTime(.0001,start+.55)
      osc.start(start);osc.stop(start+.57)
    }
    setTimeout(()=>ctx.close(),1000)
  }catch{}
}
export {silence as stopSpeech} from './voice'
export type ModalName='language'|'help'|'about'|'gesture'|'logout'|'sleep'|'fullscreen'|null
export type Screen='home'|'register'|'scan'|'pin'|'auth'|'staff'|'program'|'workout'|'summary'|'history'
export const AppContext=createContext<{
  lang:number,t:Text, sound:boolean, toggleSound:()=>void, speak:import('./voice').Say,
  setModal:(m:ModalName)=>void, modal:ModalName, profile:Profile|null, login:(p:Profile&{token:string})=>void,
  go:(s:Screen)=>void,logout:()=>void, show:(s:string)=>void
}>(null!)
export const useApp=()=>useContext(AppContext)
export function Modal({title,onClose,children,wide=false}:{title:string,onClose?:()=>void,children:React.ReactNode,wide?:boolean}){
  const {t}=useApp()
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const item=ref.current!
    item.showModal()
    return ()=>item.close()
  },[])
  return <dialog ref={ref} className={'modal'+(wide?' wide':'')} aria-label={title} onCancel={e=>{e.preventDefault();onClose?.()}}>
    <div className="modalTop"><h2>{title}</h2>{onClose&&<button className="icon" aria-label={t('ปิด','Close','关闭')} onClick={onClose}><X/></button>}</div>
    {children}
  </dialog>
}
export function Back({onClick,label}:{onClick:()=>void,label?:string}){
  const {t}=useApp()
  return <button className="back flat" type="button" onClick={onClick}><ChevronLeft/>{label||t('ย้อนกลับ','Back','返回')}</button>
}
export function Pagination({page,pages,set}:{page:number,pages:number,set:(n:number)=>void}){
  const {t}=useApp()
  return pages<=1?null:<div className="line paging">
    <button className="icon" onClick={()=>set(page-1)} disabled={page===0} aria-label={t('ก่อนหน้า','Previous','上一页')}><ChevronLeft/></button>
    {page+1} / {pages}
    <button className="icon" onClick={()=>set(page+1)} disabled={page+1>=pages} aria-label={t('ถัดไป','Next','下一页')}><ChevronRight/></button>
  </div>
}
export function PlanEditor({plan,set}:{plan:Plan,set:(p:Plan)=>void}){
  const {t}=useApp()
  function item(key:keyof Plan,title:string,step:number,min:number,max:number,unit:string){
    const value=plan[key],change=(n:number)=>set({...plan,[key]:n})
    return <div className="adjust"><span>{title}</span><div>
      <button className="icon" type="button" aria-label={'- '+title} disabled={value<=min} onClick={()=>change(value-step)}><Minus/></button>
      <strong>{value}{unit}</strong>
      <button className="icon" type="button" aria-label={'+ '+title} disabled={value>=max} onClick={()=>change(value+step)}><Plus/></button></div></div>
  }
  return <div className="adjustments">
    {item('goal',t('จำนวนครั้ง','Repetitions','次数'),1,1,30,'')}
    {item('hold',t('ค้างท่า','Hold time','保持时间'),.5,.5,5,t(' วิ',' s','秒'))}
    {item('target',t('เริ่มนับที่','Count at','计数角度'),5,30,165,'°')}
  </div>
}
export function Privacy(){
  const {t}=useApp()
  return <p className="note line"><ShieldCheck/>{t('ไม่บันทึกภาพหรือวิดีโอจากกล้อง','Camera images and video are not stored.','不会保存摄像头图像或视频。')}</p>
}
export function Retry({retry,msg}:{retry:()=>void,msg:string}){
  const {t}=useApp()
  return <div className="stack"><p role="alert" className="error">{errors(msg,t)}</p><button className="outline" onClick={retry}><RefreshCcw/>{t('ลองอีกครั้ง','Retry','重试')}</button></div>
}

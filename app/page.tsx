'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AudioLines, BellRing, Camera, Check, ChevronDown, ChevronRight, Clock3, Hand, KeyRound, Info, Languages, LogOut, Maximize, Minimize, Moon, ScanFace, Sparkle, UserPlus, UserRoundCog, Volume2, VolumeX, X } from 'lucide-react'
import { api, AppContext, chime, deviceName, errors, langs, locales, Modal, ModalName, Profile, Result, Screen, setToken, stopSpeech, Text, useApp } from './common'
import {say,Say,usePrompt,voiceSpeed} from './voice'
import { Auth, Pin, Staff } from './accounts'
import { Enroll } from './registration'
import { FaceScan, Gesture, library } from './camera'
import { Program, Workout, Summary, History } from './training'

function Backdrop(){
  return <div className="backdrop" aria-hidden>
    <svg preserveAspectRatio="none" viewBox="0 0 1440 650" className="waves">
      <defs>
        <linearGradient id="tide"><stop stopColor="#b698ff" stopOpacity=".36"/><stop offset=".45" stopColor="#e6d8ff" stopOpacity=".2"/><stop offset=".8" stopColor="#fff" stopOpacity=".54"/><stop offset="1" stopColor="#d3b9ff" stopOpacity=".63"/></linearGradient>
        <linearGradient id="tide2"><stop stopColor="#ffffff" stopOpacity=".5"/><stop offset=".6" stopColor="#fff" stopOpacity=".22"/><stop offset="1" stopColor="#b993fe" stopOpacity=".32"/></linearGradient>
      </defs>
      <path d="M-80 108C332 551 756 558 1580 116V680H-80Z" fill="url(#tide)" />
      <path d="M-30 420C410 671 1220 96 1470 322V680H-30Z" fill="url(#tide2)" />
      <path d="M-20 330C335 510 712 540 1460 278" stroke="white" strokeWidth="2" fill="none" opacity=".63"/>
      <path d="M-20 338C335 518 712 552 1460 297" stroke="white" fill="none" opacity=".5"/>
    </svg>
  </div>
}
function Brand(){
  return <div className="brand" aria-label="MaliMove"><img alt="" src="/favicon.svg"/><span>Mali<b>Move</b></span></div>
}
function Clock(){
  const {lang}=useApp()
  const [now,set]=useState<Date>()
  useEffect(()=>{set(new Date());const timer=setInterval(()=>set(new Date()),5000);return()=>clearInterval(timer)},[])
  return <time className="clock"><Clock3/><strong>{now?.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</strong><span>{now?.toLocaleDateString(locales[lang],{day:'numeric',month:'short',year:'numeric'})}</span></time>
}
const signInPrompt=(t:Text)=>t('เลือกสแกนใบหน้า หรือกดรหัสสี่ตัวได้เลยค่ะ','Choose face scan or enter your four-digit PIN.','请选择人脸识别或输入四位 PIN。')
function Header({home,training}:{home:boolean,training:boolean}){
  const {t,profile,logout,setModal,sound,toggleSound,lang,speak}=useApp()
  const [full,setFull]=useState(false)
  useEffect(()=>{const fn=()=>setFull(!!document.fullscreenElement);fn();document.addEventListener('fullscreenchange',fn);return()=>document.removeEventListener('fullscreenchange',fn)},[])
  async function screen(){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{setModal('fullscreen')}
  }
  const voice=sound?t('ปิดเสียง','Mute','静音'):t('เปิดเสียง','Sound on','打开声音')
  const maximize=full?t('ออกจากเต็มจอ','Exit full screen','退出全屏'):t('เต็มจอ','Full screen','全屏')
  return <header className="toolbar">
    <Brand/>
    <nav>
      {home&&sound&&<button className="flat listenHome" aria-label={t('ฟังวิธีใช้','Listen','语音说明')} onClick={()=>speak(signInPrompt(t),undefined,'face')}><AudioLines/>{t('ฟังวิธีใช้','Listen','语音说明')}</button>}
      {!home&&!profile&&<button className="flat rest" onClick={()=>setModal('sleep')}><Moon/>{t('พักหน้าจอ','Sleep','休眠')}</button>}
      <button className="tool" aria-label={voice} title={voice} onClick={toggleSound} aria-pressed={sound}>{sound?<Volume2/>:<VolumeX/>}</button>
      <button className="tool language" onClick={()=>setModal('language')}><Languages/>{langs[lang]}<ChevronDown/></button>
      <button className="tool stretch" aria-label={maximize} title={maximize} onClick={screen}>{full?<Minimize/>:<Maximize/>}</button>
      {profile&&!training&&<button className="tool exit" onClick={()=>setModal('logout')} aria-label={t('ออกจากระบบ','Sign out','退出登录')}><LogOut/><span>{t('ออกจากระบบ','Sign out','退出登录')}</span></button>}
    </nav>
  </header>
}
function Buddy(){
  const image=useRef<HTMLImageElement>(null),surface=useRef<HTMLCanvasElement>(null)
  const [animated,show]=useState(false)
  useEffect(()=>{
    let active=true,dispose:(()=>void)|undefined
    const canvas=surface.current!,pic=image.current!
    const update=async()=>{
      dispose?.();dispose=undefined;show(false)
      try{
        const [model]=await Promise.all([library('/model/three.js?v=2'),pic.decode()])
        if(active&&!dispose)dispose=model.mascot(canvas,pic,()=>{if(active)show(true)})
      }catch(error){if(active){console.warn('Mali preview unavailable',error);show(false)}}
    }
    const lost=()=>show(false)
    canvas.addEventListener('webglcontextlost',lost)
    canvas.addEventListener('webglcontextrestored',update)
    void update()
    return()=>{
      active=false;dispose?.()
      canvas.removeEventListener('webglcontextlost',lost)
      canvas.removeEventListener('webglcontextrestored',update)
    }
  },[])
  return <div className="buddy" aria-hidden="true">
    <div className="aura"/><div className="platform"/><div className="ground"/>
    <svg className="floatHeart" viewBox="0 0 98 95" fill="none">
      <defs>
        <radialGradient id="h" cx="33%" cy="20%" r="75%"><stop stopColor="#ffd2e9"/><stop offset=".58" stopColor="#ff87ba"/><stop offset="1" stopColor="#ea5695"/></radialGradient>
        <filter id="blurme"><feGaussianBlur stdDeviation="2"/></filter>
      </defs>
      <path d="M49 87C42 86 5 57 5 33 5 5 36-1 49 17 63-1 93 5 93 33 93 57 56 86 49 87Z" fill="url(#h)" stroke="#ffb3d2" strokeWidth="2"/>
      <path d="M15 32Q16 19 28 17" stroke="white" strokeWidth="6" strokeLinecap="round" filter="url(#blurme)" opacity=".82"/>
    </svg>
    <span className="plus3d"/><span className="plus3d plusSmall"/>
    <Sparkle className="shine s1"/><Sparkle className="shine s2"/><Sparkle className="shine s3"/>
    <i className="orb o1"/><i className="orb o2"/><i className="orb o3"/>
    <img ref={image} src="/mali.png" fetchPriority="high" alt="" hidden={animated}/>
    <canvas ref={surface} className="mascot" style={{opacity:animated?1:0}}/>
  </div>
}
function Home({enroll}:{enroll:()=>void}){
  const {t,go,modal,setModal,show,speak}=useApp()
  const [motion,setMotion]=useState(false),[progress,setProgress]=useState(0),[ready,isReady]=useState(false)
  usePrompt(speak,modal?'':motion?ready?'raise':'':'face',motion?t('ยกมือทั้งสองข้างค้างไว้สามวินาทีค่ะ','Raise both hands for three seconds','举起双手并保持三秒'):signInPrompt(t),motion?180:450)
  function disable(){setMotion(false);setProgress(0);isReady(false)}
  return <main className="hero">
    <div className="picture"><Buddy/></div>
    <div className="welcome">
      <div className="intro"><span className="dash"/>{t('สวัสดีค่ะ มะลิจะพาฝึกนะคะ','Hi, I’m Mali, your exercise guide','您好，我是康复助手 Mali')}</div>
      <h1>{t('เข้าสู่ระบบ','Sign in','请先登录')}<br/><b>{t('เพื่อเริ่มฝึก','to practice','开始训练')}</b><svg className="rays" viewBox="0 0 50 48" aria-hidden><path d="M5 21L10 5M19 27L36 12M24 40L44 39" stroke="currentColor" strokeWidth="6.5" strokeLinecap="round"/></svg></h1>
      <div className="startBox">
        <button className="primary jumbo" onClick={()=>go('pin')}><KeyRound/>{t('กดรหัส 4 ตัว','4-digit PIN','4 位 PIN')}</button>
        <div className="or"><span/>{t('หรือ','or','或')}<span/></div>
        {!motion?<button className="touchless faceLogin" onClick={()=>go('scan')}>
          <span className="cameraChip"><ScanFace/></span>
          <span>{t('สแกนใบหน้า','Face scan','人脸识别')}
          <small>{t('สำหรับผู้ที่ลงทะเบียนใบหน้าแล้ว','For registered faces','已登记面部信息')}</small></span>
        </button>:<button className="touchless enabled" onClick={disable}>
          <span className="cameraChip"><Hand/></span>
          <span>{t('ยกมือทั้งสองข้างค้างไว้ ','Raise both hands for ','举起双手保持 ')}<b>{t('3 วินาที','3 seconds','3 秒')}</b>
          <small>{!ready?t('กำลังเตรียมกล้อง…','Preparing camera…','正在打开摄像头…'):progress>0?t('ค้างไว้… ','Hold… ','请保持… ')+Math.ceil(3-progress*3):t('กล้องพร้อม • แตะเพื่อปิด','Camera on · Tap to stop','摄像头已打开 · 点击关闭')}</small></span>
          <i style={{width:progress*100+'%'}}/>
        </button>}
        <button className="registerPatient" onClick={enroll}><UserPlus/>{t('ลงทะเบียนคนไข้ใหม่','Register new patient','登记新患者')}<ChevronRight/></button>
      </div>
    </div>
    {modal==='gesture'&&<Modal title={t('ยกมือเพื่อไปหน้าสแกนใบหน้า','Raise hands for face sign-in','举手进入人脸登录')} onClose={()=>setModal(null)}>
      <p>{t('เปิดกล้องแล้วให้เห็นไหล่และมือทั้งสองข้าง ยกมือขึ้นเหนือไหล่ค้างไว้ 3 วินาทีเหมือนน้องมะลิ','Keep your shoulders and hands in view. Raise both hands above your shoulders for 3 seconds.','请确保肩膀和双手在画面内。将双手举过肩膀并保持 3 秒。')}</p>
      <p className="note">{t('ตรวจจับท่าทางบนเครื่อง ไม่บันทึกวิดีโอ จากนั้นยืนยันตัวตนด้วยใบหน้าที่ลงทะเบียนไว้ค่ะ','Gestures are processed locally. You will still need to sign in with your registered face.','仅在本机识别动作。仍需使用已登记的人脸进行登录。')}</p>
      <button className="primary" onClick={()=>{setModal(null);setMotion(true)}}><Camera/>{t('เปิดกล้อง','Enable camera','打开摄像头')}</button>
    </Modal>}
    {motion&&!modal&&<Gesture progress={setProgress} ready={()=>isReady(true)} done={()=>go('scan')} error={(key)=>{disable();show(errors(key,t))}}/>}
  </main>
}
function Footer({home,enroll}:{home:boolean,enroll:()=>void}){
  const {t,setModal,go}=useApp()
  return <footer className="footer">
    <div className="footLeft"><Clock/><button className="flat info" aria-label={t('เกี่ยวกับระบบ','About','关于')} onClick={()=>setModal('about')}><Info/></button></div>
    <div className="links">
      {!home&&<><button className="flat" onClick={enroll}><UserPlus/>{t('ลงทะเบียนคนไข้ใหม่','New patient','登记新患者')}</button><i/></>}
      <button className="flat" onClick={()=>setModal('help')}><BellRing/>{t('เรียกเจ้าหน้าที่','Call staff','呼叫帮助')}</button>
      <i/><button className="flat" onClick={()=>go('auth')}><UserRoundCog/>{t('สำหรับเจ้าหน้าที่','Staff','工作人员')}</button>
    </div>
  </footer>
}
function VoiceChoice(){
  const {lang,sound,toggleSound}=useApp()
  const [rate,change]=useState(voiceSpeed)
  if(lang!==0)return null
  function select(value:number){
    localStorage.setItem('mali-pace',String(value))
    change(value)
    if(!sound)toggleSound()
    say(true,'th-TH','สแกนใบหน้าหรือกดรหัสสี่ตัวได้เลยค่ะ',undefined,'face')
  }
  return <section className="aboutVoice">
    <strong>ลองฟังเสียงมะลิ</strong>
    <div className="seg" aria-label="เสียงแนะนำ">
    {[[.9,'พูดช้าลง'],[1,'นุ่มนวล'],[1.04,'สดใส']].map(([value,label])=>
      <button key={label} aria-pressed={rate===value} onClick={()=>select(Number(value))}>{rate===value&&<Check/>}{label}</button>)}
    </div>
  </section>
}
function HelpDialog(){
  const {t,setModal,sound,speak}=useApp()
  const [id,change]=useState(''),[state,set]=useState(''),[msg,err]=useState('')
  useEffect(()=>{
    if(!id||state!=='new')return
    const tick=setInterval(()=>api('checkCall',{id}).then(v=>{
      if(v.status==='seen'){set('seen');if(sound){chime();speak(t('เจ้าหน้าที่รับเรื่องแล้วค่ะ','Staff acknowledged your call','工作人员已确认'),undefined,'ok')}}
      err('')
    }).catch(()=>err('server')),3500)
    return()=>clearInterval(tick)
  },[id,state,sound])
  async function call(){
    try{
      set('busy');err('')
      const r=await api('call',{device:deviceName()})
      change(r.id);set('new');if(sound)chime()
      speak(t('ขอความช่วยเหลือที่เครื่องกายภาพบำบัดค่ะ','Assistance requested at the kiosk','康复机需要帮助'),undefined,'assistance wait')
    }catch(e){set('');err((e as Error).message)}
  }
  return <Modal title={t('เรียกเจ้าหน้าที่','Call staff','呼叫工作人员')} onClose={state==='busy'?undefined:()=>setModal(null)}>
    <div className="mid"><BellRing className="emblem"/>
      {state==='seen'?<h3>{t('เจ้าหน้าที่รับเรื่องแล้ว','Acknowledged by staff','工作人员已收到')}</h3>:id?<h3>{t('รอเจ้าหน้าที่ตอบรับ','Waiting for staff','正在等候工作人员')}</h3>:<p>{t('ส่งคำขอความช่วยเหลือไปที่หน้าจอเจ้าหน้าที่','Send an assistance request to the staff dashboard.','向工作人员发送帮助请求。')}</p>}
      <p className="note">{deviceName()} · {t('ใช้เมื่อมีเจ้าหน้าที่เฝ้าหน้าจอเท่านั้น กรณีฉุกเฉินให้ขอความช่วยเหลือโดยตรง','Requires someone monitoring the dashboard. Seek direct help in an emergency.','需要有人查看工作台。紧急情况请直接求助。')}</p></div>
    {msg&&<p className="error">{errors(msg,t)}</p>}
    {!id?<button className="primary" onClick={call} disabled={state==='busy'}>{t('ส่งคำขอ','Send request','发送请求')}</button>:state==='seen'?<button className="primary" onClick={()=>setModal(null)}>{t('ตกลง','OK','确认')}</button>:<button className="outline" onClick={async()=>{try{await api('cancel',{id});setModal(null)}catch{err('server')}}}>{t('ยกเลิกคำขอ','Cancel request','取消请求')}</button>}
  </Modal>
}

export default function App(){
  const [screen,setScreen]=useState<Screen>('home'),[lang,setLanguage]=useState(0),[sound,setSound]=useState(true)
  const [modal,setModal]=useState<ModalName>(null),[toast,show]=useState(''),[profile,setProfile]=useState<Profile|null>(null)
  const [move,select]=useState(0),[mode,choose]=useState<Result['mode']>('live')
  const [result,setResult]=useState<Result>(),[instance,restart]=useState(0)
  const t:Text=(a,b,c)=>[a,b,c][lang]
  const speak=useCallback<Say>((s,done,clip)=>say(sound,locales[lang],s,done,clip),[sound,lang])
  const navigation=useRef(0),deadline=useRef(0)
  function go(s:Screen){navigation.current++;stopSpeech();show('');setModal(null);setScreen(s)}
  function login(p:Profile&{token:string}){
    if(!p.token||!p.expiresIn||!['patient','face','admin','pt'].includes(p.role)){show(errors('denied',t));return}
    deadline.current=Date.now()+p.expiresIn
    setToken(p.token);setProfile({name:p.name,role:p.role,patient:p.patient,plan:p.plan,expiresIn:p.expiresIn})
    go(p.role==='admin'||p.role==='pt'?'staff':'program')
  }
  const logout=useCallback(()=>{
    void api('logout').catch(()=>{})
    setProfile(null);setToken();setResult(undefined);select(0);go('home')
  },[])
  const patient=profile?.role==='patient'||profile?.role==='face'
  const staff=profile?.role==='admin'||profile?.role==='pt'
  useEffect(()=>{
    if(!profile)return
    const expire=()=>{logout();show(errors('expired',(a,b,c)=>[a,b,c][lang]))}
    const refresh=()=>{if(Date.now()>=deadline.current)expire()}
    const timer=setTimeout(expire,Math.max(0,deadline.current-Date.now()))
    window.addEventListener('mali-session-expired',expire)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('pageshow',refresh)
    return()=>{
      clearTimeout(timer)
      window.removeEventListener('mali-session-expired',expire)
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('pageshow',refresh)
    }
  },[profile,lang,logout])
  async function run(index:number,next:Result['mode']){
    if(!patient)return
    const attempt=++navigation.current
    try{
      await api('start')
      if(attempt!==navigation.current)return
      select(index);choose(next);restart(v=>v+1);go('workout')
    }catch(e){
      if(attempt===navigation.current)show(errors((e as Error).message,t))
    }
  }
  function language(i:number){stopSpeech();setLanguage(i);localStorage.setItem('mali-lang',String(i));document.documentElement.lang=locales[i];setModal(null)}
  function toggleSound(){stopSpeech();localStorage.setItem('mali-voice',sound?'off':'on');if(!sound){chime();say(true,locales[lang],t('เปิดเสียงแล้วค่ะ','Voice on','声音已打开'),undefined,'listen')}setSound(!sound)}
  useEffect(()=>{
    const n=Number(localStorage.getItem('mali-lang'))
    if(langs[n])language(n)
    setSound(localStorage.getItem('mali-voice')!=='off')
    return stopSpeech
  },[])
  useEffect(()=>{if(!toast)return;const timeout=setTimeout(()=>show(''),4800);return()=>clearTimeout(timeout)},[toast])
  useEffect(()=>{
    if(['home','workout'].includes(screen)||modal==='help')return
    let timer:ReturnType<typeof setTimeout>
    const reset=()=>{clearTimeout(timer);timer=setTimeout(logout,screen==='staff'||screen==='register'?900000:screen==='summary'?90000:180000)}
    reset()
    window.addEventListener('pointerdown',reset);window.addEventListener('keydown',reset)
    return()=>{clearTimeout(timer);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset)}
  },[screen,modal,logout])
  const home=screen==='home', toolbar=!['staff','workout','register'].includes(screen), bottom=['home','pin','scan'].includes(screen)
  function registerPatient(){go('register')}
  const guidance=modal==='language'?['lang',t('เลือกภาษา','Select your language','选择语言')]:
  modal==='logout'?['out',t('ต้องการออกจากระบบใช่ไหมคะ','Do you want to sign out?','要退出吗？')]:
  modal==='about'?['info',t('มะลิจะช่วยสาธิตและนับให้ค่ะ','Mali demonstrates and counts exercises.','Mali 会演示并计数。')]:
  modal==='help'?['ask',t('กดปุ่มเพื่อเรียกเจ้าหน้าที่','Tap the purple button to call staff.','点击紫色按钮呼叫工作人员。')]:
  modal==='sleep'?['sleep',t('แตะเพื่อกลับหน้าแรก','Tap to wake','点击唤醒')]:
  modal==='gesture'?['unlock',t('เปิดกล้องแล้วยกมือค้างไว้สามวินาทีค่ะ','Enable camera and raise both hands for three seconds.','打开摄像头，举起双手保持三秒。')]:
  modal==='fullscreen'?['retry',t('กด F11','Press F11','按 F11')]:['','']
  usePrompt(speak,guidance[0],guidance[1],screen==='home'&&!modal?450:90)
  const close=()=>setModal(null)
  return <AppContext.Provider value={{t,lang,sound,toggleSound,speak,setModal,modal,profile,login,go,logout,show}}>
    <div className={'kiosk '+screen+' lang-'+lang}>
      <Backdrop/>
      {toolbar&&<Header home={home} training={false}/>}
      {home&&<Home enroll={registerPatient}/>}
      {screen==='scan'&&<FaceScan/>}
      {screen==='pin'&&<Pin/>}
      {screen==='auth'&&<Auth/>}
      {screen==='register'&&<Enroll self back={()=>go('home')}/>}
      {staff&&screen==='staff'&&<Staff/>}
      {patient&&screen==='program'&&<Program start={run}/>}
      {profile?.role==='patient'&&screen==='history'&&<History back={()=>go('program')}/>}
      {patient&&screen==='workout'&&<Workout key={instance} index={move} mode={mode} start={run} finish={r=>{setResult(r);go('summary')}}/>}
      {patient&&screen==='summary'&&result&&<Summary result={result} start={run}/>}
      {bottom&&<Footer home={home} enroll={registerPatient}/>}
      {modal==='language'&&<Modal title="ภาษา / Language / 语言" onClose={close}>
        {langs.map((v,i)=><button key={v} className={i===lang?'primary':'outline'} onClick={()=>language(i)}>{v}{i===lang&&<Check/>}</button>)}
      </Modal>}
      {modal==='help'&&<HelpDialog/>}
      {modal==='about'&&<Modal title={t('เกี่ยวกับ MaliMove','About MaliMove','关于 MaliMove')} onClose={close}>
        <p>{t('ผู้ช่วยฝึกกายภาพพร้อมเสียงและภาพสาธิต 3 ท่า ใช้การประเมินมุมจากกล้องเพื่อช่วยนับครั้ง','Guided practice for three exercises with voice, animation and camera-based counting.','三项康复训练，提供语音、动画和摄像头计数。')}</p>
        <p className="note">{t('ค่ามุมเป็นค่าประมาณ ใช้ฝึกตามคำแนะนำของผู้เชี่ยวชาญ ไม่ใช้เพื่อวินิจฉัยโรค','Angles are estimates. Follow a professional’s advice. This is not a diagnostic tool.','角度为估计值。请遵循专业人员建议，不用于诊断。')}</p>
        <p className="note">{t('ลงทะเบียนด้วยตนเองแล้วเข้าสู่ระบบด้วยรหัสหรือใบหน้า แจ้งเจ้าหน้าที่หากต้องการลบข้อมูลใบหน้า','Use your registered PIN or face. Ask staff to remove face data.','请使用已登记的 PIN 或人脸登录。如需删除人脸数据，请联系工作人员。')}</p>
        <VoiceChoice/>
        <button className="outline" onClick={()=>setModal('gesture')}><Hand/>{t('ยกมือเพื่อไปหน้าสแกนใบหน้า','Raise hands for face sign-in','举手进入人脸登录')}</button>
        <button className="outline" onClick={()=>setModal('sleep')}><Moon/>{t('พักหน้าจอ','Sleep','休眠')}</button>
      </Modal>}
      {modal==='fullscreen'&&<Modal title={t('โหมดเต็มจอ','Full screen','全屏')} onClose={close}><p>{t('กรุณากด F11 ในเบราว์เซอร์บนคอมพิวเตอร์','Press F11 in your desktop browser.','请在电脑浏览器按 F11。')}</p></Modal>}
      {modal==='sleep'&&<button className="sleepScreen" onClick={()=>{logout();close()}}><Moon/><Clock/>{t('แตะเพื่อเริ่มต้น','Tap to wake','点击唤醒')}</button>}
      {modal==='logout'&&<Modal title={t('ออกจากระบบหรือไม่','Sign out?','要退出登录吗？')} onClose={close}>
        <div className="line"><button className="outline" onClick={close}>{t('ยกเลิก','Cancel','取消')}</button><button className="primary" onClick={logout}><LogOut/>{t('ออกจากระบบ','Sign out','退出登录')}</button></div>
      </Modal>}
      {toast&&<button role="status" className="toast" onClick={()=>show('')}>{toast}<X/></button>}
    </div>
  </AppContext.Provider>
}

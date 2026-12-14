'use client'
import {useCallback,useEffect,useRef,useState} from 'react'
import {Accessibility,Activity, BadgeCheck, BellRing, Camera, Check, ChevronLeft, ChevronRight, CircleCheck, CirclePlay, ClipboardCheck, Copy, Expand, Hand, Heart, HeartPulse, History as HistoryIcon, House, Languages, ListChecks, Maximize, Minimize, Minus, MonitorPlay, OctagonX, Pause, Play, Plus, QrCode, RotateCcw, Settings2, ShieldCheck, SkipForward, Square, Timer, UserRound, Volume2, VolumeX, X} from 'lucide-react'
import {api,Back,chime,defaultPlan,errors,instructions,locales,Modal,moves,Pagination,Person,Result,Retry,safety,stopSpeech,useApp} from './common'
import {CameraView,library} from './camera'
import {Counter,blank,Frame} from './motion'
import {usePrompt,voiceSpeed,warmVoice} from './voice'
import {Coach} from './coach'
type Mode=Result['mode']
type Start=(index:number,mode:Mode)=>void
export function Program({start}:{start:Start}){
  const {t,profile,go,setModal,speak,modal}=useApp()
  const [mode,choose]=useState<Mode>('live')
  const plan=profile?.plan||defaultPlan
  const titles=moves(t)
  useEffect(()=>{warmVoice(['a','b','c','prepare','soft','lift','lower','hold'])},[])
  usePrompt(speak,modal?'':mode==='manual'?'manual select':mode==='live'?'select':'choose',t('แตะรูปท่าที่ต้องการฝึก','Tap the picture of the exercise you want to do.','点击要练习的动作。'))
  return <main className="center programs">
    <div className="sectionhead"><h1>{t('เลือกท่าที่ต้องการฝึก','Choose an exercise','选择训练动作')}</h1>
      <p className="cut">{profile?.name}</p>
    </div>
    <div className="seg" role="group" aria-label={t('วิธีฝึก','Training mode','训练模式')}>
      <button aria-pressed={mode==='demo'} onClick={()=>choose('demo')}><MonitorPlay/>{t('ฝึกตามภาพ','Follow along','演示')}</button>
      <button aria-pressed={mode==='live'} onClick={()=>choose('live')}><Camera/>{t('ฝึกด้วยกล้อง','Camera','摄像头')}</button>
      <button aria-pressed={mode==='manual'} onClick={()=>choose('manual')}><Hand/>{t('กดนับเอง','Manual','手动计数')}</button>
    </div>
    <div className="exerciseList">
      {titles.map((name,i)=><button className="pane exerciseCard" key={i} onClick={()=>start(i,mode)}>
        <Coach thumbnail staticPose index={i} angle={[82,108,158][i]} label={name}/>
        <div><h3>{name}</h3>
        <p className="note">{plan.goal} {t('ครั้ง','reps','次')} · {t('ค้าง','hold','保持')} {plan.hold} {t('วิ','s','秒')}</p></div>
        <span className="roundPlay"><Play fill="currentColor"/></span>
      </button>)}
    </div>
    <p className="note line"><ShieldCheck/>{safety(t)}</p>
    <div className="line">
      {profile?.role==='patient'&&<button className="outline" onClick={()=>go('history')}><HistoryIcon/>{t('ประวัติการฝึก','History','训练记录')}</button>}
      <button className="flat" onClick={()=>setModal('help')}><BellRing/>{t('เรียกเจ้าหน้าที่','Call staff','呼叫工作人员')}</button>
    </div>
  </main>
}
function Share({r,close}:{r:Result,close:()=>void}){
  const {t,lang,speak}=useApp()
  usePrompt(speak,'share',t('สแกนเพื่อแชร์ผลทางไลน์','Scan this code to share via LINE.','扫码通过 LINE 分享。'))
  const desc=describe(r)
  const report='MaliMove · '+new Date(r.created).toLocaleDateString(locales[lang])+'\n'+moves(t)[r.move]+'\n'+r.reps+'/'+r.goal+' '+t('ครั้ง','reps','次')+' · '+desc+(r.mode==='live'?' · '+t('มุมสูงสุดเฉลี่ย ','Mean peak ','平均峰值 ')+r.angle+'°':'')
  const url='https://line.me/R/share?text='+encodeURIComponent(report)
  const [code,qr]=useState(''),[copied,set]=useState('')
  const text=useRef<HTMLTextAreaElement>(null)
  function describe(d:Result){
    return d.mode==='manual'?t('นับเอง','Manual','手动'):d.mode==='demo'?t('จำลอง','Demo','演示'):t('กล้อง','Camera','摄像头')
  }
  useEffect(()=>{library('/qr.js').then(m=>{const q=m.default(0,'M');q.addData(url);q.make();qr(q.createDataURL(5,20))}).catch(()=>qr(''))},[url])
  async function copy(){
    try{await navigator.clipboard.writeText(report);set(t('คัดลอกแล้ว','Copied','已复制'))}catch{text.current?.select();set(t('กด Ctrl+C','Press Ctrl+C','按 Ctrl+C'))}
  }
  return <Modal title={t('แชร์ผลการฝึก','Share results','分享训练结果')} onClose={close}>
    <textarea readOnly ref={text} value={report} rows={3}/>
    {code&&<img className="qr" src={code} alt="LINE QR"/>}
    <p className="note">{t('สแกนด้วยมือถือเพื่อเลือกผู้รับใน LINE หรือคัดลอกข้อความไปวางเอง ระบบยังไม่ได้ส่งข้อความ','Scan on a phone to choose a LINE recipient, or copy the text. No message has been sent.','用手机扫码选择 LINE 接收人，或复制文字。消息尚未发送。')}</p>
    <div className="line grow"><button className="outline" onClick={copy}><Copy/>{copied||t('คัดลอก','Copy','复制')}</button>
    <a className="btn primary" target="_blank" rel="noreferrer" href={url}>{t('เปิด LINE','Open LINE','打开 LINE')}</a></div>
  </Modal>
}
export function History({patient,back}:{patient?:Person,back:()=>void}){
  const {t,lang,profile,modal,speak}=useApp()
  const [items,display]=useState<Result[]>(),[page,set]=useState(0),[msg,err]=useState(''),[r,share]=useState<Result>()
  usePrompt(speak,r||modal?'':'history',t('ประวัติการฝึก','Training history.','训练历史。'))
  function refresh(){err('');api('history',{patient:patient?.id}).then(data=>display(data.items)).catch(e=>err(e.message))}
  useEffect(refresh,[patient?.id])
  return <main className="content wrap">
    <div className="topline"><Back onClick={back}/><h2>{t('ประวัติการฝึก','History','训练记录')}</h2></div>
    <div className="pane">
      <h3 className="cut">{patient?.name||profile?.name}</h3>
      {msg?<Retry retry={refresh} msg={msg}/>:!items?<p>…</p>:items.length===0?<div className="mid empty"><HistoryIcon className="emblem"/>{t('ยังไม่มีประวัติการฝึก','No sessions yet','暂无训练记录')}</div>:
        items.slice(page*3,page*3+3).map(v=><div className="topline rowItem" key={v.id}><div>
          <span className="note">{new Date(v.created).toLocaleString(locales[lang],{dateStyle:'medium',timeStyle:'short'})}</span>
          <strong>{moves(t)[v.move]}</strong><p>{v.reps}/{v.goal} {t('ครั้ง','reps','次')} · {v.mode==='live'?t('มุมสูงสุดเฉลี่ย ','Mean peak ','平均峰值 ')+v.angle+'°':t('นับเอง','Manual','手动计数')}</p>
        </div><button className="icon" aria-label={t('แชร์','Share','分享')} onClick={()=>share(v)}><QrCode/></button></div>)}
      {items&&<Pagination page={page} set={set} pages={Math.ceil(items.length/3)}/>}
    </div>
    {r&&<Share r={r} close={()=>share(undefined)}/>}
  </main>
}
function seconds(n:number){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
export function Summary({result:r,start}:{result:Result,start:Start}){
  const {t,go,logout,modal,speak}=useApp()
  const [share,open]=useState(false),[saved,set]=useState('busy')
  usePrompt(speak,modal||share?'':r.reps!==r.goal?'summary':r.mode==='demo'?'finished':'done',r.reps!==r.goal?t('สรุปผลการฝึก','Here are your results.','训练结果。'):t('ฝึกครบแล้วค่ะ','Well done. Take a short break.','训练完成。休息一下。'))
  const keep=r.reps>0&&r.mode!=='demo'
  function save(){if(keep){set('busy');api('save',r).then(()=>set('saved')).catch(e=>set(e.message))}}
  useEffect(save,[r.id])
  const waiting=keep&&saved==='busy'
  return <main className="center">
    <div className="pane results mid">
      <BadgeCheck className="emblem"/>
      <div><h2>{r.mode==='demo'?t('สรุปการสาธิต','Demo results','演示结果'):r.reps===r.goal?t('ฝึกครบแล้ว เก่งมากค่ะ','Well done!','训练完成！'):t('สรุปผลการฝึก','Session results','训练结果')}</h2>
      <p>{moves(t)[r.move]}</p></div>
      <div className="metrics">
        <div><span>{t('จำนวนครั้ง','Reps','次数')}</span><strong>{r.reps}/{r.goal}</strong></div>
        <div><span>{t('เวลา','Time','时间')}</span><strong>{seconds(r.duration)}</strong></div>
        <div><span>{t('มุมสูงสุดเฉลี่ย','Mean peak','平均峰值')}</span><strong>{r.mode==='live'&&r.reps?r.angle+'°':'—'}</strong></div>
      </div>
      {keep?saved==='saved'?<p className="success line note"><Check/>{t('บันทึกประวัติแล้ว','Session saved','已保存')}</p>:waiting?<p className="note">…</p>:<Retry msg={saved} retry={save}/>:<p className="note">{t('รอบนี้จะไม่บันทึกลงประวัติ','This session is not saved.','本次训练不保存。')}</p>}
      <div className="line grow"><button className="outline" disabled={waiting} onClick={()=>start(r.move,r.mode)}><RotateCcw/>{t('ฝึกซ้ำ','Repeat','重复')}</button>
      <button className="primary" disabled={waiting} onClick={()=>r.move<2?start(r.move+1,r.mode):go('program')}>{r.move<2?t('ท่าถัดไป','Next exercise','下一项'):t('เลือกท่าฝึก','Exercises','选择动作')}</button></div>
      <div className="line"><button className="flat" onClick={()=>go('program')}>{t('กลับเมนู','Menu','菜单')}</button>
        {r.mode!=='demo'&&r.reps>0&&<button className="flat" onClick={()=>open(true)}><QrCode/>{t('แชร์ LINE','Share LINE','分享 LINE')}</button>}
        <button className="flat" onClick={logout}><House/>{t('จบการฝึก','Finish','结束')}</button></div>
    </div>
    {share&&<Share r={r} close={()=>open(false)}/>}
  </main>
}

type Phase='intro'|'count'|'run'|'pause'|'stop'
type Panel='settings'|'check'|'reset'|'leave'|'demo'|'end'|'switch'|null
export function Workout({index,mode,start,finish}:{index:number,mode:Mode,start:Start,finish:(r:Result)=>void}){
  const {t,lang,profile,go,modal,setModal,sound,toggleSound,speak,logout}=useApp()
  const demo=mode==='demo', live=mode==='live'
  const [phase,setPhase]=useState<Phase>('intro'),[panel,open]=useState<Panel>(null),[loaded,ready]=useState(!live),[failed,fail]=useState(false)
  const plan=profile?.plan||defaultPlan
  const [clock,tick]=useState(0),[countdown,count]=useState(0),[frame,setFrame]=useState<Frame>(blank)
  const [reps,update]=useState(0),[skeleton,bones]=useState(true),[hud,stats]=useState(false),[minimal,hide]=useState(false),[hideChecklist,reduce]=useState(false)
  const [next,setNext]=useState(index)
  const [targetMode,changeMode]=useState(mode)
  const ref=useRef(new Counter()),tracker=ref.current,raised=useRef(0),elapsed=useRef(0)
  const [guide,mark]=useState(0),[view,changeView]=useState(0)
  const title=moves(t)[index],text=instructions(t)[index]
  const cycle=5800+plan.hold*1000
  const running=phase==='run'&&!panel&&!modal
  const [repeat,again]=useState(0)
  const [modelReady,showModel]=useState(false)
  const [sample,showSample]=useState(0)
  const progress=phase==='intro'?sample:clock%cycle
  const peak=index===2?161:index===1?121:107
  const motion=progress<900?0:progress<2800?(progress-900)/1900:progress<cycle-3000?1:progress<cycle-1100?(cycle-1100-progress)/1900:0
  const demoAngle=Math.round(Math.max(peak,plan.target)*(.5-.5*Math.cos(Math.PI*motion)))
  const shownAngle=live?frame.angle:demoAngle
  const held=live?tracker.held:progress>=2800&&progress<=cycle-3000?(progress-2800)/1000:0
  const complete=useRef(false)
  const wrap=useCallback((amount:number)=>{
    if(complete.current)return
    complete.current=true;stopSpeech()
    const angles=ref.current.peaks
    finish({id:crypto.randomUUID(),created:Date.now(),move:index,reps:amount,...plan,mode,duration:Math.min(14400,Math.round(elapsed.current/1000)),angle:angles.length?Math.round(angles.reduce((a,b)=>a+b,0)/angles.length):0})
  },[finish,plan,mode,index])
  useEffect(()=>{
    if(!live)warmVoice(['n1','n2','n3'])
  },[live])
  function award(n:number){
    if(n>plan.goal||complete.current)return
    update(n)
    if(sound)chime()
    if(n===plan.goal)wrap(n)
    else if(!live)speak(String(n))
  }
  const credit=useRef(award);credit.current=award
  function reset(){
    ref.current=new Counter();elapsed.current=0;raised.current=0;tick(0);update(0);mark(0);setPhase('intro');open(null)
  }
  function intercept(which:Panel){
    stopSpeech();tracker.resetHold()
    if(phase==='run')setPhase('pause')
    open(which)
  }
  function terminate(){
    stopSpeech();open(null);setModal(null);setPhase('stop');tracker.resetHold()
  }
  function switchTo(idx:number,m:Mode){
    if(!reps||demo)return start(idx,m)
    setNext(idx);changeMode(m);intercept('switch')
  }
  function onFrame(f:Frame,now:number){
    setFrame(f)
    if(phase==='intro'&&!panel&&!modal&&f.raised){
      raised.current=raised.current||now
      if(now-raised.current>=1000){stopSpeech();setPhase('count')}
    }else raised.current=0
    if(running&&tracker.next(f,now,plan.target,plan.hold))award(tracker.reps)
  }
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!panel&&!modal)terminate()}
    const hidden=()=>{if(document.hidden&&['run','count','intro'].includes(phase)){stopSpeech();ref.current.resetHold();setPhase('pause')}}
    document.addEventListener('visibilitychange',hidden);window.addEventListener('keydown',onKey)
    return()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('keydown',onKey)}
  })
  useEffect(()=>{
    if(phase!=='intro'||modal||panel||!loaded||(!live&&!modelReady))return
    let active=true
    const begin=()=>{if(active)setPhase('count')}
    const start=performance.now()
    showSample(0)
    const animation=setInterval(()=>{
      const sec=(performance.now()-start)*(lang===0&&sound?voiceSpeed():1)
      const [up,hold,down,end]=index===2?[1860,4090,5430,7150]:index===1?[180,2920,4140,5940]:[100,2240,3440,4960]
      const startHold=2800, startDown=cycle-3000
      const pos=sec<up?0:sec<hold?900+1900*(sec-up)/(hold-up):sec<down?startHold+(startDown-startHold)*(sec-hold)/(down-hold):sec<end?startDown+1900*(sec-down)/(end-down):cycle-1
      showSample(pos)
    },35)
    const auto=setTimeout(begin,sound?17000:Math.max(7300,Math.min(cycle,8000)))
    const clip=['a','b','c'][index]+(mode==='manual'?' manual':live?' camera':' soft')
    const startSpeech=setTimeout(()=>{if(sound)speak(text,()=>{if(active)window.setTimeout(begin,Math.max(380,Math.min(cycle,7000)-(performance.now()-start)))},clip)},200)
    return()=>{active=false;clearInterval(animation);clearTimeout(auto);clearTimeout(startSpeech);stopSpeech()}
  },[phase,loaded,panel,modal,sound,speak,text,cycle,index,mode,live,repeat,lang,modelReady])
  useEffect(()=>{
    if(phase!=='count'||!loaded||modal||panel)return
    const thaiVoice=sound&&lang===0
    const beats=thaiVoice?[1210,2070,2950,4440]:[0,1000,2000,3000]
    count(thaiVoice?0:3)
    const handles=beats.map((ms,i)=>setTimeout(()=>{if(i===3)setPhase('run');else count(3-i)},ms))
    return()=>handles.forEach(handle=>clearTimeout(handle))
  },[phase,loaded,panel,modal,sound,lang])
  useEffect(()=>{
    if(!running)return
    let last=performance.now(),done=Math.floor(elapsed.current/cycle)
    const handle=setInterval(()=>{
      const now=performance.now()
      elapsed.current+=Math.min(now-last,250);last=now;tick(elapsed.current)
      if(demo&&Math.floor(elapsed.current/cycle)>done)credit.current(++done)
    },55)
    return()=>clearInterval(handle)
  },[running,demo,cycle])
  useEffect(()=>{
    if(!panel&&!modal)return
    const timer=setInterval(()=>mark(v=>(v+1)%70),80)
    return()=>clearInterval(timer)
  },[panel,modal])
  function pause(){
    tracker.resetHold();stopSpeech();if(phase==='pause'){count(0);setPhase('count')}else setPhase('pause')
  }
  const hint=!live?(motion===1?t('ค้างท่า','Hold','保持'):progress<cycle-3000?t('ค่อย ๆ ยกขึ้น','Raise slowly','慢慢举起'):t('ลดแขนลงช้า ๆ','Lower gently','缓慢放下')):
    !frame.valid?t('ให้กล้องเห็นไหล่ แขน และสะโพกของคุณคนเดียว','Keep shoulders, arms and hips in frame, one person only.','请单人入镜，露出肩膀、手臂和髋部'):
    !frame.straight?t('รักษาลำตัวให้ตรง','Keep your torso upright','请保持身体直立'):
    tracker.phase==='return'||tracker.phase==='down'?t('ลดแขนลงก่อนเริ่มครั้งถัดไป','Lower arms to begin the next rep','先放下手臂，再开始下一次'):
    !frame.aligned?text:tracker.phase==='hold'?t('ค้างไว้สักครู่','Hold steady','保持姿势'):t('ยกแขนช้า ๆ เท่าที่สบาย','Lift slowly within your comfort range','在舒适范围内缓慢举起')
  const line=modal?'':panel==='demo'?['a','b','c'][index]:panel==='settings'?'guide':panel==='check'?'camera':
    panel==='end'?'end':panel==='leave'?'exitround':panel?'reset':phase==='stop'?'stop':failed?'nocam':!loaded?'camera':
    phase==='pause'?'rest':phase==='count'?'prepare':phase==='intro'?'':
    live?(!frame.valid?'camera':!frame.straight?'posture':tracker.phase==='return'?'n'+reps+' lower':tracker.phase==='down'?'lower':tracker.phase==='hold'?'hold':'lift'):
    motion===1?'hold':progress<cycle-3000?'lift':'lower'
  const lines:Record<string,string>={
    guide:t('ตั้งค่าการฝึก','Adjust settings, then close to continue.','设置后关闭以继续。'),
    camera:t('ให้กล้องเห็นแขน ไหล่และเอว','Keep shoulders, arms and waist visible.','请露出肩膀、手臂和腰部。'),
    end:t('จบการฝึกหรือไม่','End the session?','结束训练吗？'),
    reset:t('เริ่มใหม่หรือไม่','Start over?','重新开始吗？'),exitround:t('ออกจากการฝึกหรือไม่','Leave the session?','离开训练吗？'),
    stop:t('หยุดแล้ว','Training stopped.','已停止。'),nocam:t('ใช้กล้องไม่ได้','Camera unavailable. Try manual counting.','无法使用摄像头，请手动计数。'),
    rest:t('พักก่อนนะคะ','Pause. Resume when ready.','休息一下。'),prepare:t('สาม สอง หนึ่ง เริ่มค่ะ','Three, two, one. Begin.','三、二、一、开始。'),
    lift:t('ยกแขนขึ้น','Raise.','举起。'),hold:t('ค้างไว้','Hold.','保持。'),lower:t('ลดแขนลง','Lower gently.','慢慢放下。'),
    posture:t('หลังตรง','Stay upright.','请保持身体直立。')
  }
  usePrompt(speak,line,lines[line]||(line.startsWith('n')?reps+' '+lines.lower:text),line==='prepare'?0:line==='camera'?550:line==='lift'&&reps>0?(reps>=11?1240:760):live?160:55)
  const checks=[t('ลำตัวตั้งตรง','Torso upright','身体直立'),t('ไหล่อยู่ระดับใกล้กัน','Shoulders level','双肩平齐'),t('อยู่ในภาพคนเดียว','One person in view','单人入镜')]
  const status=[frame.straight,frame.level,frame.single]
  const checklist=<div className="checklist">{checks.map((v,i)=><div className={live&&status[i]?'passed':''} key={i}>{live&&status[i]?<CircleCheck/>:<Minus/>}{v}</div>)}</div>
  const modeName=(m:Mode)=>m==='demo'?t('ฝึกตามภาพ','Follow along','演示'):m==='live'?t('กล้อง','Camera','摄像头'):t('นับเอง','Manual','手动')
  const close=()=>open(null)
  const busy=phase==='intro'||phase==='count'
  const stopButton=<button className="danger" onClick={terminate}><OctagonX/>{t('หยุดฉุกเฉิน','Stop now','紧急停止')}</button>
  const change=()=>start(next,targetMode)
  const replay=()=>{tracker.resetHold();setPhase('intro');count(0);again(n=>n+1)}
  return <main className="studio">
    <div className="studioHead topline">
      <button className="flat" onClick={()=>reps&&!demo?intercept('leave'):go('program')}><ChevronLeft/>{t('เลือกท่า','Exercises','训练动作')}</button>
      <span className="modeName">{modeName(mode)} · {seconds(Math.floor(clock/1000))}</span>
      <div className="line">
        <button className="icon" aria-label={t('เสียง','Voice','音频')} onClick={toggleSound}>{sound?<Volume2/>:<VolumeX/>}</button>
        <button className="icon" aria-label={t('ตั้งค่า','Settings','设置')} onClick={()=>intercept('settings')}><Settings2/></button>
        {stopButton}
      </div>
    </div>
    <div className="moveName line">
      <button className="icon" disabled={index===0} aria-label={t('ก่อนหน้า','Previous','上一项')} onClick={()=>switchTo(index-1,mode)}><ChevronLeft/></button>
      <div><div className="note">{index+1} / 3 · {index===2?t('สองแขน','Both arms','双臂'):t('แขนขวา','Right arm','右臂')}</div><h2>{title}</h2></div>
      <button className="icon" disabled={index===2} aria-label={t('ถัดไป','Next','下一项')} onClick={()=>switchTo(index+1,mode)}><ChevronRight/></button>
    </div>
    <div className="studioBody">
      <section className="stage">
        {live&&phase!=='stop'?<CameraView index={index} skeleton={skeleton} hud={hud} hideVideo={minimal} onFrame={onFrame}
          onReady={()=>{ready(true);fail(false)}} onError={()=>{fail(true);ready(false);if(phase==='run')setPhase('pause')}}/>:
          <><Coach onReady={()=>showModel(true)} label={title} view={view} index={index} angle={demoAngle}/>
          {!modelReady&&<span className="loadingModel">{t('กำลังเตรียมภาพสาธิต…','Preparing demonstration…','正在准备演示…')}</span>}
          <button className="changeView" onClick={()=>changeView((view+1)%3)}><RotateCcw/>{t('เปลี่ยนมุม','View','换角度')}</button>
          <div className="stageLabel">{demo?t('ฝึกตามภาพ','Follow along','跟练'):t('ภาพสาธิต','Demonstration','动作演示')}</div></>}
        {phase==='intro'&&loaded&&<div className="introAction"><button className="primary" onClick={()=>{stopSpeech();count(0);setPhase('count')}}><Play/>{t('เริ่มเลย','Start now','立即开始')}</button></div>}
        {phase==='count'&&loaded&&<div className="stageOverlay countCard" aria-live="polite">{countdown?<b>{countdown}</b>:<HeartPulse size={58}/>}{t('เตรียมตัวให้พร้อม','Get ready','准备')}</div>}
        {phase==='pause'&&!panel&&!failed&&<button className="stageOverlay paused" onClick={pause}><Play/>{t('ฝึกต่อ','Resume','继续')}</button>}
        {live&&loaded&&running&&<button className="miniCoach" aria-label={t('ขยายท่าสาธิต','Enlarge demo','放大演示')} onClick={()=>intercept('demo')}><Coach thumbnail index={index} angle={demoAngle} label={title}/><Expand/></button>}
        {hud&&live&&<span className="stageLabel">{frame.angle}° · {plan.target}°</span>}
      </section>
      <section className="sessionInfo pane">
        <div className="score">
          <div><span>{demo?t('รอบสาธิต','Demo reps','模拟次数'):t('จำนวนครั้ง','Repetitions','次数')}</span><strong>{reps}<small> / {plan.goal}</small></strong></div>
          <div><span>{live?t('มุมแขน','Arm angle','手臂角度'):t('มุมตัวอย่าง','Demo angle','示例角度')}</span><strong>{live&&!frame.valid?'—':shownAngle+'°'}</strong></div>
          <div><span>{t('ค้างท่า','Hold','保持')}</span><strong>{held.toFixed(1)}<small> / {plan.hold}s</small></strong></div>
        </div>
        <div className="bar"><i style={{width:100*reps/plan.goal+'%'}}/></div>
        <div className={'hint'+(busy||live?'':' current')}><p>{busy?text:hint}</p>
          <button className="icon" aria-label={t('ฟังซ้ำ','Replay','重新播放')} onClick={replay}><Volume2/></button>
        </div>
        {live&&!hideChecklist&&checklist}
        {live&&<div className="line note">{t('เริ่มนับที่ ','Count at ','计数角度 ')}{plan.target}°<button className="flat" onClick={()=>intercept('check')}><ListChecks/>{t('ตรวจท่า','Posture','检查姿势')}</button></div>}
        {failed?<button className="primary" onClick={()=>switchTo(index,'manual')}>{t('เปลี่ยนเป็นนับเอง','Use manual mode','切换为手动')}</button>:
          mode==='manual'?<button className="primary" disabled={!running} onClick={()=>award(reps+1)}><Plus/>{t('นับ 1 ครั้ง','Count one rep','计数一次')}</button>:demo?<div className="line grow"><button className="soft" onClick={()=>start(index,'manual')}><Hand/>{modeName('manual')}</button><button className="primary" onClick={()=>start(index,'live')}><Camera/>{modeName('live')}</button></div>:null}
      </section>
    </div>
    <div className="controls line grow">
      <button className="outline" onClick={()=>intercept('reset')}><RotateCcw/>{t('เริ่มใหม่','Reset','重置')}</button>
      <button className="primary" disabled={busy||failed} onClick={pause}>{phase==='pause'?<Play/>:<Pause/>}{phase==='pause'?t('ฝึกต่อ','Resume','继续'):t('พัก','Pause','暂停')}</button>
      <button className="outline" onClick={()=>intercept('end')}><Square/>{t('จบการฝึก','Finish','结束')}</button>
    </div>
    {phase==='stop'&&<Modal title={t('หยุดการฝึกแล้ว','Training stopped','训练已停止')}>
      <p>{t('ปิดกล้องและหยุดนับแล้ว หากต้องการความช่วยเหลือให้ติดต่อเจ้าหน้าที่โดยตรง','Camera and counting stopped. Contact staff directly if you need help.','摄像头与计数已关闭。如需帮助请直接联系工作人员。')}</p>
      <button className="primary" onClick={()=>wrap(reps)}>{t('ดูสรุปผล','View results','查看结果')}</button>
      <button className="outline" onClick={logout}><House/>{t('กลับหน้าแรก','Go home','回到首页')}</button>
    </Modal>}
    {panel==='settings'&&<Modal title={t('ตั้งค่าการฝึก','Session settings','训练设置')} onClose={close}>
      <div className="seg">{(['demo','live','manual'] as Mode[]).map(m=><button key={m} aria-pressed={mode===m} onClick={()=>m===mode?close():switchTo(index,m)}>{modeName(m)}</button>)}</div>
      {live&&<div className="formGrid">{[t('แสดงโครงร่าง','Skeleton','骨架'),t('ข้อมูลกล้อง','Camera info','相机信息'),t('ซ่อนภาพจริง','Hide video','隐藏实景'),t('ซ่อนรายการตรวจ','Hide checks','隐藏检查')].map((l,i)=><label key={l} className="checkLine"><input type="checkbox" checked={[skeleton,hud,minimal,hideChecklist][i]} onChange={()=>[bones,stats,hide,reduce][i](v=>!v)}/>{l}</label>)}</div>}
      <p>{plan.goal} × {plan.target}° · {plan.hold}s</p>
      <div className="line grow"><button className="soft" onClick={()=>{close();setModal('language')}}><Languages/>{t('ภาษา','Language','语言')}</button>
      <button className="soft" onClick={()=>{close();setModal('help')}}><BellRing/>{t('ขอความช่วยเหลือ','Get help','求助')}</button></div>
      {stopButton}
    </Modal>}
    {panel==='check'&&<Modal title={t('ตรวจท่าฝึก','Posture checks','检查姿势')} onClose={close}>{checklist}<p className="note">{t('แสดงสัญญาณโดยประมาณจากกล้อง','Approximate visual checks','根据摄像头画面估计')}</p></Modal>}
    {panel==='demo'&&<Modal title={title} onClose={close}><Coach index={index} angle={peak*(.5-.5*Math.cos(Math.PI*guide/35))} label={title}/><p>{text}</p></Modal>}
    {panel&&['reset','leave','end','switch'].includes(panel)&&<Modal title={panel==='end'?t('จบรอบและดูผล','Finish session','结束训练'):t('เริ่มรอบใหม่หรือไม่','Leave this round?','离开本次训练？')} onClose={close}>
      <p>{reps} / {plan.goal} {t('ครั้ง','reps','次')}{panel!=='end'&&reps>0?' · '+t('ผลรอบนี้จะไม่ถูกบันทึก','Current progress will be discarded','当前进度不会保存'):''}</p>
      <div className="line grow"><button className="outline" onClick={close}>{t('ยกเลิก','Cancel','取消')}</button>
      <button className="primary" onClick={()=>panel==='end'?wrap(reps):panel==='reset'?reset():panel==='switch'?change():go('program')}>{t('ยืนยัน','Confirm','确认')}</button></div>
    </Modal>}
  </main>
}

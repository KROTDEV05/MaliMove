'use client'
import {useState,useEffect,useRef} from 'react'
import {BellRing,Delete,Eye,EyeOff,History as ClockHistory, KeyRound,LogOut, PenLine, ScanFace,Search, ShieldCheck, UserPlus,UsersRound,UserRoundCog} from 'lucide-react'
import {api, Back, chime,errors,locales,Pagination,Person,Retry,useApp} from './common'
import {usePrompt} from './voice'
import {Enroll} from './registration'
import {History} from './training'

export function Pin(){
  const {t,go,login,speak,modal}=useApp()
  const [value,change]=useState(''),[busy,wait]=useState(false),[msg,err]=useState('')
  usePrompt(speak,msg==='badpin'?'wrong':msg?'retry':'pin',msg?errors(msg,t):t('กรอกรหัสสี่ตัว','Enter your four digit PIN','请输入四位 PIN'))
  useEffect(()=>{
    let active=true
    if(value.length===4){
      wait(true)
      api('pin',{pin:value}).then(p=>{if(active)login(p)}).catch(e=>{if(active){wait(false);change('');err(e.message)}})
    }
    return()=>{active=false}
  },[value])
  function key(k:string){
    if(busy||modal)return
    err('')
    if(k==='Backspace')change(v=>v.slice(0,-1))
    else if(k==='Clear')change('')
    else if(/^\d$/.test(k))change(v=>v.length<4?v+k:v)
  }
  useEffect(()=>{
    const handle=(e:KeyboardEvent)=>key(e.key)
    window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle)
  })
  return <main className="center">
    <div className="pane pinBox">
      <div className="topline"><Back onClick={()=>go('home')}/><KeyRound/></div>
      <div className="mid"><h2>{t('กดรหัส 4 ตัว','Enter 4-digit PIN','输入 4 位 PIN')}</h2>
      <div className="line pinDots" aria-label={'PIN '+value.length+'/4'}>{[0,1,2,3].map(n=><span key={n} className={n<value.length?'filled':''}/>)}</div>
      <p className={msg?'error':'note'} role="status">{msg?errors(msg,t):busy?t('กำลังตรวจสอบ…','Checking…','正在验证…'):t('กดครบแล้วรอสักครู่ค่ะ','Checks automatically after four digits','输入后自动验证')}</p></div>
      <div className="pad">{'123456789'.split('').concat(['Clear','0','Backspace']).map(k=><button className={k.length>1?'clear':''} key={k} aria-label={k==='Backspace'?t('ลบตัวเลข','Delete','删除'):undefined} disabled={busy} onClick={()=>key(k)}>{k==='Backspace'?<Delete/>:k==='Clear'?t('ล้าง','Clear','清除'):k}</button>)}</div>
    </div>
  </main>
}
function Secret({pin=false,optional=false}:{pin?:boolean,optional?:boolean}){
  const {t}=useApp()
  const [visible,change]=useState(false)
  return <div className="field secret"><label htmlFor="pass">{pin?optional?t('PIN ใหม่ (เว้นว่างถ้าใช้เดิม)','New PIN (optional)','新 PIN（可选）'):t('กำหนด PIN 4 หลัก','Set 4-digit PIN','设置 4 位 PIN'):t('รหัสผ่าน','Password','密码')}</label>
    <div><input id="pass" type={visible?'text':'password'} name={pin?'pin':'password'} inputMode={pin?'numeric':undefined} maxLength={pin?4:150} minLength={pin?4:8} pattern={pin?'[0-9]{4}':undefined} autoComplete="off" placeholder={pin?'••••':t('อย่างน้อย 8 ตัวอักษร','8+ characters','至少 8 个字符')} required={!optional}/>
      <button type="button" className="flat" aria-label={visible?t('ซ่อนรหัส','Hide','隐藏'):t('แสดงรหัส','Show','显示')} onClick={()=>change(!visible)}>{visible?<EyeOff/>:<Eye/>}</button>
    </div>
  </div>
}
export function Auth({adding=false,back}:{adding?:boolean,back?:()=>void}){
  const {t,go,login,show,speak}=useApp()
  const [first,setFirst]=useState<boolean|null>(adding?false:null),[msg,err]=useState(''),[busy,wait]=useState(false),[role,setRole]=useState(adding?'pt':'admin')
  const [step,setStep]=useState(0),[setup,requireCode]=useState(false)
  const mounted=useRef(false)
  function load(){
    err('')
    api('status').then(r=>{if(mounted.current){setFirst(!r.ready);requireCode(r.setup)}}).catch(()=>{if(mounted.current)err('server')})
  }
  useEffect(()=>{mounted.current=true;if(!adding)load();return()=>{mounted.current=false}},[adding])
  const create=first||adding
  usePrompt(speak,msg==='setup'?'badsetup':msg?'retry':first===null?'':step?setup?'setup':'staffinfo':create?'admin':'staff',msg?errors(msg,t):step&&setup?t('ใส่รหัสตั้งค่าครั้งแรกค่ะ','Enter the owner setup code.','输入首次设置码。'):step?t('กรอกข้อมูลเพิ่มเติม','Optional account details','选填资料'):create?t('สร้างบัญชีเจ้าหน้าที่','Create staff account','创建员工账户'):t('กรอกชื่อและรหัสผ่าน','Enter your username and password','请输入用户名和密码'))
  const leave=()=>back?back():go('home')
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy||first===null)return;err('')
    if(create&&!step){setStep(1);return}
    wait(true)
    const data={...Object.fromEntries(new FormData(e.currentTarget)),role}
    try{
      const result=await api(create?'addStaff':'staffLogin',data)
      if(!mounted.current)return
      if(adding){show(t('เพิ่มเจ้าหน้าที่แล้ว','Staff added','已添加工作人员'));leave()}
      else login(result)
    }catch(e){
      if(!mounted.current)return
      const code=(e as Error).message
      err(code);wait(false)
      if(code!=='setup'&&code!=='limit')setStep(0)
    }
  }
  return <main className="center"><form className="pane authBox" onSubmit={submit}>
    <div className="topline"><Back onClick={()=>{err('');if(step)setStep(0);else leave()}}/><ShieldCheck/></div>
    <div><h2>{adding?t('เพิ่มเจ้าหน้าที่','Add staff','添加工作人员'):first?t('สร้างผู้ดูแลคนแรก','Create first admin','创建首位管理员'):t('เข้าสู่ระบบเจ้าหน้าที่','Staff sign-in','工作人员登录')}</h2>
      <p className="note">{setup?t('สำหรับเจ้าของระบบที่มีรหัสตั้งค่าครั้งแรกเท่านั้น','Only the owner can set up staff access.','仅限持有设置码的网站所有者。'):first?t('เจ้าของระบบตั้งค่าบัญชีครั้งแรก แล้วเพิ่มนักกายภาพได้ภายหลัง','Owner setup. You can add therapists later.','首次设置。之后可添加治疗师。'):adding?t('กำหนดบทบาทและข้อมูลบัญชี','Set the role and account details','设置角色及账户资料'):t('สำหรับผู้ดูแลระบบและนักกายภาพบำบัด','Administrators and therapists','管理员和治疗师')}</p>
    </div>
    {first===null?msg?<Retry msg={msg} retry={load}/>:<p>…</p>:<>
      <div className="stack" hidden={step!==0}>
        {adding&&<div className="line grow">{['pt','admin'].map((key,i)=><button className={key===role?'soft':'outline'} type="button" key={key} onClick={()=>setRole(key)}>{i?t('ผู้ดูแล / ผอ.รพ.','Admin / Director','管理员 / 院长'):t('นักกายภาพ','Therapist','治疗师')}</button>)}</div>}
        {create&&<label className="field">{t('ชื่อผู้ปฏิบัติงาน','Full name','姓名')}<input name="name" maxLength={80} required/></label>}
        <label className="field">{t('ชื่อผู้ใช้','Username','用户名')}<input name="username" autoComplete="off" minLength={3} maxLength={50} placeholder={t('อย่างน้อย 3 ตัวอักษร','3+ characters','至少 3 个字符')} required/></label>
        <Secret/>
      </div>
      {setup&&step===1&&<label className="field">{t('รหัสตั้งค่าครั้งแรก','Owner setup code','首次设置码')}
        <input name="setup" type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={100} placeholder={t('วางรหัสจากเจ้าของระบบ','Paste the owner code','粘贴所有者设置码')}/>
      </label>}
      {create&&!setup&&<div className="stack" hidden={step!==1}>
        <label className="field">{t('เบอร์โทรศัพท์ (ไม่บังคับ)','Phone (optional)','电话（可选）')}<input name="phone" type="tel" maxLength={50}/></label>
        <label className="field">{t('แผนก (ไม่บังคับ)','Department (optional)','部门（可选）')}<input name="department" maxLength={100}/></label>
        <label className="field">{t('ใบประกอบวิชาชีพ (ไม่บังคับ)','Licence (optional)','执业证号（可选）')}<input name="license" maxLength={100}/></label>
      </div>}
      {msg&&<p className="error" role="alert">{errors(msg,t)}</p>}
      <button className="primary" type="submit" disabled={busy}>{busy?'…':create?step?t('สร้างบัญชี','Create account','创建账户'):t('ถัดไป','Continue','下一步'):t('เข้าสู่ระบบ','Sign in','登录')}</button>
    </>}
  </form></main>
}
type Call={id:string,device:string,created:number}
export function Staff(){
  const {t,lang,profile,setModal,sound,show,speak}=useApp()
  const [page,set]=useState('list')
  const [calls,queue]=useState<Call[]>([]),[people,populate]=useState<Person[]>([]),[selected,select]=useState<Person>()
  const [msg,err]=useState(''),[query,search]=useState(''),[start,change]=useState(0)
  const [online,connected]=useState(false)
  usePrompt(speak,page==='list'?'desk':'',t('หน้าจอเจ้าหน้าที่','Staff dashboard','工作人员面板'))
  const previous=useRef('')
  function refresh(){
    err('');api('list').then(r=>populate(r.people)).catch(e=>err(e.message))
  }
  useEffect(()=>{if(page==='list')refresh()},[page])
  useEffect(()=>{
    let mounted=true
    const update=()=>api('queue').then(r=>{
      if(!mounted)return
      if(r.calls.length&&r.calls.at(-1)?.id!==previous.current&&sound){chime();speak(t('มีผู้ขอความช่วยเหลือ','Staff assistance requested.','有人请求帮助。'),undefined,'staffcall')}
      previous.current=r.calls.at(-1)?.id||''
      queue(r.calls);connected(true)
    }).catch(()=>{if(mounted)connected(false)})
    update();const handle=setInterval(update,5000)
    return()=>{mounted=false;clearInterval(handle)}
  },[sound,speak])
  function back(){search('');set('list');change(0)}
  const shown=people.filter(p=>[p.name,p.hn].some(value=>value?.toLowerCase().includes(query.trim().toLowerCase())))
  if(page==='new'||page==='edit')return <Enroll person={page==='edit'?selected:undefined} back={back}/>
  if(page==='add')return <Auth adding back={back}/>
  if(page==='history')return <History patient={selected} back={back}/>
  const first=calls[0]
  return <main className="content wrap staffBox">
    <div className="topline"><div><h2>{t('หน้าจอเจ้าหน้าที่','Staff dashboard','工作人员面板')}</h2><p className="note">{profile?.name} · {profile?.role==='admin'?'Admin':'PT'}</p></div>
      <button className="outline" onClick={()=>setModal('logout')}><LogOut/>{t('ออกจากระบบ','Sign out','退出登录')}</button>
    </div>
    {first?<section className="pane callBox topline">
      <span><BellRing/> {first.device} · {new Date(first.created).toLocaleTimeString(locales[lang])} ({calls.length})</span>
      <button className="primary" onClick={async()=>{try{await api('respond',{id:first.id});queue(calls.filter(c=>c.id!==first.id))}catch{show(errors('server',t))}}}>{t('รับเรื่อง','Acknowledge','接收')}</button>
    </section>:<span className="line note"><BellRing/>{online?t('พร้อมรับคำขอความช่วยเหลือ','Listening for staff calls','正在接收帮助请求'):t('กำลังเชื่อมต่อ…','Connecting…','正在连接…')}</span>}
    <div className="line staffBtns">
      <button className="primary" onClick={()=>set('new')}><UserPlus/>{t('ลงทะเบียนคนไข้ใหม่','Register new patient','登记新患者')}</button>
      {profile?.role==='admin'&&<button className="outline" onClick={()=>set('add')}><UserRoundCog/>{t('เพิ่มเจ้าหน้าที่','Add staff','添加员工')}</button>}
    </div>
    <section className="pane directory">
      <div className="topline"><h3>{t('รายชื่อคนไข้','Patients','患者')} ({shown.length})</h3>
        <label className="search"><Search/><input type="search" placeholder={t('ค้นหาชื่อหรือ HN','Name or HN','搜索姓名')} value={query} onChange={e=>{search(e.target.value);change(0)}}/></label>
      </div>
      {msg?<Retry msg={msg} retry={refresh}/>:!shown.length?<div className="mid empty"><UsersRound className="emblem"/>{query?t('ไม่พบชื่อ','No match','未找到'):t('ยังไม่มีคนไข้ที่ลงทะเบียน','No patients yet','尚无患者')}</div>:shown.slice(start*3,start*3+3).map(p=>
        <div className="rowItem topline" key={p.id}><div><strong>{p.name}</strong><p className="note">{p.hn&&p.hn+' · '}{p.plan.goal} × {p.plan.target}° · {p.plan.hold}s {p.hasFace?<ScanFace/>:null}</p></div>
          <div className="line"><button className="soft" onClick={()=>{select(p);set('history')}}><ClockHistory/>{t('ประวัติ','History','记录')}</button>
          <button className="icon" aria-label={t('แก้ไข','Edit','编辑')+' '+p.name} onClick={()=>{select(p);set('edit')}}><PenLine/></button></div>
        </div>)}
      <Pagination page={start} pages={Math.ceil(shown.length/3)} set={change}/>
    </section>
  </main>
}

'use client'
import {useState,useEffect,useRef} from 'react'
import {ArrowLeft,Check,ChevronRight,ClipboardList,ContactRound,Eye,EyeOff,HeartPulse,KeyRound,Languages,PhoneCall,RefreshCw,ScanFace,ShieldCheck,UserPlus,Volume2,VolumeX} from 'lucide-react'
import {api,defaultPlan,errors,Person,PlanEditor,Privacy,Retry,useApp} from './common'
import {ageOn,blankRecord,faceFrames,Intake,patientNumber} from './intake'
import {CameraView} from './camera'
import {usePrompt} from './voice'

type Panel='start'|'profile'|'health'|'contact'|'face'|'plan'|'done'
type Team=Awaited<ReturnType<typeof api<'intake'>>>['team']
export function Enroll({person,back,self=false}:{person?:Person,back:()=>void,self?:boolean}){
  const {t,go,speak,show,setModal,modal,sound,toggleSound}=useApp()
  const [tab,open]=useState<Panel>('start'),[data,setData]=useState<Intake>({...blankRecord})
  const [plan,changePlan]=useState(person?.plan||defaultPlan)
  const [face,record]=useState<number[]|null|undefined>(),[consent,agree]=useState(false),[camera,scan]=useState(false)
  const [team,setTeam]=useState<Team>([]),[hn,setHN]=useState(person?.hn||''),[pin,setPin]=useState(''),[visible,reveal]=useState(false)
  const [msg,err]=useState(''),[busy,wait]=useState(false),[ready,loaded]=useState(self),[retry,again]=useState(0)
  const mounted=useRef(false)
  useEffect(()=>{
    mounted.current=true
    if(!self){
      if(!person?.hn)setHN(patientNumber())
      api('intake',{id:person?.id}).then(r=>{
        if(!mounted.current)return
        setTeam(r.team)
        const [first,...last]=(person?.name||'').split(' ')
        setData(r.record||{...blankRecord,first,last:last.join(' '),therapist:r.self})
        loaded(true)
      }).catch(e=>{if(mounted.current)err(e.message)})
    }
    return()=>{mounted.current=false}
  },[self,person,retry])
  const set=(patch:Partial<Intake>)=>setData(prev=>({...prev,...patch}))
  const has=face===undefined?!!person?.hasFace:!!face
  const labels={
    start:person?t('แก้ไขข้อมูลคนไข้','Edit patient','编辑患者'):t('ลงทะเบียนคนไข้ใหม่','Register new patient','登记新患者'),
    profile:t('ข้อมูลทั่วไป','Personal details','基本资料'),
    health:t('ประวัติสุขภาพ','Health history','健康记录'),
    contact:t('ผู้ติดต่อฉุกเฉิน','Emergency contact','紧急联系人'),
    face:t('ลงทะเบียนใบหน้า','Face enrollment','登记人脸'),
    plan:t('แผนกายภาพ','Exercise plan','训练计划'),
    done:t('ลงทะเบียนสำเร็จ','Registration complete','登记成功')
  }
  const hints={
    start:t('กรอกชื่อ นามสกุล และตั้งรหัสสี่ตัวค่ะ','Enter your first and last name and a four digit PIN.','请填写姓名并设置四位密码。'),
    profile:t('ใส่ข้อมูลส่วนตัวเพิ่มเติมได้ที่นี่ค่ะ','Enter personal details.','填写个人资料。'),
    health:t('แจ้งประวัติสุขภาพเพิ่มเติมได้ที่นี่ค่ะ','Enter health history.','填写健康记录。'),
    contact:t('ใส่ชื่อและเบอร์โทรของผู้ติดต่อฉุกเฉิน','Enter an emergency contact.','请填写紧急联系人。'),
    face:t('อ่านรายละเอียดก่อนเปิดกล้องนะคะ','Read the details before opening the camera.','开启摄像头前请阅读说明。'),
    plan:t('กำหนดแผนฝึก','Set your practice plan.','设置训练计划。'),
    done:t('ลงทะเบียนแล้ว เข้าสู่ระบบเพื่อเริ่มฝึกได้เลยค่ะ','Sign in to begin.','登记成功，请登录。')
  }
  const clips={start:'selfreg',profile:'demographic',health:'health',contact:'contact',face:'enrollchoice',plan:'plan',done:has?'regface':'registered'}
  usePrompt(speak,camera||modal||!ready?'':msg?msg==='pinused'?'pinused':'retry':clips[tab],msg?errors(msg,t):hints[tab])
  function choose(p:Panel){
    if(busy)return
    err('');reveal(false);open(p)
  }
  function validate(panel:Panel){
    if(panel==='profile'&&data.age&&(!/^\d{1,3}$/.test(data.age)||+data.age<1||+data.age>120))return 'age'
    const phone=panel==='profile'?data.phone:panel==='contact'?data.emergency:''
    if(phone&&!/^\d{9,10}$/.test(phone))return 'phone'
    if(panel==='profile'&&!self&&!/^[A-Za-z0-9-]{3,24}$/.test(hn))return 'hn'
    return ''
  }
  function confirmPanel(){
    const problem=validate(tab)
    if(problem){err(problem);return}
    choose('start')
  }
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(busy||!ready)return
    if(tab!=='start'){confirmPanel();return}
    if(!data.first.trim()||!data.last.trim()||(!person||pin)&&!/^[0-9]{4}$/.test(pin)){err('invalid');return}
    for(const panel of ['profile','contact'] as const){
      const issue=validate(panel)
      if(issue){choose(panel);err(issue);return}
    }
    err('');wait(true)
    try{
      const result=await api(self?'register':person?'edit':'patient',{
        id:person?.id,hn:self?undefined:hn,plan,pin,intake:data,face,consent,frames:face?faceFrames:undefined
      })
      if(!mounted.current)return
      if(self){
        setHN(result.hn);setPin('');setData({...blankRecord});reveal(false);open('done')
      }else{show(t('บันทึกข้อมูลคนไข้แล้ว','Patient saved','已保存'));back()}
    }catch(e){
      if(!mounted.current)return
      const code=(e as Error).message
      if(code==='hnused')open('profile')
      if(code==='sameface')open('face')
      if(code==='pinused')setPin('')
      err(code)
    }finally{if(mounted.current)wait(false)}
  }
  const field=(k:keyof Intake,label:string,maxLength=60,required=false)=>{
    const tel=k==='phone'||k==='emergency'
    return <label className="field">{label}
      <input name={k} type={tel?'tel':'text'} autoComplete="off" maxLength={tel?10:maxLength} required={required}
        value={String(data[k])} onChange={e=>{err('');set({[k]:tel?e.target.value.replace(/\D/g,''):e.target.value})}}/>
    </label>
  }
  function prefix(i:number){
    set({prefix:i,sex:i===5?data.sex:i===0||i===3?'m':'f'})
  }
  function sex(value:string){
    const child=data.age?+data.age<15:data.prefix===3||data.prefix===4
    set({sex:value,prefix:!value||value==='x'?5:value==='m'?child?3:0:child?4:data.prefix===2?2:1})
  }
  function age(value:string,birth=''){
    const child=+value<15
    const prefix=!value||data.prefix===5?data.prefix:data.sex==='m'?child?3:0:child?4:data.prefix===2?2:1
    set({birth,age:value,prefix})
  }
  const main=tab==='start',done=tab==='done'
  if(camera)return <main className="center"><section className="pane scanPane">
    <h2>{labels.face}</h2>
    <CameraView enroll onFace={v=>{record(v.vector);scan(false);choose('start')}} close={()=>scan(false)}/>
    <Privacy/><button className="outline" onClick={()=>scan(false)}>{t('ยกเลิก','Cancel','取消')}</button>
  </section></main>
  return <main className="center registration">
    <form className={'pane signupCard panel-'+tab} onSubmit={submit} autoComplete="off">
      <div className="topline">
        <button className="flat returnLink" type="button" disabled={busy} onClick={()=>main||done?back():choose('start')}><ArrowLeft/>{main||done?t('หน้าหลัก','Home','首页'):t('กลับ','Back','返回')}</button>
        <div className="line">
          <button className="icon" type="button" onClick={toggleSound} aria-label={sound?t('ปิดเสียง','Mute','静音'):t('เปิดเสียง','Unmute','听声音')}>{sound?<Volume2/>:<VolumeX/>}</button>
          <button className="icon" type="button" aria-label={t('ภาษา','Language','语言')} onClick={()=>setModal('language')}><Languages/></button>
        </div>
      </div>
      <div className="registrationTitle"><span className="cameraChip">{done?<Check/>:main?<UserPlus/>:tab==='face'?<ScanFace/>:tab==='health'?<HeartPulse/>:tab==='contact'?<PhoneCall/>:<ClipboardList/>}</span>
        <div><h2>{labels[tab]}</h2>{main&&<p className="note">{self?t('สมัครด้วยตัวเองได้เลย','Create your own account','自行注册'):hn}</p>}</div>
      </div>
      {!ready?msg?<Retry msg={msg} retry={()=>{err('');again(x=>x+1)}}/>:<p>…</p>:<>
      {main&&<>
        <div className="patientGrid">
          {field('first',t('ชื่อจริง','First name','名'),60,true)}
          {field('last',t('นามสกุล','Last name','姓'),60,true)}
          <div className="field secret full">
            <label htmlFor="regPin">{person?t('PIN ใหม่ (เว้นว่างถ้าใช้เดิม)','New PIN (optional)','新 PIN（选填）'):t('ตั้งรหัส PIN 4 หลัก','Choose a 4-digit PIN','设置 4 位 PIN')}</label>
            <div><input id="regPin" inputMode="numeric" name="pin" pattern="[0-9]{4}" type={visible?'text':'password'} required={!person}
              placeholder="••••" maxLength={4} autoComplete="new-password" value={pin} onChange={e=>{err('');setPin(e.target.value.replace(/\D/g,''))}}/>
              <button className="flat" type="button" aria-label={visible?t('ซ่อนรหัส','Hide PIN','隐藏密码'):t('แสดงรหัส','Show PIN','查看密码')} onClick={()=>reveal(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></div>
          </div>
        </div>
        <div className="registerExtras">
          <p className="note">{t('ข้อมูลเพิ่มเติม (ไม่บังคับ)','Optional details','选填项目')}</p>
          <div className="patientGrid">
            {(['profile','health','contact','plan'] as const).map((item,i)=>
              <button key={item} className="outline" type="button" onClick={()=>choose(item)}>
                {[<ContactRound key={0}/>,<HeartPulse key={1}/>,<PhoneCall key={2}/>,<ClipboardList key={3}/>][i]}{labels[item]}<ChevronRight/>
              </button>)}
          </div>
        </div>
        <button className="soft withFace" type="button" onClick={()=>choose('face')}>{has?<Check/>:<ScanFace/>}{has?t('ลงทะเบียนใบหน้าแล้ว','Face enrolled','已登记人脸'):t('เพิ่มใบหน้า (ไม่บังคับ)','Add face (optional)','添加人脸（选填）')}<ChevronRight/></button>
        <p className="note registerPrivacy"><ShieldCheck/>{t('เว็บไซต์จะเก็บข้อมูลที่กรอกและผลการฝึก ให้เจ้าหน้าที่ที่มีสิทธิ์ดูแลแผนฝึกได้','The site stores your details and exercise records for authorized staff.','本站保存您填写的资料与训练记录，供授权员工管理训练计划。')}</p>
      </>}

      {tab==='profile'&&<>
        <div className="field">{t('คำนำหน้า','Title','称谓')}
          <div className="prefixes">
          {[t('นาย','Mr','先生'),t('นางสาว','Ms','女士'),t('นาง','Mrs','夫人'),t('ด.ช.','Boy','男孩'),t('ด.ญ.','Girl','女孩'),t('ไม่ระบุ','None','无')].map((v,i)=>
            <button type="button" className={data.prefix===i?'primary':'outline'} aria-pressed={data.prefix===i} key={i} onClick={()=>prefix(i)}>{v}</button>)}
          </div>
        </div>
        <div className="patientGrid">
          <label className="field">{t('วันเกิด','Birth date','出生日期')}
            <input type="date" value={data.birth} onChange={e=>{const d=e.target.value;age(d?String(ageOn(d)):'',d)}}/></label>
          <label className="field">{t('อายุ (ปี)','Age','年龄')}
            <input inputMode="numeric" value={data.age} maxLength={3} placeholder="1–120" onChange={e=>age(e.target.value.replace(/\D/g,''))}/></label>
          <label className="field">{t('เพศ','Gender','性别')}
            <select value={data.sex} onChange={e=>sex(e.target.value)}>
              <option value="">{t('ไม่ระบุ','Unspecified','未指定')}</option>
              <option value="m">{t('ชาย','Male','男')}</option>
              <option value="f">{t('หญิง','Female','女')}</option>
              <option value="x">{t('อื่น ๆ','Other','其他')}</option>
            </select>
          </label>
          {field('phone',t('เบอร์โทร','Phone','电话'))}
          {self?<>{field('requestedTherapist',t('นักกายภาพ (ถ้าทราบ)','Therapist (if known)','治疗师姓名（可选）'),80)}
            <div className="field"><label htmlFor="newHN">{t('รหัส HN','Patient ID','患者编号')}</label><input id="newHN" readOnly value={t('ออกให้อัตโนมัติ','Automatic','自动分配')}/></div>
          </>:<>
            <div className="field secret"><label htmlFor="regHN">{t('รหัส HN','Patient ID','患者编号')}</label>
              <div><input id="regHN" value={hn} maxLength={24} onChange={e=>setHN(e.target.value.toUpperCase())}/>
                <button type="button" className="flat" aria-label={t('สุ่มรหัส HN','Generate HN','生成编号')} onClick={()=>setHN(patientNumber())}><RefreshCw/></button></div></div>
            <label className="field">{t('นักกายภาพ','Therapist','治疗师')}
              <select value={data.therapist} onChange={e=>set({therapist:e.target.value})}>
                <option value="">{t('ยังไม่ระบุ','Unassigned','未分配')}</option>
                {team.map(user=><option key={user.id} value={user.id}>{user.name} · {user.role==='pt'?'PT':'Admin'}</option>)}
              </select>
            </label>
            {data.requestedTherapist&&<p className="note full">{t('นักกายภาพที่คนไข้ระบุ','Requested therapist','指定治疗师')} · {data.requestedTherapist}</p>}
          </>}
        </div>
      </>}
      {tab==='health'&&<>
        <label className="checkLine"><input type="checkbox" checked={data.surgery} onChange={e=>set({surgery:e.target.checked})}/>{t('เคยผ่าตัดหรือเปลี่ยนข้อเทียม','Past surgery or joint replacement','曾手术或关节置换')}</label>
        <label className="field">{t('ประวัติการเจ็บป่วย การล้ม และยาประจำ','Illness, falls and regular medication','疾病、跌倒和长期用药记录')}
          <textarea rows={3} value={data.medical} maxLength={1200} onChange={e=>set({medical:e.target.value})}/></label>
        <div className="patientGrid">
          {field('conditions',t('โรคประจำตัว','Conditions','慢性病'),400)}
          {field('allergy',t('แพ้ยา / อาหาร','Allergies','药物或食物过敏'),400)}
          {field('precautions',t('ข้อห้าม / ข้อควรระวัง','Precautions','注意事项'),400)}
          {field('notes',t('บันทึกเพิ่มเติม','Notes','备注'),600)}
        </div>
      </>}
      {tab==='contact'&&<>
        {field('contact',t('ชื่อผู้ติดต่อ','Contact name','联系人'),100)}
        {field('relation',t('ความสัมพันธ์','Relationship','关系'))}
        <div className="prefixes relations">
          {[t('บุตร','Child','子女'),t('คู่สมรส','Spouse','配偶'),t('พี่น้อง','Sibling','兄弟姐妹'),t('ผู้ดูแล','Carer','照护者')].map(v=>
            <button key={v} type="button" className="soft" onClick={()=>set({relation:v})}>{v}</button>)}
        </div>
        {field('emergency',t('เบอร์โทรฉุกเฉิน','Emergency phone','紧急电话'))}
      </>}
      {tab==='plan'&&<>
        <p className="note">{t('ใช้แผนเดียวกันทั้ง 3 ท่า ปรับตามคำแนะนำของนักกายภาพ','Use your therapist’s plan for all three exercises.','三项训练采用治疗师建议的方案。')}</p>
        <PlanEditor plan={plan} set={changePlan}/>
      </>}
      {tab==='face'&&<>
        <p>{has?t('มีข้อมูลใบหน้าแล้ว','Face enrolled','已登记人脸'):t('ใช้ใบหน้าเข้าสู่ระบบได้ โดยยังใช้ PIN ได้เสมอ','Add face sign-in and keep your PIN as a backup.','添加人脸登录，保留 PIN 备用。')}</p>
        <p className="note">{t('ระบบวิเคราะห์ใบหน้า 120 เฟรมบนเครื่อง เก็บเฉพาะค่าลักษณะใบหน้าเพื่อใช้เข้าสู่ระบบ ขอให้เจ้าหน้าที่ลบได้ทุกเมื่อ','120 camera frames are processed on this device. Only face measurements are saved for sign-in. Staff can remove them on request.','在本机处理 120 帧，仅保存用于登录的人脸特征，可请求员工删除。')}</p>
        <Privacy/>
        <label className="checkLine"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>{self?t('ฉันยินยอมให้บันทึกลักษณะใบหน้าเพื่อเข้าสู่ระบบ','I consent to saving face measurements for sign-in.','我同意保存人脸特征用于登录。'):t('คนไข้ยินยอมให้บันทึกลักษณะใบหน้าแล้ว','The patient has consented.','患者已同意。')}</label>
        <button className="primary" type="button" disabled={!consent} onClick={()=>scan(true)}><ScanFace/>{t('เปิดกล้องสแกนใบหน้า','Start face scan','开始人脸扫描')}</button>
        {has&&<button className="outline" type="button" onClick={()=>{record(null);agree(false);choose('start')}}>{t('ลบใบหน้าและใช้ PIN','Remove face and use PIN','删除人脸，使用 PIN')}</button>}
      </>}
      {msg&&<p className="error" role="alert">{errors(msg,t)}</p>}
      {done?<div className="mid">
        <p>{t('รหัสคนไข้','Patient number','患者编号')} <b>{hn}</b></p>
        <p>{t('เข้าสู่ระบบเพื่อเริ่มฝึกได้เลยค่ะ','Sign in to start practice.','请登录开始训练。')}</p>
        <button className="primary" type="button" onClick={()=>go('pin')}><KeyRound/>{t('กดรหัส 4 ตัว','4-digit PIN','4 位 PIN')}</button>
        {has&&<button className="outline" type="button" onClick={()=>go('scan')}><ScanFace/>{t('สแกนใบหน้า','Face scan','人脸识别')}</button>}
      </div>:<button type="submit" className={tab==='face'?'outline':'primary'} disabled={busy}>
        {busy?'…':main?person?t('บันทึกการแก้ไข','Save changes','保存修改'):t('ลงทะเบียน','Register','登记'):tab==='face'&&!has?t('ใช้ PIN อย่างเดียว','Only use PIN','仅用 PIN'):t('ตกลง','Done','确定')}<ChevronRight/>
      </button>}
      </>}
    </form>
  </main>
}


import {env} from "cloudflare:workers"
import { z } from "zod"
import {ageOn,faceFrames,patientNumber} from '../../intake'

export const dynamic = 'force-dynamic'
const guid = () => crypto.randomUUID()
const hex = (a:ArrayBuffer) => Array.from(new Uint8Array(a), b=>b.toString(16).padStart(2,'0')).join('')
const encode = (s:string) => new TextEncoder().encode(s)
const digest = async (s:string) => hex(await crypto.subtle.digest('SHA-256',encode(s)))
async function hash(value:string, salt:string) {
  const key = await crypto.subtle.importKey('raw',encode(value),'PBKDF2',false,['deriveBits'])
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encode(salt),iterations:100000,hash:'SHA-256'},key,256))
}
const number = (low:number, high:number)=>z.number().int().min(low).max(high)
const name = z.string().trim().min(1).max(80)
const username = z.string().trim().min(3).max(50).toLowerCase()
const password = z.string().min(8).max(150)
const pin = z.string().regex(/^\d{4}$/)
const plan = z.object({goal:number(1,30),hold:z.number().min(0.5).max(5),target:number(30,165)})
const vector = z.array(z.number().min(-2).max(2)).length(128)
const distance = (a:number[], b:number[]) => Math.sqrt(a.reduce((n,v,i)=>n+(v-b[i])**2,0))
const stringField = z.string().trim().max(100).optional().default('')
const words=(max:number)=>z.string().trim().max(max).optional().default('')
const telephone=z.string().regex(/^(?:[0-9]{9,10})?$/).optional().default('')
const intakeForm=z.object({
  first:z.string().trim().min(1).max(60),last:z.string().trim().min(1).max(60),
  prefix:number(0,5).default(5),sex:z.enum(['','m','f','x']).default(''),
  birth:words(10),age:words(3),phone:telephone,therapist:words(80),requestedTherapist:words(80),
  surgery:z.boolean().default(false),medical:words(1200),conditions:words(400),
  allergy:words(400),precautions:words(400),notes:words(600),
  contact:words(100),relation:words(60),emergency:telephone
})
const staffForm = z.object({username, password, name, role:z.enum(['admin','pt']), phone:stringField, department:stringField, license:stringField})
const result = z.object({id:z.string().uuid(),move:number(0,2),reps:number(1,30),goal:number(1,30),angle:z.number().min(0).max(180),hold:z.number().min(0.5).max(5),target:number(30,165),duration:number(0,14400),mode:z.enum(['live','manual'])})
const json = (body:unknown,status=200) => Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
const error = (code:string, status=400) => json({error:code},status)
type Person = {name:string,id:string,plan:string,face:string|null}
type Login = {subject:string,role:string}

export async function POST(req: Request) {
  try {
    const url = new URL(req.url)
    if (!req.headers.get('content-type')?.startsWith('application/json') || req.headers.get('sec-fetch-site')==='cross-site') return error('denied',403)
    // All devices on the published site use the same staff-managed clinic.
    // The loopback kiosk has a separate, local-only database.
    const setupHash=(env as typeof env & {MALI_SETUP_SHA256?:string}).MALI_SETUP_SHA256
    const local=!setupHash && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)
    const owner = local ? 'local-clinic' : 'mali-clinic'
    const db = env.DB!
    const sql = (s:string,...args:unknown[]) => db.prepare(s).bind(...args)
    const raw = await req.text()
    if (raw.length>24000) return error('invalid')
    const body = JSON.parse(raw)
    const {action} = body
    const now = Date.now()
    const tok = await digest(req.headers.get('x-mali-session') || '')
    const login = () => sql('SELECT role,subject FROM sessions WHERE owner=? AND id=? AND expires>?',owner,tok,now).first<Login>()
    async function create(subject:string, role:string, data:object) {
      const token=guid()+guid(), expires=now+3600000
      await db.batch([sql('DELETE FROM sessions WHERE expires<=? OR (owner=? AND id=?)',now,owner,tok),
        sql('DELETE FROM attempts WHERE until<?',now),
        sql('INSERT INTO sessions (id,owner,subject,role,expires) VALUES (?,?,?,?,?)',await digest(token),owner,subject,role,expires)])
      return json({...data,token,role,expiresIn:expires-now})
    }
    const limit = async (kind:string,n=6) => {
      const client=await digest(owner+'|'+(req.headers.get('cf-connecting-ip')||'kiosk'))
      const row = await sql('INSERT INTO attempts (id,count,until) VALUES (?,1,?) ON CONFLICT (id) DO UPDATE SET count = CASE WHEN until<? THEN 1 ELSE count+1 END, until=CASE WHEN until<? THEN excluded.until ELSE until END RETURNING count',client+'|'+kind,now+60000,now,now).first<{count:number}>()
      return !row || row.count>n
    }
    const patientInfo=(p:Person)=>({name:p.name,patient:p.id,plan:JSON.parse(p.plan),hasFace:!!p.face})
    const getPatient=(id:string)=>sql('SELECT id, name, plan, face FROM patients WHERE owner=? AND id=?',owner,id).first<Person>()
    async function clinic(){
      let row = await sql('SELECT initialized,salt FROM clinic WHERE owner=?',owner).first<{initialized:number,salt:string}>()
      if(!row){
        await sql('INSERT OR IGNORE INTO clinic (owner,salt) VALUES (?,?)',owner,guid()).run()
        row=await sql('SELECT initialized,salt FROM clinic WHERE owner=?',owner).first<{initialized:number,salt:string}>()
      }
      return row!
    }
    if(action==='status') {
      const p=await sql('SELECT EXISTS(SELECT 1 FROM staff WHERE owner=?) AS ready, EXISTS(SELECT 1 FROM patients WHERE owner=? AND face IS NOT NULL) AS faces',owner,owner).first<{ready:number,faces:number}>()
      if(!p?.ready&&!local&&!setupHash)return error('server',503)
      return json({ready:!!p?.ready, faces:!!p?.faces,setup:!p?.ready&&!local})
    }
    if(action==='call') {
      if (await limit('call',5)) return error('limit',429)
      const id=guid()
      await db.batch([sql('DELETE FROM alerts WHERE owner=? AND created<?',owner,now-86400000),
        sql("INSERT INTO alerts VALUES (?,?,?,'new',?)",id,owner,now,name.parse(body.device))])
      return json({id})
    }
    if(action==='checkCall'||action==='cancel'){
      const id=z.string().uuid().parse(body.id)
      if(action==='cancel')await sql("UPDATE alerts SET status='cancel' WHERE owner=? AND id=? AND status='new'",owner,id).run()
      return json({status:await sql("SELECT status FROM alerts WHERE owner=? AND id=?",owner,id).first('status')})
    }
    if(action==='addStaff'){
      const a=staffForm.parse(body), c=await clinic()
      if(c.initialized && (await login())?.role!=='admin')return error('admin',403)
      if(!c.initialized){
        if(a.role!=='admin')return error('admin',403)
        if(!local){
          if(await limit('setup',5))return error('limit',429)
          if(!setupHash || typeof body.setup!=='string' || await digest(body.setup.trim())!==setupHash)return error('setup',403)
        }
      }
      const id=guid(), salt=guid(), hashpass=await hash(a.password,salt)
      const added=await sql("INSERT OR IGNORE INTO staff(id,owner,role,name,username,secret,salt,phone,department,license) SELECT ?,?,?,?,?,?,?,?,?,? WHERE ?=1 OR NOT EXISTS (SELECT id FROM staff WHERE owner=?)",id,owner,a.role,a.name,a.username,hashpass,salt,a.phone,a.department,a.license,c.initialized,owner).run()
      if(!added.meta.changes) return error('duplicate')
      if(c.initialized) return json({ok:true})
      await sql("UPDATE clinic SET initialized=1 WHERE owner=?",owner).run()
      return create(id,'admin',{name:a.name})
    }
    if(action==='staffLogin'){
      if(await limit('staff'))return error('limit',429)
      const a=await sql('SELECT * FROM staff WHERE username=? AND owner=?',username.parse(body.username),owner).first<Record<string,string>>()
      const test=await hash(password.parse(body.password),a?.salt||guid())
      if(!a || test!==a.secret)return error('badlogin',401)
      return create(a.id,a.role,{name:a.name})
    }
    if(action==='pin'){
      if(await limit('pin'))return error('limit',429)
      const c=await clinic()
      const p=await sql('SELECT id, name, plan, face FROM patients WHERE owner=? AND pin=?',owner,await hash(pin.parse(body.pin),c.salt)).first<Person>()
      if(!p)return error('badpin',401)
      return create(p.id,'patient',patientInfo(p))
    }
    if(action==='face'){
      if(await limit('face',8))return error('limit',429)
      const v=vector.parse(body.vector), v2=vector.parse(body.confirm)
      if(distance(v,v2)>.43)return error('badface',401)
      const rows=(await sql('SELECT id, name, plan, face FROM patients WHERE owner=? AND face IS NOT NULL',owner).all<Person>()).results
      const matches=rows.map(p=>{const saved=JSON.parse(p.face!);return {p,d:Math.max(distance(saved,v),distance(saved,v2))}}).sort((a,b)=>a.d-b.d)
      if(!matches[0] || matches[0].d>.43 || (matches[1]&&matches[1].d-matches[0].d<.07))return error('badface',401)
      const p=matches[0].p
      return create(p.id,'face',patientInfo(p))
    }
    if(action==='logout'){
      await sql('DELETE FROM sessions WHERE owner=? AND id=?',owner,tok).run()
      return json({ok:true})
    }
    const session=await login()
    const selfRegister=action==='register'
    if(!session&&!selfRegister)return error('expired',401)
    const isStaff=session?.role==='pt'||session?.role==='admin'
    const isPatient=session?.role==='patient'||session?.role==='face'
    if(selfRegister||action==='patient'||action==='edit'){
      const update=action==='edit'
      if(selfRegister){
        // Public sign-up is insert-only and never returns a session or a record.
        if(body.id!==undefined||body.role!==undefined||body.hn!==undefined)return error('denied',403)
        if(await limit('register',6))return error('limit',429)
      }else if(!isStaff)return error('denied',403)
      const a=plan.parse(body.plan),id=update?z.string().uuid().parse(body.id):guid()
      const prev=update?await sql('SELECT hn,intake,face FROM patients WHERE owner=? AND id=?',owner,id).first<{hn:string|null,intake:string|null,face:string|null}>():null
      if(update&&!prev)return error('invalid')
      const old=prev?.intake?JSON.parse(prev.intake):{}
      const record=intakeForm.parse(body.intake)
      if(record.birth)record.age=String(ageOn(record.birth))
      if(record.age&&(!/^\d{1,3}$/.test(record.age)||+record.age<1||+record.age>120))return error('age')
      if(selfRegister)record.therapist=''
      if(record.therapist&&!await sql('SELECT 1 FROM staff WHERE owner=? AND id=?',owner,record.therapist).first())return error('invalid')
      const nameValue=record.first+' '+record.last
      const hn=selfRegister?patientNumber():z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,24}$/).parse(body.hn||prev?.hn||patientNumber())
      if(!selfRegister&&await sql('SELECT 1 FROM patients WHERE owner=? AND hn=? AND id!=?',owner,hn,id).first())return error('hnused')
      const c=await clinic()
      const key=update&&!body.pin?null:await hash(pin.parse(body.pin),c.salt)
      let face=prev?.face??null,permission=old.permission
      if(body.face===null){face=null;permission=undefined}
      else if(body.face!==undefined){
        if(body.consent!==true||body.frames!==faceFrames)return error('denied',403)
        const v=vector.parse(body.face)
        const others=(await sql('SELECT face FROM patients WHERE owner=? AND id!=? AND face IS NOT NULL',owner,id).all<{face:string}>()).results
        if(others.some(other=>distance(JSON.parse(other.face),v)<.46))return error('sameface')
        face=JSON.stringify(v)
        permission={time:now,frames:faceFrames,by:selfRegister?'self':session!.subject}
      }
      const intake=JSON.stringify({...record,permission})
      const change=update?sql('UPDATE OR IGNORE patients SET name=?,pin=COALESCE(?,pin),face=?,plan=?,hn=?,intake=? WHERE owner=? AND id=?',nameValue,key,face,JSON.stringify(a),hn,intake,owner,id)
        :sql('INSERT OR IGNORE INTO patients (id,owner,name,pin,face,created,plan,hn,intake) VALUES(?,?,?,?,?,?,?,?,?)',id,owner,nameValue,key,face,now,JSON.stringify(a),hn,intake)
      const changes=update?await db.batch([change,sql('DELETE FROM sessions WHERE owner=? AND subject=? AND changes()>0',owner,id)]):[await change.run()]
      if(!changes[0].meta.changes)return error('pinused')
      return json(selfRegister?{ok:true,hn}:{ok:true,hn,id})
    }
    if(!session)return error('expired',401)
    if(action==='start'){
      if(!isPatient)return error('denied',403)
      const p=await getPatient(session.subject)
      if(!p)return error('expired',401)
      return json({ok:true})
    }
    if(action==='save' && isPatient){
      const r=result.parse(body)
      if(r.reps>r.goal)return error('invalid')
      await sql('INSERT OR IGNORE INTO workouts VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',r.id,session.subject,owner,now,r.move,r.reps,r.goal,r.angle,r.hold,r.target,r.duration,r.mode).run()
      return json({ok:true})
    }
    if(action==='history' && (isStaff||session.role==='patient')){
      const patient=isStaff?z.string().uuid().parse(body.patient):session.subject
      const items=(await sql('SELECT id,move,reps,goal,angle,hold,target,duration,created,mode FROM workouts WHERE patient=? AND owner=? ORDER BY created DESC LIMIT 200',patient,owner).all()).results
      return json({items})
    }
    if(!isStaff)return error('denied',403)
    if(action==='queue'){
      return json({calls:(await sql("SELECT id,created,device FROM alerts WHERE owner=? AND status='new' AND created>? ORDER BY created LIMIT 50",owner,now-600000).all()).results})
    }
    if(action==='respond'){
      await sql("UPDATE alerts SET status='seen' WHERE owner=? AND id=? AND status='new'",owner,z.string().uuid().parse(body.id)).run()
      return json({ok:true})
    }
    if(action==='list'){
      const people=(await sql('SELECT id, name, hn, plan, face IS NOT NULL AS hasFace, created FROM patients WHERE owner=? ORDER BY created DESC',owner).all<{plan:string}>()).results
      return json({people:people.map(p=>({...p,plan:JSON.parse(p.plan)}))})
    }
    if(action==='intake'){
      const row=body.id?await sql('SELECT intake FROM patients WHERE owner=? AND id=?',owner,z.string().uuid().parse(body.id)).first<{intake:string|null}>():null
      if(body.id&&!row)return error('invalid')
      const team=await sql('SELECT id,name,role FROM staff WHERE owner=? ORDER BY name',owner).all()
      return json({record:row?.intake?intakeForm.parse(JSON.parse(row.intake)):null,team:team.results,self:session.subject})
    }
    return error('invalid')
  }catch(e){
    if(e instanceof z.ZodError || e instanceof SyntaxError)return error('invalid')
    return error('server',500)
  }
}

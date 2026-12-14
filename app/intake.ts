export const blankRecord={
  prefix:5,first:'',last:'',birth:'',age:'',sex:'',phone:'',therapist:'',requestedTherapist:'',
  surgery:false,medical:'',conditions:'',allergy:'',precautions:'',notes:'',
  contact:'',relation:'',emergency:''
}
export type Intake=typeof blankRecord
export const faceFrames=120
export function ageOn(date:string){
  const [year,month,day]=date.split('-').map(Number)
  const parsed=new Date(Date.UTC(year,month-1,day))
  if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return NaN
  const today=new Date(Date.now()+7*3600000)
  return today.getUTCFullYear()-year-Number((today.getUTCMonth()+1)*100+today.getUTCDate()<month*100+day)
}
export function patientNumber(){
  return 'HN-'+String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)
}


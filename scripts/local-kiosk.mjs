// Local Windows preview. Keep all storage under the checkout and bind to loopback only.
import './sites-env.mjs'
import {spawn,spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import net from 'node:net'
const port=5288
const url='http://127.0.0.1:'+port+'/'
const npm=process.platform==='win32'?'npm.cmd':'npm'
const wrangler=['--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js']
const config=['--config','dist/server/wrangler.json','--local','--persist-to','.wrangler/state']
function run(file,args,capture=false){
  const result=spawnSync(file,args,{encoding:'utf8',stdio:capture?'pipe':'inherit',shell:file===npm&&process.platform==='win32'})
  if(result.status!==0)throw Error(result.stderr||result.error?.message||'Command failed')
  return result.stdout
}
const available=await new Promise(resolve=>{
  const probe=net.createServer()
  probe.once('error',()=>resolve(false))
  probe.listen(port,'127.0.0.1',()=>probe.close(()=>resolve(true)))
})
if(!available){
  const reply=await fetch(url).catch(()=>null)
  if(!reply?.ok||!(await reply.text()).includes('MaliMove'))throw Error('Port '+port+' is in use.')
} else {
  if(!existsSync('node_modules/wrangler/bin/wrangler.js'))run(npm,['ci'])
  if(!existsSync('dist/server/wrangler.json'))run(npm,['run','build'])
  const sql=['d1','execute','DB',...config]
  const info=JSON.parse(run(process.execPath,[...wrangler,...sql,'--json','--command',"SELECT name FROM sqlite_master WHERE type='table' AND name='clinic'"],true))
  if(!info[0].results.length)run(process.execPath,[...wrangler,...sql,'--file','drizzle/0000_heavy_stryfe.sql'])
  const columns=JSON.parse(run(process.execPath,[...wrangler,...sql,'--json','--command',"PRAGMA table_info(patients)"],true))
  if(!columns[0].results.some(c=>c.name==='intake'))run(process.execPath,[...wrangler,...sql,'--file','drizzle/0001_free_kylun.sql'])
  const service=spawn(process.execPath,[...wrangler,'dev',...config,'--ip','127.0.0.1','--port',String(port),'--inspector-port','0'],{stdio:'inherit'})
  for(let i=0;i<120;i++){
    if(service.exitCode!==null)throw Error('MaliMove server stopped')
    if((await fetch(url).catch(()=>null))?.ok)break
    await new Promise(r=>setTimeout(r,500))
  }
}
console.log('MaliMove '+url)
if(process.platform==='win32'&&!process.argv.includes('--no-open'))spawn('explorer.exe',[url],{windowsHide:true})


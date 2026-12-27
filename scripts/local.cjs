// Start only the project-local database and JVM. Never send passwords via argv.
const fs=require('node:fs'),path=require('node:path')
const {spawnSync,spawn}=require('node:child_process')
process.chdir(path.resolve(__dirname,'..'))
const dir=path.resolve('.tools'), bin=path.join(dir,'node_modules/@embedded-postgres/windows-x64/native/bin')
const db=path.join(dir,'database'),key=path.join(dir,'pg.key')
if(!fs.existsSync(key))fs.writeFileSync(key,require('node:crypto').randomBytes(32).toString('hex')+'\n',{flag:'wx',mode:0o600})
const password=fs.readFileSync(key,'utf8').trim()
function run(program,args,optional=false){
 const result=spawnSync(path.join(bin,program+'.exe'),args,{windowsHide:true,stdio:'inherit'})
 if(result.status!==0&&!optional)throw Error(program+' failed')
 return result.status===0
}
if(!fs.existsSync(path.join(db,'PG_VERSION')))run('initdb',['-D',db,'-U','detour','-A','scram-sha-256','--pwfile='+key,'--encoding=UTF8','--locale=C'])
if(!run('pg_ctl',['status','-D',db],true))run('pg_ctl',['start','-D',db,'-w','-l',path.join(dir,'pg.log'),'-o','-h 127.0.0.1 -p 55432'])
if(process.argv.includes('--db-only'))process.exit(0)
// The portable Windows distribution omits PostGIS. Scope this fallback to this launcher.
if(!fs.existsSync(path.join(bin,'../share/extension/postgis.control'))){
 console.warn('Local PostgreSQL using common migrations only. PostGIS absent.')
 process.env.SPRING_FLYWAY_LOCATIONS='classpath:db/common'
}else process.env.SPRING_FLYWAY_OUT_OF_ORDER='true'
const jar=path.join(dir,'local.jar')
fs.copyFileSync('backend/target/detouriq.jar',jar)
const child=spawn('java',['-jar',jar,'--server.address=127.0.0.1'],{windowsHide:true,stdio:'inherit',env:{...process.env,DB_URL:'jdbc:postgresql://127.0.0.1:55432/postgres',DB_USER:'detour',DB_PASSWORD:password,SERVER_PORT:'8098'}})
child.on('exit',code=>process.exitCode=code??1)

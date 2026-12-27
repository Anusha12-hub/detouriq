import {test,expect} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
test.use({channel:process.env.CI?undefined:'chrome',baseURL:process.env.BASE_URL||'http://127.0.0.1:5173'})
test('budget and visit limits survive two replans',async({page})=>{
 const r=page.request
 const post=(p:string,data:unknown)=>r.post('/api/v1/'+p,{data,headers:{'X-Detour':'1'}})
 const account={email:randomUUID()+'@example.org',password:randomUUID()}
 expect((await post('auth/register',account)).ok()).toBe(true)
 expect((await post('places/submissions',{name:'Missing',story:'Incomplete'})).status()).toBe(400)
 const data={demo:true,from:'Tirupati',to:'Bengaluru',interests:['Nature','Food','Heritage'],exclude:[],minutes:120,visit:30,km:80,budget:1000,limit:3,departure:new Date().toISOString()}
 expect((await post('routes/discover',{...data,budget:-1})).status()).toBe(400)
 const {calculated}=await (await post('routes/discover',data)).json()
 const {id}=await (await post('journeys',{calculated,title:'Balanced'})).json()
 const path='journeys/'+id+'/'
 const act=(name:string,revision:number)=>post(path+name,{revision,delay:0,remainingBudget:1000})
 expect((await act('start',0)).ok()).toBe(true)
 expect((await act('visit',0)).status()).toBe(409)
 expect((await act('visit',1)).ok()).toBe(true)
 await page.goto('/trips')
 await page.getByText(/Expenses ·/).click()
 await page.getByRole('textbox',{name:'Expense'}).fill('Food')
 await page.getByRole('spinbutton',{name:'₹'}).fill('125.50')
 await page.getByText('Record expense').click()
 await expect(page.getByText('Food · ₹125.5')).toBeVisible()
 await page.getByLabel('Travellers').selectOption('3')
 await expect(page.getByText('Person 1 · ₹41.84')).toBeVisible()
 await expect(page.getByText('Person 3 · ₹41.83')).toBeVisible()
 await page.getByLabel('Method').selectOption('custom')
 for(const [i,v] of ['25.50','50','49'].entries())await page.getByLabel('Person '+(i+1)).fill(v)
 await expect(page.getByText(/Difference ₹1.00/)).toBeVisible()
 await page.getByLabel('Person 3').fill('50')
 await expect(page.getByText(/Allocated ₹125.50/)).toBeVisible()
 const file=page.waitForEvent('download')
 await page.getByText('Export CSV').click()
 expect(readFileSync(await (await file).path(),'utf8')).toContain('125.5')
 for(const rev of [2,3]){
 const t=await (await act('replan',rev)).json()
 expect(t.plan.request.budget).toBe(874)
 expect(t.plan.request.limit).toBe(2)
 expect(t.history).toHaveLength(1)
 }
})
test('local moderation cycle',async({page})=>{
 const docker=process.env.DOCKER_QA==='true'
 test.skip(!docker&&process.env.LOCAL_PG!=='true')
 const db=docker?null:new (createRequire(import.meta.url)('../../.tools/node_modules/pg').Client)({host:'127.0.0.1',port:55432,database:'postgres',user:'detour',password:readFileSync('../.tools/pg.key','utf8').trim()})
 await db?.connect()
 const email=randomUUID()+'@example.org',password=randomUUID(),name='QA '+randomUUID()
 async function fixture(sql:string){
  if(db)return db.query(sql,[email])
  execFileSync('docker',['compose','exec','-T','db','psql','-U','detour','-d','detour','-v','ON_ERROR_STOP=1','-v','fixture='+email],{input:sql.replace('$1'," :'fixture'")+';'})
 }
 const auth=(p:string)=>page.request.post('/api/v1/auth/'+p,{data:{email,password},headers:{'X-Detour':'1'}})
 try{
 expect((await auth('register')).ok()).toBe(true)
 await page.goto('/gems')
 await page.getByText('Submit a hidden gem').click()
 await page.getByLabel('Name',{exact:true}).fill(name)
 await page.getByLabel('Latitude').fill('13.1')
 await page.getByLabel('Longitude').fill('78.2')
 await page.getByLabel('Story').fill('Temporary QA record')
 const sent=page.waitForResponse(r=>r.url().endsWith('/submissions'))
 await page.getByText('Submit',{exact:true}).click()
 expect((await sent).ok()).toBe(true)
 expect(JSON.stringify(await (await page.request.get('/api/v1/places')).json())).not.toContain(name)
 await fixture("update users set role='MODERATOR' where email=$1")
 await auth('logout');await auth('login');await page.reload()
 const card=page.locator('article').filter({hasText:name})
 await card.getByRole('button',{name:'APPROVED'}).click()
 await expect(card.getByRole('button',{name:'APPROVED'})).toHaveCount(0)
 await card.getByRole('button',{name:'REJECTED'}).click()
 await expect(card.getByRole('button',{name:'APPROVED'})).toBeVisible()
 await auth('logout')
 }finally{
 await fixture('delete from users where email=$1')
 await db?.end()
 }
})

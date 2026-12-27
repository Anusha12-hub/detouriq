import {test,expect} from '@playwright/test'
import {randomUUID} from 'node:crypto'
test.use({baseURL:process.env.BASE_URL||'http://127.0.0.1:5173',extraHTTPHeaders:{'X-Detour':'1'}})
test('sessions, moderation permissions and expense ownership',async({request:r})=>{
 const path='/api/v1/'
 const data={email:randomUUID()+'@example.org',password:randomUUID()}
 const register=async(body:typeof data)=>expect((await r.post(path+'auth/register',{data:body})).ok()).toBeTruthy()
 await register(data)
 const plan=await r.post(path+'routes/discover',{data:{demo:true,from:'Tirupati',to:'Bengaluru',interests:[],exclude:[],minutes:120,visit:30,km:50,budget:1000,limit:3,departure:new Date().toISOString()}})
 const {calculated}=await plan.json()
 const saved=await r.post(path+'journeys',{data:{title:'Balanced',calculated}})
 const {id}=await saved.json()
 const publish={title:'Balanced',calculated}
 expect((await r.post(path+'shares',{data:publish})).status()).toBe(422)
 const {token}=await (await r.post(path+'shares',{data:{...publish,confirmed:true}})).json()
 const url=path+'journeys/'+id
 expect((await r.post(url+'/expenses',{data:{label:'Food',amount:133.99}})).ok()).toBeTruthy()
 expect((await (await r.get(url+'/expenses')).json())[0].amount).toBe(133.99)
 expect((await r.post(path+'places/'+randomUUID()+'/APPROVED',{data:{}})).status()).toBe(403)
 await r.post(path+'auth/logout',{data:{}})
 expect((await r.get(url)).status()).toBe(401)
 await register({...data,email:randomUUID()+'@example.org'})
 expect(await (await r.get(path+'shares')).json()).toEqual([])
 await r.post(path+'shares/revoke',{data:{token}})
 const snapshot=await (await r.post(path+'shared',{data:{token}})).json()
 expect(Object.keys(snapshot).sort()).toEqual(['cost','demo','distance','duration','from','stops','to'])
 expect((await r.get(url)).status()).toBe(404)
 expect((await r.get(url+'/expenses')).status()).toBe(404)
 expect((await r.post(url+'/start',{data:{revision:0,delay:0,remainingBudget:1000}})).status()).toBe(404)
 expect((await r.post(url+'/expenses',{data:{label:'Denied',amount:1}})).status()).toBe(404)
 await r.post(path+'auth/logout',{data:{}})
 expect((await r.post(path+'auth/login',{data})).ok()).toBeTruthy()
 expect((await r.get(url)).ok()).toBeTruthy()
 await r.post(path+'shares/revoke',{data:{token}})
 expect((await r.post(path+'shared',{data:{token}})).status()).toBe(404)
 expect((await r.delete(url)).ok()).toBeTruthy()
})

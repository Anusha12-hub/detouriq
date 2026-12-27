import {useRef,useState,useEffect} from 'react'
import {Compass,Send,Trash2} from 'lucide-react'
import {create} from 'zustand'
import {Result,api,Pick} from './model'
import {Button} from './Tools'

const suggestions=['Find local food along my route.','Show scenic viewpoints.','Find a quick rest stop.','Discover hidden gems.','Find vegetarian restaurants.','Suggest stops within 30 minutes.','Find family-friendly attractions.','Recommend an indoor attraction if it rains.']
type Filter={category:string,minutes:number,budget:number,km:number}
type Turn={question:string,answer:string,more?:Filter}
const useChat=create<{key:string,turns:Turn[]}>(()=>({key:'',turns:[]}))
function match(data:Result,f:Filter){
 return data.candidates.find(p=>(f.category==='Any'||f.category===p.place.category)&&p.extra<=f.minutes&&p.distance<=f.km&&Math.ceil(p.distance*8)+p.place.allowance<=f.budget)
}
function describe(p:Pick){
 const note=p.place.category==='Indoor'?'Museum candidate. Confirm indoor access and check the forecast. ':p.place.category==='Family'?'Confirm age suitability. ':''
 return p.place.name+' · '+p.place.category.replaceAll('_',' ')+' · '+p.score+'/100. '+note+'Adds '+p.extra+' minutes alone, '+p.distance.toFixed(1)+' km and about ₹'+(Math.ceil(p.distance*8)+p.place.allowance)+'. Check fees and hours before leaving.'
}
function reply(question:string,data:Result):Turn{
 const q=question.toLowerCase().replace(/(\d),(?=\d)/g,'$1'),r=data.request
 const say=(answer:string,more?:Filter)=>({question,answer,more})
 const trip=q.match(/from (.+?) to (.+?)(?: within| under| route|$)/)
 if(trip&&(!r.from.toLowerCase().includes(trip[1])||!r.to.toLowerCase().includes(trip[2])))return say('This preview covers another journey. Set both locations in the planner first.')
 if(/\blate\b|replan/.test(q))return say('Open your active journey in My passport. Enter the delay and select Replan when parked. I have not changed your trip.')
 const category=/vegetarian/.test(q)?'Vegetarian':/indoor|rain/.test(q)?'Indoor':/family/.test(q)?'Family':/rest stop|rest area/.test(q)?'rest_area':/hidden|gem/.test(q)?'Hidden gems':/waterfall/.test(q)?'Waterfalls':/scenic|view/.test(q)?'Scenic':/food|restaurant/.test(q)?'Food':/museum|heritage/.test(q)?'Heritage':/nature/.test(q)?'Nature':'Any'
 const hours=q.match(/(\d+|one|two)\s*(?:additional )?hour/)?.[1]
 const minutes=Math.min(r.minutes,hours?(hours==='one'?1:hours==='two'?2:Number(hours))*60:Number(q.match(/(\d+)\s*min/)?.[1]??r.minutes))
 const budget=Math.min(r.budget,Number(q.match(/(?:₹|rs\.?|inr|budget(?: of)?)\s*(\d+)/)?.[1]??q.match(/(\d+)\s*(?:rupees|inr)/)?.[1]??r.budget))
 const km=Math.min(r.km,Number(q.match(/(\d+)\s*km/)?.[1]??r.km))
 if(category==='Any'&&/budget|₹|rupees|inr/.test(q)){
 const o=data.options.filter(o=>o.cost<=budget&&o.extra<=minutes&&o.distance<=km).sort((a,b)=>b.stops.length-a.stops.length)[0]
 return say(o?o.title+' fits at ₹'+o.cost+' extra and '+o.extra+' extra minutes. Fees may be missing.':'Try increasing your limits.')
 }
 if(category==='Any'&&!/why|recommend|stop|suggest/.test(q))return say('I can filter stops by category, minutes, km and ₹ budget. Check the forecast on live place cards.')
 const f={category,minutes,budget,km}
 if(!r.limit||minutes<r.visit)return say('Allow at least one stop and '+r.visit+' minutes for the visit, plus driving time.')
 const found=match(data,f)
 if(found)return say(describe(found))
 return say((category==='Indoor'?'Check the forecast on live place cards. ':'')+'No matching '+(category==='Any'?'place':category.replaceAll('_',' ')+' stop')+' verified within '+minutes+' min, '+km+' km and ₹'+budget+'. '+(r.demo?'Simulation has a fixed set of places. Try a live journey.':r.locked?.length?'Unlock stops to explore alternatives.':'Try a shorter visit or search for alternative single stops.'),!r.demo&&!r.locked?.length?f:undefined)
}
export default function Companion({data}:{data:Result}){
 const r=data.request,key=JSON.stringify([r.from,r.to,r.fromCoords,r.toCoords,r.departure,r.demo])
 const chat=useChat(),turns=chat.key===key?chat.turns:[]
 const [q,set]=useState(''),[busy,wait]=useState(false)
 const log=useRef<HTMLDivElement>(null)
 useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[chat,busy])
 const append=(turn:Turn)=>useChat.setState({key,turns:[...turns,turn]})
 function ask(question:string){if(question.trim()&&!busy){append(reply(question.trim(),data));set('')}}
 async function more(f:Filter){
 wait(true)
 const question='Search along route · '+f.category
 try{
 const result=await api<Result>('routes/more',{...f,calculated:data.calculated})
 const p=match(result,f)
 append({question,answer:p?'Alternative single stop · '+describe(p):result.notices.length?result.notices.join(' '):'No further verified stops within your limits. Try another category or shorten the visit.'})
 }catch(e){append({question,answer:'Search incomplete. '+(e instanceof Error?e.message:'Reconnect and retry.')})}finally{wait(false)}
 }
 return <details className="card chat"><summary><Compass/> Travel companion <small>Rule-based</small></summary>
 <div className="stack">
 <div className="row">{suggestions.map(s=><button className="chip" key={s} disabled={busy} onClick={()=>ask(s)}>{s}</button>)}</div>
 <div ref={log} role="log" aria-live="polite">{turns.map((t,i)=><div key={i}><p>{t.question}</p><p>{t.answer}</p>
 {t.more&&i===turns.length-1&&<Button loading={busy} onClick={()=>more(t.more!)}>Search along route</Button>}</div>)}
 {busy&&<small>Checking road distances and visit times…</small>}</div>
 <form onSubmit={e=>{e.preventDefault();ask(q)}}>
 <textarea rows={1} aria-label="Ask about this journey" maxLength={400} placeholder="Food within 60 min" value={q} onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();ask(q)}}}/>
 <Button type="submit" aria-label="Send question" disabled={!q.trim()} loading={busy}><Send/></Button></form>
 {turns.length>0&&<Button variant="outline" disabled={busy} onClick={()=>useChat.setState({key,turns:[]})}><Trash2/>Clear conversation</Button>}
 </div></details>
}

import {useState} from 'react'
import {Link} from 'react-router-dom'
import Split from './Split'
import {useQuery,useMutation} from '@tanstack/react-query'
import {Summary,Itinerary} from './Summary'
import {Collection} from './Tools'
import {Account,Trip,api,download} from './model'

type Place={id:string,status:string,gem:{name:string,lat:number,lon:number,story:string}}
type Charge={label:string,amount:number}
function Community({user}:{user?:Account|null}){
 const q=useQuery({queryKey:['places',user?.role],queryFn:()=>api<Place[]>('places')})
 const submit=useMutation({mutationFn:({path,body}:{path:string,body:unknown})=>api(path,body),onSuccess:()=>q.refetch()})
 return <main className="stack"><section className="feature"><div className="kicker">Community stories</div><h2>Hidden gems</h2>
 <p>Share public places that welcome visitors. Keep private and protected locations off the map.</p></section>
 {user?<details><summary>Submit a hidden gem</summary><form className="stack" onSubmit={e=>{
 e.preventDefault()
 const data=Object.fromEntries(new FormData(e.currentTarget))
 submit.mutate({path:'places/submissions',body:{...data,lat:Number(data.lat),lon:Number(data.lon)}},{onSuccess:()=>alert('Submitted for moderation')})
 }}>
 <label>Name<input required name="name" maxLength={100}/></label>
 <div className="row"><label>Latitude<input required type="number" step="any" min="-90" max="90" name="lat"/></label><label>Longitude<input required type="number" step="any" min="-180" max="180" name="lon"/></label></div>
 <label>Story<textarea required name="story" maxLength={1200}/></label><button disabled={submit.isPending}>Submit</button></form></details>:<Link to="/login">Log in to contribute →</Link>}
 {(submit.error||q.error)&&<p role="alert">{(submit.error??q.error)?.message}</p>}
 {q.isPending?'Loading…':q.data?.length===0?<article className="card"><h3>No published stories yet.</h3><p>Approved places will appear here after review.</p></article>:q.data?.map(({gem:g,id,status})=><article className="card" key={id}><h3>{g.name}</h3><p>{g.story}</p><a href={'https://www.openstreetmap.org/?mlat='+g.lat+'&mlon='+g.lon}>View location ↗</a>
 {user&&user.role!=='TRAVELLER'&&<div className="row">{status}{['APPROVED','REJECTED'].filter(s=>s!==status).map(s=><button className="chip" key={s} onClick={()=>submit.mutate({path:'places/'+id+'/'+s,body:{}})}>{s}</button>)}</div>}</article>)}
 </main>
}
function Journey({trip:t,refresh}:{trip:Trip,refresh:()=>Promise<unknown>}){
 const {request:r,option:o}=t.plan
 const path='journeys/'+t.id
 const [delay,late]=useState(0)
 const charges=useQuery({queryKey:[path],queryFn:()=>api<Charge[]>(path+'/expenses')})
 const sum=(charges.data??[]).reduce((a,b)=>a+Math.round(100*b.amount),0)/100
 const act=useMutation({mutationFn:(action:string)=>action==='delete'?api(path,undefined,'DELETE'):api(path+'/'+action,{revision:t.revision,delay,remainingBudget:r.budget}),onSuccess:async()=>{await refresh();late(0)}})
 const add=useMutation({mutationFn:(charge:Charge)=>api(path+'/expenses',charge),onSuccess:()=>charges.refetch()})
 const remaining=o.stops.filter(p=>!t.history.some(e=>e.place.id===p.id))
 return <article className="card stack">
 <div className="kicker">{r.demo?'Simulation':'OSRM'} · {t.state}</div>
 <h3>{r.from} → {r.to}</h3>
 <Summary request={r} option={o}/><Itinerary request={r} option={o}/>
 {t.history.map(e=><p key={e.place.id}>{e.visited?'Visited':'Skipped'} · {e.place.name}</p>)}
 {remaining.length>0&&<b>Next · {remaining.map(p=>p.name).join(' → ')}</b>}
 <fieldset disabled={act.isPending} className="stack">
 {t.state==='SAVED'&&<button onClick={()=>act.mutate('start')}>Start journey</button>}
 {t.state==='ACTIVE'&&<>
 <small>Use only when parked. Replanning starts from the last visited stop or origin and replaces the remaining plan. Enter additional waiting time from now.</small>
 <div className="row">{remaining.length?<><button onClick={()=>act.mutate('visit')}>Mark visited</button><button className="chip" onClick={()=>act.mutate('skip')}>Skip stop</button></>:<button onClick={()=>act.mutate('complete')}>Complete journey</button>}</div>
 <div className="row"><label>Delay (min)<input type="number" min="0" max="1440" value={delay} onChange={e=>late(+e.target.value)}/></label><button className="chip" onClick={()=>act.mutate('replan')}>Replan</button></div></>}
 </fieldset>
 <details><summary>Expenses · ₹{sum} recorded</summary>
 {charges.data?.map((c,i)=><p key={i}>{c.label} · ₹{c.amount}</p>)}
 <form className="row" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);add.mutate({label:String(data.get('label')),amount:Number(data.get('amount'))})}}>
 <label>Expense<input name="label" required maxLength={100}/></label><label>₹<input name="amount" required type="number" step=".01" min=".01"/></label><button disabled={add.isPending}>Record expense</button></form>
 <button className="chip" onClick={()=>download('expenses.csv','Expense,INR\n'+charges.data?.map(c=>'"\''+c.label.replaceAll('"','""')+'",'+c.amount).join('\n'))}>Export CSV</button>
 {sum>0&&<Split paise={Math.round(sum*100)}/>}
 </details>
 {(act.error||add.error||charges.error)&&<p role="alert">{(act.error??add.error??charges.error)?.message}</p>}
 <button className="action danger" onClick={()=>{if(confirm('Delete this trip and expenses?'))act.mutate('delete')}}>Delete journey</button>
 </article>
}
export default function Library({user,gems}:{user?:Account|null,gems:boolean}){
 const q=useQuery({queryKey:['trips',user?.email],queryFn:()=>api<Trip[]>('journeys'),enabled:!!user&&!gems})
 if(gems)return <Community user={user}/>
 if(!user)return <main><section className="feature"><div className="kicker">Travel passport</div><h2>Your journeys in one place.</h2><Link className="btn" to="/login">Log in to view your passport →</Link></section></main>
 const trips=q.data??[]
 return <main className="stack"><div className="kicker">My passport · {user.email}</div><h2>Your travel history</h2>
 {q.error?<p role="alert">{q.error.message}</p>:q.isPending?'Loading…':<>
 <h3>{trips.filter(t=>t.state==='COMPLETE').length} journeys complete · {trips.flatMap(t=>t.history).filter(e=>e.visited).length} visits recorded</h3>
 <small>Self-reported totals include simulated trips.</small>
 <Link to="/plan">Plan a journey →</Link>
 <Collection/>{!trips.length&&<p>Save your first journey to see it here.</p>}
 {trips.map(t=><Journey key={t.id} trip={t} refresh={q.refetch}/>)}</>}
 </main>
}

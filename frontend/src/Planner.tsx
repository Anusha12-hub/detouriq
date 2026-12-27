import {useState,useEffect} from 'react'
import LocationPicker,{Match} from './LocationPicker'
import Companion from './Companion'
import {Favourite,Publish,Button} from './Tools'
import {Summary,Itinerary} from './Summary'
import {Bookmark,MapPinned} from 'lucide-react'
import Weather from './Weather'
import {Link,useNavigate} from 'react-router-dom'
import {useMutation} from '@tanstack/react-query'
import {MapContainer,TileLayer,CircleMarker,Polyline,Popup,useMap} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import {Account,Input,Option,Result,useJourney,api,local,time,download,demoTrip,allowDemo,tiles} from './model'
function Fit({option}:{option:Option}){
 const map=useMap()
 useEffect(()=>{
 const resize=new ResizeObserver(()=>{
 map.invalidateSize({pan:false})
 map.fitBounds(option.road.geometry.map(([x,y])=>[y,x]),{padding:[30,30],animate:false})
 })
 resize.observe(map.getContainer())
 return ()=>resize.disconnect()
 },[option,map])
 return <button className="fit" onClick={()=>map.fitBounds(option.road.geometry.map(([x,y])=>[y,x]),{padding:[30,30],animate:false})}>Recenter</button>
}
function JourneyMap({data,option}:{data:Result,option:Option}){
 const line=(o:Option)=>o.road.geometry.map(([x,y]):[number,number]=>[y,x])
 const points=line(option)
 return <MapContainer className="map" zoomAnimation={false} fadeAnimation={false} center={points[0]} zoom={8}>
 <TileLayer url={tiles} attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'/>
 <Polyline positions={line(data.options[0])} color="#304780" dashArray="7 7" weight={7}/>
 <Polyline positions={points} color="#de662d" weight={4}/>
 {[points[0],points[points.length-1]].map((p,i)=><CircleMarker key={i} center={p} pathOptions={{color:'white',fillColor:'#163d32',fillOpacity:1}}><Popup>{i?data.request.to:data.request.from}</Popup></CircleMarker>)}
 {data.candidates.map(({place:p,score})=>{
 const i=option.stops.findIndex(s=>s.id===p.id)
 return <CircleMarker key={p.id} center={[p.lat,p.lon]} radius={i>=0?10:7} pathOptions={{color:'white',fillColor:i>=0?'#de662d':'#455785',fillOpacity:1}}><Popup>{i>=0?i+1+'. ':''}{p.name} · {score}/100</Popup></CircleMarker>})}
 <Fit option={option}/></MapContainer>
}
export default function Planner({user}:{user?:Account|null}){
 const {input,result,set}=useJourney()
 const [r,edit]=useState(input)
 const [index,choose]=useState(1)
 const nav=useNavigate()
 const [picker,pick]=useState<{key:'from'|'to',map:boolean,auto:boolean}|null>(null)
 const targets={from:'Starting location',to:'Destination'}
 function mode(demo:boolean){
  const next={...r,from:demo?demoTrip.from:'',to:demo?demoTrip.to:'',fromCoords:null,toCoords:null,demo,locked:[],order:null}
  edit(next);set(next);search.reset();save.reset()
 }
 const update=(changes:Partial<Input>)=>edit({...r,...changes})
 const search=useMutation({mutationFn:(request:Input)=>api<Result>('routes/discover',request),onSuccess:d=>{set(d.request,d);edit(d.request);choose(1)}})
 function discover(value:Input){
  if(!value.demo)for(const key of ['from','to'] as const){
   if(!value[key==='from'?'fromCoords':'toCoords']){
    pick({key,map:false,auto:true});return
   }
  }
  search.mutate({...value,order:null})
 }
 function selectLocation(p:Match){
  if(!picker)return
  const {key,auto}=picker
  const next={...r,locked:[],[key]:p.name.slice(0,100),[key==='from'?'fromCoords':'toCoords']:p.lat.toFixed(7)+','+p.lon.toFixed(7)}
  edit(next);pick(null)
  if(auto)discover(next)
 }
 useEffect(()=>{if(location.search==='?discover'){nav('/plan',{replace:true});discover(input)}},[])
 useEffect(()=>{
  if((search.isPending||search.error||search.isSuccess)&&window.matchMedia('(max-width:850px)').matches)
   document.getElementById('route-results')?.scrollIntoView()
 },[search.status])
 const option=result?.options[index]??result?.options[0]
 const save=useMutation({mutationFn:()=>api('journeys',{title:option?.title,calculated:result?.calculated}),onSuccess:()=>nav('/trips')})
 const ids=option?.stops.map(p=>p.id)??[]
 const manual=(order:string[])=>search.mutate({...input,order})
 const locks=input.locked??[]
 const stale=!!result&&r!==input
 return <div className="planner">
 {picker&&<LocationPicker key={picker.key} title={targets[picker.key]} initial={r[picker.key]} map={picker.map} choose={selectLocation} close={()=>pick(null)}/>}
 <form id="preferences" className="stack card" onSubmit={e=>{e.preventDefault();discover(r)}}>
 <fieldset className="stack" disabled={search.isPending}>
 <div className="kicker">Driving · Route planner</div><h2>Your journey</h2>
 <label>Data source<select value={r.demo?'demo':'live'} onChange={e=>mode(e.target.value==='demo')}><option value="live">Live · OpenStreetMap & OSRM</option>{allowDemo&&<option value="demo">Simulation · Tirupati to Bengaluru</option>}</select></label>
 {r.demo?<p className="kicker">Simulation · {r.from} → {r.to}</p>:(['from','to'] as const).map(k=>{
 const coords=k==='from'?'fromCoords':'toCoords'
 return <div key={k} className="placeField">
 <label>{targets[k]}<input required maxLength={100} placeholder="City, landmark or lat, lon" value={r[k]}
 onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();pick({key:k,map:false,auto:false})}}}
 onChange={e=>update({[k]:e.target.value,[coords]:null,locked:[]})}/></label>
 {r[coords]&&<small>{r[coords]}</small>}
 <div className="row"><button type="button" className="chip" aria-label={'Search '+targets[k]} onClick={()=>pick({key:k,map:false,auto:false})}>Search</button>
 <button type="button" className="chip" aria-label={'Map for '+targets[k]} onClick={()=>pick({key:k,map:true,auto:false})}>Map or GPS</button></div></div>})}
 {!!r.locked?.length&&<button type="button" className="chip" onClick={()=>update({locked:[]})}>Clear locks ({r.locked.length})</button>}
 <label>Departure (device time)<input required type="datetime-local" value={local(r.departure)} onChange={e=>e.target.value&&update({departure:new Date(e.target.value).toISOString()})}/></label>
 <label>Arrive by (device time, optional)<input type="datetime-local" value={r.deadline?local(r.deadline):''} onChange={e=>update({deadline:e.target.value?new Date(e.target.value).toISOString():null})}/></label>
 <div className="grid grid-cols-2 gap-3">
 {([['minutes','Extra minutes',1440],['budget','Extra budget ₹',10000000],['km','Extra km',2000],['limit','Max stops',5],['visit','Minutes per visit',240]] as const).map(([k,label,max])=><label key={k}>{label}<input required type="number" min={k==='visit'?1:0} max={max} value={r[k]} onChange={e=>update({[k]:+e.target.value})}/></label>)}</div>
 <b>Interests</b><div className="row">{['Nature','Heritage','Food','Scenic','Waterfalls','Mountains','Beaches','Worship','Wildlife','Adventure','Accommodation','Hidden gems','rest_area','fuel','charging_station','pharmacy','hospital','parking','toilets'].map(i=><button key={i} type="button" className={r.interests.includes(i)?'chip on':'chip'} aria-pressed={r.interests.includes(i)} onClick={()=>update({interests:r.interests.includes(i)?r.interests.filter(x=>x!==i):[...r.interests,i]})}>{i.replace('_',' ')}</button>)}</div>
 <label><input type="checkbox" checked={r.accessible} onChange={e=>update({accessible:e.target.checked})}/> Only places marked wheelchair accessible</label>
 <button disabled={search.isPending}>{search.isPending?'Finding a route…':'Discover route'}</button>
 </fieldset>
 <small>Live mode sends your locations to Nominatim, OSRM and Overpass on submit.</small>
 </form>
 <section id="route-results" className="stack" aria-busy={search.isPending}>
 {(result||search.error)&&<a className="backFilters" href="#preferences">↑ Edit journey preferences</a>}
 {search.error&&<article role="alert">{search.error.message}<div className="row"><button onClick={()=>search.mutate(search.variables!)}>Retry</button>{allowDemo&&!r.demo&&<button className="chip" onClick={()=>mode(true)}>Switch to simulation</button>}</div></article>}
 {stale&&!search.isPending&&<p role="status" className="card">Preferences changed. Select Discover route to update this preview.</p>}
 {search.isPending?<article className="card">Checking drives and stops against your limits…</article>:result&&option?<>
 <div className="row"><b>{input.demo?'SIMULATED · schematic lines':'Live route · OpenStreetMap & OSRM · up to 15 min old'}</b><small>{new Date(result.calculated).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}</small></div>
 <h2>{input.from} → {input.to}</h2>
 {result.notices?.map(n=><p key={n} role="status" className="card">{n}</p>)}
 <div className="row">{result.options.map((o,i)=><button className={option===o?'chip on':'chip'} key={o.title} onClick={()=>choose(i)}>{o.title} · {time(o.duration)} · ₹{o.cost}</button>)}</div>
 <JourneyMap data={result} option={option}/>
 <small>Orange selected · Blue dashed direct · Verify road conditions before travel.</small>
 <article className="card stack">
 <Summary request={input} option={option}/>
 {!ids.length&&<section className="inset stack"><h3>Make the journey yours</h3>
 <p>You're currently taking the direct route. Discover interesting stops and experiences along the way.</p>
 {!result.candidates.length&&<p>{!input.limit?'Max stops is set to zero.':input.minutes<input.visit?'Your time allowance is shorter than one visit.':input.budget===0?'Your budget allows no extra driving cost.':'No stops verified within your limits and access preferences. Check route notices or shorten visits.'}</p>}
 <div className="row"><a className="btn" href="#places">Discover stopovers</a>
 <Button variant="outline" onClick={()=>{const el=document.querySelector<HTMLDetailsElement>('.chat')!;el.open=true;el.scrollIntoView()}}>Explore nearby attractions</Button>
 <a href="#preferences">Adjust journey preferences</a></div></section>}
 {option.stops.map((p,i)=><div className="row" key={p.id}><b>{i+1}. {p.name}</b>{i>0&&<button disabled={stale} className="chip" onClick={()=>{const next=[...ids];next.splice(i,1);next.splice(i-1,0,p.id);manual(next)}}>Move up</button>}<button className="chip" disabled={stale} onClick={()=>search.mutate({...input,order:ids,locked:locks.includes(p.id)?locks.filter(x=>x!==p.id):[...locks,p.id]})}>{locks.includes(p.id)?'Unlock':'Lock'}</button><button disabled={stale||locks.includes(p.id)} className="chip" onClick={()=>manual(ids.filter(id=>id!==p.id))}>Remove</button></div>)}
 <div className="row actions">{user?<Button loading={save.isPending} disabled={stale||locks.some(id=>!ids.includes(id))} onClick={()=>save.mutate()}><Bookmark/>Save journey</Button>:<Link className="btn" to="/login">Log in to save</Link>}
 <Itinerary request={input} option={option}/>
 <Publish key={result.calculated+option.title} data={result} option={option} user={!!user}/></div>
 <details><summary>Advanced data export</summary><button className="chip" onClick={()=>download('itinerary.json',JSON.stringify({input,option},null,2))}>Export JSON</button></details>
 {save.error&&<p role="alert">{save.error.message}</p>}</article>
 <Companion key={result.calculated} data={result}/>
 <h3 id="places">Along the way</h3>
 {!result.candidates.length?<a href="#preferences">No compatible stops found. Adjust your limits →</a>:<small>Each estimate compares one visit with the direct drive. Adding a stop checks the whole journey.</small>}
 <div className="places">{result.candidates.map(({place:p,score,extra,distance,matches})=><article className="card stack place" key={p.id}>
 <div className="row"><span className="kicker"><MapPinned/>{p.category.replaceAll('_',' ')}</span><Favourite user={!!user} place={p} calculated={result.calculated}/></div>
 <h3>{p.name}</h3>
 <p><b>{score}/100</b> · Detour Worthiness Score</p>
 <small>{matches?'Interest match':'Outside your interests'} · {input.demo?'Simulation':'Fees unknown'}</small>
 <div className="facts"><span>+{Math.max(0,extra-input.visit)} min drive</span><span>+{distance.toFixed(1)} km</span><span>{input.visit} min visit</span><span>Est. ₹{Math.ceil(distance*8)+p.allowance}</span></div>
 <Button disabled={stale||ids.includes(p.id)||ids.length>=input.limit} onClick={()=>manual([...ids,p.id])}>{ids.includes(p.id)?'In journey':ids.length>=input.limit?'Stop limit reached':'Add to journey'}</Button>
 <details><summary>View details</summary>{p.lat}, {p.lon} · Hours {p.hours??'unknown'} · Wheelchair access {p.access??'unknown'} · Fees unknown. {input.demo?'Simulated allowance ₹'+p.allowance:p.id.startsWith('gem-')?<Link to="/gems">Approved community submission</Link>:<a href={'https://www.openstreetmap.org/node/'+p.id}>OpenStreetMap source ↗</a>}</details>
 {!input.demo&&<Weather place={p} departure={input.departure}/>}
 </article>)}</div></>:<div className="feature"><h2>Where will you stop?</h2>Choose your limits to compare possible detours.</div>}
 </section></div>
}

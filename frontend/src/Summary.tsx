import tz from 'tz-lookup'
import {Clock,Route,Flag,Car,Coffee,Milestone,Wallet,MapPin,Download} from 'lucide-react'
import {useMutation} from '@tanstack/react-query'
import {Input,Option,time} from './model'
import {Button} from './Tools'

type Plan={request:Input,option:Option}
function dateAt(iso:string,[lon,lat]:number[]){
 const zone=tz(lat,lon)
 return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true,timeZone:zone}).format(new Date(iso)).replace(' at ',', ').replace(/am|pm/i,s=>s.toUpperCase())+' · '+zone.replaceAll('_',' ')
}
export function figures(r:Input,o:Option){
 const visits=o.stops.length*r.visit
 const line=o.road.geometry
 return {arrival:dateAt(o.arrival,line[line.length-1]),departure:dateAt(r.departure,line[0]),visits,
 drive:Math.ceil(o.road.total.minutes),drivingCost:Math.ceil(o.distance*8),extra:Math.max(0,o.extra-visits)}
}
export function Summary({request:r,option:o}:Plan){
 const f=figures(r,o)
 const stats=[
 [Clock,time(o.duration),'Total journey'],[Route,o.road.total.km.toFixed(1)+' km','Total distance'],
 [Flag,f.arrival.split(' · ')[0],'Estimated arrival'],[MapPin,o.stops.length,'Selected stops'],
 [Car,f.extra+' min','Extra driving'],[Coffee,f.visits+' min','Time at stops'],
 [Milestone,o.distance.toFixed(1)+' km','Extra distance'],[Wallet,'₹'+f.drivingCost,'Est. extra driving cost']
 ] as const
 return <section className="summary stack"><div className="kicker">Journey at a glance</div>
 <div className="stats">{stats.map(([Icon,value,label])=><div key={label}><Icon aria-hidden/><b>{value}</b><small>{label}</small></div>)}</div>
 <b>{time(f.drive)} driving · {f.visits} min visiting{r.delay?' · '+r.delay+' min delay':''} · ₹{o.cost} estimated extra</b>
 <small>Arrival in {f.arrival.split(' · ')[1]} time. ₹8 per extra km {r.demo?'plus simulated visit allowances':'excluding meals, tolls and entry fees'}. Check hours and availability.</small></section>
}
export function Itinerary({request,option}:Plan){
 const pdf=useMutation({mutationFn:async()=>{await (await import('./itinerary')).generate(request,option,figures(request,option))}})
 return <><Button variant="outline" loading={pdf.isPending} onClick={()=>pdf.mutate()}><Download/>Download itinerary</Button>{pdf.error&&<p role="alert">Download failed. Check your connection and retry.</p>}</>
}

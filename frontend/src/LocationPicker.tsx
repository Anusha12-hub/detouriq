import {tiles} from './model'
import {useEffect,useRef,useState} from 'react'
import {MapContainer,TileLayer,useMapEvents,CircleMarker} from 'react-leaflet'
import {api} from './model'
import {Search,X,LocateFixed} from 'lucide-react'

export type Match={name:string,city:string,state:string,country:string,type:string,lat:number,lon:number}
type Props={title:string,initial:string,map:boolean,choose:(p:Match)=>void,close:()=>void}
let recent:Match[]=[]
function pin(lat:number,lon:number):Match{
 return {name:lat.toFixed(6)+', '+lon.toFixed(6),lat,lon,city:'',state:'',country:'',type:'coordinates'}
}
function MapClick({select}:{select:(p:Match)=>void}){
 useMapEvents({click:e=>select(pin(e.latlng.lat,e.latlng.wrap().lng))})
 return null
}
export default function LocationPicker({title,initial,map,choose,close}:Props){
 const dialog=useRef<HTMLDialogElement>(null)
 const [query,edit]=useState(initial)
 const [geo,showMap]=useState(map)
 const [found,results]=useState<Match[]|null>(null)
 const [selected,select]=useState<Match>()
 const [error,report]=useState('')
 const [loading,busy]=useState(false)
 const request=useRef<AbortController|null>(null)
 const cancel=()=>{request.current?.abort();request.current=null;busy(false)}
 const begin=()=>{
  cancel();report('');results(null);select(undefined);busy(true)
  const controller=new AbortController()
  request.current=controller
  return controller.signal
 }
 async function search(){
  if(!query.trim()||loading)return
  const signal=begin()
  showMap(false)
  try{
   const rows=await api<Match[]>('locations/search',{query:query.trim()},'POST',signal)
   if(!signal.aborted)results([...rows].sort((a,b)=>Number(b.type==='city')-Number(a.type==='city')))
  }catch(e){if(!signal.aborted)report(e instanceof Error?e.message:'Search unavailable. Try again.')}
  finally{if(!signal.aborted)busy(false)}
 }
 function here(){
  if(!navigator.geolocation){report('Location unavailable. Search by name or use the map.');return}
  const signal=begin()
  navigator.geolocation.getCurrentPosition(p=>{
   if(signal.aborted)return
   busy(false);showMap(true);select(pin(p.coords.latitude,p.coords.longitude))
  },()=>{if(!signal.aborted){busy(false);report('Location access unavailable. Choose a point manually.')}},{timeout:10000})
 }
 function accept(p:Match){
  if(p.type!=='coordinates')recent=[p,...recent.filter(v=>v.lat!==p.lat||v.lon!==p.lon)].slice(0,5)
  choose(p)
 }
 useEffect(()=>{
  const el=dialog.current!
  el.showModal()
  if(initial&&!map)void search()
  return ()=>{request.current?.abort();el.close()}
 },[])
 const rows=found??(!query?recent:[])
 return <dialog className="locationPicker" ref={dialog} onCancel={close} aria-label={'Choose '+title}>
 <div className="stack"><div className="row"><h3>{title}</h3><button className="chip" aria-label="Close search" onClick={close}><X size={18}/></button></div>
 <form className="row" onSubmit={e=>{e.preventDefault();void search()}}>
 <input aria-label="Location query" placeholder="City, landmark, address or lat, lon" autoFocus required maxLength={100} value={query}
 onChange={e=>{cancel();edit(e.target.value);results(null);report('');showMap(false)}}/>
 <button disabled={loading||!query.trim()}><Search size={17}/> Search</button></form>
 <div className="row"><button className="chip" onClick={()=>{cancel();report('');showMap(!geo)}}>{geo?'Show list':'Pick on map'}</button>
 <button className="chip" onClick={here}><LocateFixed size={16}/> Use my location</button></div>
 {loading&&<p role="status">Locating… <button className="chip" onClick={cancel}>Cancel</button></p>}
 {error&&<p role="alert">{error} Retry Search, choose a map point, or change the location.</p>}
 {geo?<><small>Zoom in and tap a point. Confirm before using it for routing.</small>
 <MapContainer className="pinMap" zoomAnimation={false} fadeAnimation={false} key={selected?.name??'world'} center={selected?[selected.lat,selected.lon]:[20,0]} zoom={selected?13:2}>
 <TileLayer url={tiles} attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'/>
 <MapClick select={select}/>{selected&&<CircleMarker center={[selected.lat,selected.lon]}/>}</MapContainer>
 {selected&&<button onClick={()=>accept(selected)}>Use {selected.name}</button>}</>:<>
 {found?.length===0&&<p role="status">No matches. Include a district or country, or choose on the map.</p>}
 {!found&&rows.length>0&&<div className="kicker">Recent selections</div>}
 {rows.map(p=><button key={p.lat+','+p.lon} className="match" onClick={()=>accept(p)}>
 <b>{p.name}</b><small>{[p.city,p.state,p.country].filter(Boolean).join(' · ')}</small>
 <small>{p.type} · {p.lat.toFixed(5)}, {p.lon.toFixed(5)}</small></button>)}
 {!found&&recent.length>0&&<button className="chip" onClick={()=>{recent=[];results(null);edit('');showMap(false);report('Recent selections cleared.')}}>Clear recent selections</button>}
 </>}
 <small>Names are sent to Nominatim on search. © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></small>
 </div></dialog>
}

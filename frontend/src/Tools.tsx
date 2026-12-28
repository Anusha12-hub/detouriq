import {ButtonHTMLAttributes,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query'
import {LoaderCircle,Share2,Copy,Heart} from 'lucide-react'
import {api,time,Result,Option,Point} from './model'

type Props=ButtonHTMLAttributes<HTMLButtonElement>&{variant?:'primary'|'secondary'|'outline'|'icon'|'danger',loading?:boolean}
export function Button({variant='primary',loading,children,disabled,...props}:Props){
 return <button type="button" {...props} className={'action '+variant} aria-busy={!!loading} disabled={loading||disabled}>
 {loading?<LoaderCircle className="animate-spin"/>:children}</button>
}
type Snapshot={from:string,to:string,stops:string[],duration:number,distance:number,cost:number,demo:boolean}
type Share={token:string,snapshot:string}
function LinkControls({token,done}:{token:string,done:()=>void}){
 const url=location.origin+'/shared#'+token
 const [status,set]=useState('')
 const revoke=useMutation({mutationFn:()=>api('shares/revoke',{token}),onSuccess:done})
 return <div className="stack">
 <label>Anyone with this link can view the summary<input readOnly onFocus={e=>e.target.select()} value={url}/></label>
 <div className="row">
 <Button onClick={async()=>{try{await navigator.clipboard.writeText(url);set('Copied')}catch{set('Select the link above to copy it manually.')}}}><Copy/>Copy link</Button>
 {typeof navigator.share==='function'&&<Button variant="outline" onClick={()=>navigator.share({title:'DetourIQ',url}).catch(()=>set('Sharing cancelled.'))}>Share on device</Button>}
 <a href={'https://wa.me/?text='+encodeURIComponent(url)} target="_blank" rel="noreferrer">WhatsApp ↗</a>
 <Button variant="danger" loading={revoke.isPending} onClick={()=>revoke.mutate()}>Revoke link</Button></div>
 <small role="status">{revoke.error?.message||status}</small></div>
}
export function Publish({data,option,user}:{data:Result,option:Option,user:boolean}){
 const [open,toggle]=useState(false)
 const publish=useMutation({mutationFn:()=>api<{token:string}>('shares',{title:option.title,calculated:data.calculated,confirmed:true})})
 return <><Button variant="secondary" aria-expanded={open} onClick={()=>toggle(!open)}><Share2/>Share journey</Button>
 {open&&<div className="inset stack">{!user?<Link to="/login">Log in to create a public link →</Link>:publish.data?
 <LinkControls token={publish.data.token} done={publish.reset}/>:<>
 <b>Publish a snapshot of this route?</b>
 <p>Anyone with the link can see both location labels (including any addresses or coordinates), stop names, duration, distance and extra cost. Links stay active until revoked in My passport.</p>
 <Button loading={publish.isPending} onClick={()=>publish.mutate()}>Create public link</Button>{publish.error&&<p role="alert">{publish.error.message}</p>}</>}</div>}</>
}
export function Shared(){
 const token=useLocation().hash.slice(1)
 const valid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token)
 const {data:d,error}=useQuery({queryKey:['shared',token],enabled:valid,queryFn:()=>api<Snapshot>('shared',{token}),gcTime:0})
 return <main className="narrow stack">{!valid||error?<p role="alert">This journey link is unavailable. Check the address or ask the traveller for a new link.</p>:!d?'Opening journey…':<article className="card stack">
 <div className="kicker">Shared journey · {d.demo?'Simulation':'Live route snapshot'}</div>
 <h2>{d.from} → {d.to}</h2>
 <b>{time(d.duration)} · {d.distance.toFixed(1)} km · ₹{d.cost} estimated extra</b>
 {d.stops.length?d.stops.map((name,i)=><p key={i}>{i+1}. {name}</p>):'Direct drive'}
 <small>Check current hours, fees and road conditions. {d.demo?'':'© OpenStreetMap contributors · OSRM'}</small>
 </article>}<Link to="/plan">Plan your own journey →</Link></main>
}
function useFavourites(enabled:boolean){
 return useQuery({queryKey:['favourites'],enabled,queryFn:()=>api<{id:string,name:string}[]>('favourites')})
}
export function Favourite({place,calculated,user}:{place:Point,calculated:string,user:boolean}){
 const q=useFavourites(user)
 const saved=q.data?.some(x=>x.id===place.id)
 const mark=useMutation({mutationFn:()=>saved?api('favourites/'+encodeURIComponent(place.id),undefined,'DELETE'):api('favourites',{id:place.id,calculated}),onSuccess:()=>q.refetch()})
 return user?<><Button variant="icon" aria-label={saved?'Remove from favourites':'Save to favourites'} aria-pressed={!!saved} disabled={!q.data} loading={mark.isPending} onClick={()=>mark.mutate()}><Heart fill={saved?'currentColor':'none'}/></Button>{(mark.error||q.error)&&<small role="alert">Could not update favourites. Please retry.</small>}</>:<Link className="action icon" to="/login" aria-label="Log in to save to favourites"><Heart/></Link>
}
export function Collection(){
 const links=useQuery({queryKey:['shares'],queryFn:()=>api<Share[]>('shares')})
 const favourites=useFavourites(true)
 const client=useQueryClient()
 const remove=useMutation({mutationFn:(id:string)=>api('favourites/'+encodeURIComponent(id),undefined,'DELETE'),onSuccess:()=>client.invalidateQueries({queryKey:['favourites']})})
 return <div className="card">
 <details><summary>Favourite places ({favourites.data?.length??0})</summary>
 {favourites.data?.map(p=><div className="row" key={p.id}>{p.name}<Button variant="danger" disabled={remove.isPending} onClick={()=>remove.mutate(p.id)}>Remove favourite</Button></div>)}
 {!favourites.data?.length&&'Tap the heart beside a place to keep it here.'}</details>
 <details><summary>Public links ({links.data?.length??0})</summary>
 {!links.data?.length&&'Your journeys are private by default.'}
 {links.data?.map(l=>{const d:Snapshot=JSON.parse(l.snapshot);return <section key={l.token}><b>{d.from} → {d.to} · {time(d.duration)}</b><LinkControls token={l.token} done={()=>links.refetch()}/></section>})}</details>
 {(links.error||favourites.error||remove.error)&&<p role="alert">Could not refresh your collection. Reload to try again.</p>}</div>
}

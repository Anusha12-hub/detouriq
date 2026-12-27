import React,{lazy,Suspense,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Link,Routes,Route,useLocation,useNavigate} from 'react-router-dom'
import {QueryClient,QueryClientProvider,useMutation,useQuery} from '@tanstack/react-query'
import {ArrowRight,CalendarDays,Car,Clock3,MapPin,Menu,Navigation,Compass,Moon} from 'lucide-react'
import {useForm} from 'react-hook-form'
import {z} from 'zod'
import {api,useJourney,local,Account,defaults,demoTrip,allowDemo} from './model'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-800.css'
import '@fontsource/playfair-display/latin-600.css'
import '@fontsource/playfair-display/latin-500-italic.css'
import './style.css'
import './ui.css'
import {Shared} from './Tools'

const Planner=lazy(()=>import('./Planner'))
const Library=lazy(()=>import('./Library'))
const queries=new QueryClient({defaultOptions:{queries:{retry:false}}})
if(import.meta.env.PROD&&'serviceWorker' in navigator)void navigator.serviceWorker.register('/sw.js')
function Network(){
 const [online,change]=useState(navigator.onLine)
 React.useEffect(()=>{
 const update=()=>change(navigator.onLine)
 window.addEventListener('online',update)
 window.addEventListener('offline',update)
 return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}
 },[])
 return online?null:<p role="alert">Offline · Information may be outdated. Reconnect to plan or save.</p>
}
function App(){
 const [open,toggle]=useState(false)
 const location=useLocation()
 const home=location.pathname==='/'
 const {data}=useQuery({queryKey:['me'],queryFn:()=>api<{account:Account|null}>('me')})
 const user=data?.account
 return <>
 <header className={home?'over':''}><Link className="brand" to="/"><img src="/mark.svg" width="40" alt=""/>Detour<span>IQ</span></Link>
 <nav className={open?'open':''} onClick={()=>toggle(false)}>
 <Link to="/plan">Plan a journey</Link><Link to="/gems">Hidden gems</Link><a href="/#how">How it works</a>
 {user?<><Link to="/trips">My passport</Link><button onClick={async()=>{await api('auth/logout',{});window.location.assign('/')}}>Log out</button></>:<><Link className="login" to="/login">Log in</Link><Link className="btn" to="/register">Sign up</Link></>}
 </nav><button aria-label="Toggle theme" className="icon" onClick={()=>document.documentElement.classList.toggle('dark')}><Moon size={18}/></button>
 <button aria-label="Menu" aria-expanded={open} className="icon menu" onClick={()=>toggle(!open)}><Menu/></button></header>
 <Network/><Suspense fallback={<main>Loading your travel tools…</main>}><Routes><Route path="/shared" element={<Shared/>}/>
 <Route path="/" element={<Home/>}/><Route path="/plan" element={<Planner user={user}/>}/>
 {['/login','/register'].map(p=><Route key={p} path={p} element={<Auth register={p==='/register'}/>}/>)}
 {['/trips','/gems'].map(p=><Route key={p} path={p} element={<Library user={user} gems={p==='/gems'}/>}/>)}
 <Route path="*" element={<main><section className="feature stack"><div className="kicker">404 · Trail ends here</div><h1>Off the map</h1><Link to="/">Return home →</Link></section></main>}/>
 </Routes></Suspense></>
}
function Home(){
 const navigate=useNavigate()
 const set=useJourney(s=>s.set)
 const demo=()=>{set(demoTrip);navigate('/plan?discover')}
 return <>
 <section className="hero">
 <div className="copy"><div className="kicker"><span/> Make every mile meaningful</div>
 <h1>The best stories<br/>happen <em>along the way.</em></h1>
 <p>Discover hidden gems, unforgettable experiences and smarter routes between where you are and where you're going.</p></div>
 <svg className="trail" viewBox="0 0 400 400" aria-hidden><path d="M24 365C-15 287 236 319 219 248S73 236 91 170 335 173 318 51" stroke="white" strokeWidth="2" fill="none" strokeDasharray="6 7"/><circle cx="24" cy="365" r="7" stroke="white" strokeWidth="3" fill="#e78449"/><circle cx="91" cy="170" r="6" fill="white"/><image href="/mark.svg" x="294" y="9" width="48" height="48"/></svg>
 <form className="search" onSubmit={e=>{
 e.preventDefault();const f=new FormData(e.currentTarget)
 const from=String(f.get('from')).trim(),to=String(f.get('to')).trim()
 set({...defaults,from,to,departure:new Date(String(f.get('date'))+'T09:00').toISOString(),minutes:Number(f.get('extra')),demo:false})
 navigate('/plan?discover')
 }}>
 <label><span><Navigation/> Starting location</span><input name="from" required maxLength={100} placeholder="City or address"/></label>
 <label><span><MapPin/> Destination</span><input name="to" required maxLength={100} placeholder="Where to?"/></label>
 <label><span><CalendarDays/> Departure</span><input type="date" name="date" required defaultValue={local(defaults.departure).slice(0,10)}/></label>
 <label><span><Clock3/> Extra time</span><select name="extra" defaultValue="120">{[30,60,90,120,180,240].map(m=><option key={m} value={m}>{m%60?m+' minutes':m/60+' hr'}</option>)}</select></label>
 <button>Explore my route <ArrowRight/></button>
 <small><Car size={16}/> Live driving routes · <Link to="/plan">Pick on map</Link>{allowDemo&&<button type="button" className="demoLink" onClick={demo}>Try Tirupati → Bengaluru demo</button>}</small>
 </form></section>
 <main id="how"><div className="kicker"><Compass/> How DetourIQ works</div><h2>One drive, more to discover.</h2>
 <div className="columns">{[['Trace your route','Start with a direct drive. Choose a departure, time allowance and spending limit.'],['Find a detour','Compare places near your route by interest and the minutes each visit adds.'],['Make it yours','Reorder your stops, save the drive and adjust when a visit runs long.']].map(([title,body],i)=><article key={title}><b>0{i+1}</b><h3>{title}</h3>{body}</article>)}</div>
 {allowDemo&&<section className="feature"><div className="kicker">Featured simulation · South India</div><h2>Tirupati to Bengaluru</h2><button className="btn" onClick={demo}>Open simulation →</button></section>}
 <h2>Before you travel</h2>
 <details><summary>What does the worthiness score mean?</summary>Interest match contributes up to 30 points and time efficiency up to 25. Other factors receive a neutral 22.5 out of 45 while information is missing.</details>
 <details><summary>How accurate are costs?</summary>We allow ₹8 per extra kilometre. Live estimates exclude fees, meals and tolls. Verify hours, access and conditions independently.</details>
 <details><summary>Privacy and data sources</summary>Live searches send locations to Nominatim, OSRM and Overpass. Saved itineraries stay in your account until deleted. Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Illustrative landscapes from Unsplash.</details>
 <footer>DetourIQ · Make every mile meaningful. <Link to="/gems">Community stories ↗</Link></footer></main></>
}
function Auth({register:signup}:{register:boolean}){
 const {register,handleSubmit}=useForm<{email:string,password:string}>()
 const nav=useNavigate()
 const action=useMutation({mutationFn:async(fields:{email:string,password:string})=>{
 if(!z.string().email().safeParse(fields.email).success||fields.password.length<10)throw Error('Enter a valid email and at least 10 password characters.')
 await api(signup?'auth/register':'auth/login',fields)
 await queries.invalidateQueries({queryKey:['me']});nav(useJourney.getState().result?'/plan':'/trips')
 }})
 return <main className="narrow"><form className="card stack" onSubmit={handleSubmit(d=>action.mutate(d))}><div className="kicker"><Compass/> Your travel passport</div><h2>{signup?'Create an account':'Welcome back'}</h2>
 <label>Email<input type="email" required {...register('email')}/></label><label>Password<input required type="password" minLength={10} maxLength={72} {...register('password')}/></label>
 <small>Use at least 10 characters.</small><button disabled={action.isPending}>{signup?'Register':'Log in'}</button>
 {action.error&&<p role="alert">{action.error.message}</p>}
 <Link to={signup?'/login':'/register'}>{signup?'Already registered? Log in':'Create an account'}</Link></form></main>
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={queries}><BrowserRouter><App/></BrowserRouter></QueryClientProvider>)

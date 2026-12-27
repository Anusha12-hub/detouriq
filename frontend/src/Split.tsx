import {useState} from 'react'

// Work in integer paise. Hand out leftover paise in participant order.
export default function Split({paise}:{paise:number}){
 const [count,setCount]=useState(2)
 const [custom,setCustom]=useState(false)
 const [amounts,edit]=useState<string[]>([])
 const shares=Array.from({length:count},(_,i)=>custom?Math.round(Number(amounts[i]||0)*100):Math.floor(paise/count)+(i<paise%count?1:0))
 const remainder=paise-shares.reduce((a,b)=>a+b,0)
 const valid=shares.every((s,i)=>s>=0&&(!custom||/^\d+(\.\d{1,2})?$/.test(amounts[i]||'')))&&remainder===0
 return <section className="stack card">
 <h3>Split recorded expenses</h3>
 <div className="row">
 <label>Travellers<select value={count} onChange={e=>setCount(+e.target.value)}>{Array.from({length:19},(_,i)=><option key={i}>{i+2}</option>)}</select></label>
 <label>Method<select value={custom?'custom':'equal'} onChange={e=>setCustom(e.target.value==='custom')}><option value="equal">Equal</option><option value="custom">Custom</option></select></label>
 </div>
 <div className="row">{shares.map((s,i)=>custom?<label key={i}>Person {i+1} ₹<input type="number" min="0" step=".01" value={amounts[i]??''} onChange={e=>{const next=[...amounts];next[i]=e.target.value;edit(next)}}/></label>:<span key={i}>Person {i+1} · ₹{(s/100).toFixed(2)}</span>)}</div>
 <small aria-live="polite">{valid?'Allocated ₹'+(paise/100).toFixed(2):'Enter valid shares. Difference ₹'+(remainder/100).toFixed(2)} · Calculation only, shares are not saved.</small>
 </section>
}

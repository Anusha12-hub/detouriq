import {useQuery} from '@tanstack/react-query'
import {Point} from './model'
import {z} from 'zod'

const values=z.array(z.number().nullable())
const forecast=z.object({timezone:z.string(),daily:z.object({
 time:z.array(z.string()),sunrise:z.array(z.string()),sunset:z.array(z.string()),
 temperature_2m_max:values,precipitation_probability_max:values,wind_speed_10m_max:values
})})
export default function Weather({place,departure}:{place:Point,departure:string}){
 const q=useQuery({queryKey:['weather',place.lat,place.lon,departure],enabled:false,retry:false,queryFn:async()=>{
 const params=new URLSearchParams({latitude:String(place.lat),longitude:String(place.lon),timezone:'auto',forecast_days:'7',daily:'temperature_2m_max,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset'})
 const res=await fetch((import.meta.env.VITE_WEATHER_URL||'https://api.open-meteo.com/v1/forecast')+'?'+params,{signal:AbortSignal.timeout(9000)})
 if(!res.ok)throw Error('Forecast service unavailable.')
 const {daily,timezone}=forecast.parse(await res.json())
 const date=new Intl.DateTimeFormat('sv-SE',{timeZone:timezone}).format(new Date(departure))
 const i=daily.time.indexOf(date)
 if(i<0)throw Error('Outside the seven-day forecast window.')
 return {date,timezone,high:daily.temperature_2m_max[i],rain:daily.precipitation_probability_max[i],wind:daily.wind_speed_10m_max[i],rise:daily.sunrise[i].slice(11),set:daily.sunset[i].slice(11)}
 }})
 const d=q.data
 return <div>
 <button disabled={q.isFetching} className="chip" onClick={()=>q.refetch()}>{q.isFetching?'Checking forecast…':'Check forecast'}</button>
 <small> Sends stop coordinates to <a href="https://open-meteo.com/">Open-Meteo</a> · departure day</small>
 {q.error?<p>Forecast unavailable. Check your connection and seven-day forecast window.</p>:d&&<p>{d.date} · {d.timezone} · High {d.high??'—'} °C · Peak rain chance {d.rain??'—'}% · Max wind {d.wind??'—'} km/h · Sunrise {d.rise} · Sunset {d.set}. {d.rain!==null&&d.rain>=60?'Consider indoor alternatives. ':''}Conditions and visibility may change.</p>}
 </div>
}

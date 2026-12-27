// Optional, user-initiated public smoke test. Run once at a time.
const api='http://localhost:5173/api/v1/'
async function post(path,payload){
 const response=await fetch(api+path,{method:'POST',headers:{'content-type':'application/json','X-Detour':'1'},body:JSON.stringify(payload)})
 const data=await response.json()
 if(!response.ok)throw Error(data.detail||response.statusText)
 return data
}
async function main(){
 const names=['Paris, France','Lyon, France']
 const coords=[]
 for(const query of names){
  const started=Date.now()
  const hits=await post('locations/search',{query})
  const city=hits.find(p=>p.type==='city'&&p.country==='France')||hits[0]
  if(!city)throw Error('Location unavailable')
  console.log(city.name,city.lat,city.lon,Date.now()-started,'ms')
  coords.push(city.lat+','+city.lon)
 }
 const trip=await post('routes/discover',{from:names[0],to:names[1],fromCoords:coords[0],toCoords:coords[1],demo:false,departure:new Date().toISOString(),minutes:120,budget:1000,km:80,limit:3,interests:['Nature','Heritage','Food'],visit:30,exclude:[]})
 console.log(trip.notices,trip.elapsedMs,trip.candidates.length,'candidates')
 for(const o of trip.options) console.log(o.title,o.road.total.km,o.duration,o.extra,o.cost,o.stops.length)
 if(trip.request.demo||trip.options[0].road.total.km<=450||trip.options.some(o=>o.extra>120||o.cost>1000))throw Error('Long route validation failed')
}
main().catch(e=>{console.error(e.message);process.exitCode=1})

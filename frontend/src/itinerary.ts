import {jsPDF} from 'jspdf'
import {Input,Option,time} from './model'
import type {figures} from './Summary'

export async function generate(r:Input,o:Option,f:ReturnType<typeof figures>){
 await document.fonts.ready
 const pdf=new jsPDF()
 const canvas=document.createElement('canvas')
 canvas.width=1600;canvas.height=2262
 const c=canvas.getContext('2d')!
 c.scale(2,2)
 const ink='#163d32',rust='#a6431a'
 let y=0
 function page(){
  c.fillStyle='white';c.fillRect(0,0,800,1131)
  c.fillStyle=ink;c.fillRect(0,0,800,94)
  c.fillStyle='white';c.font='600 34px "Playfair Display"';c.fillText('DetourIQ',48,60)
  c.font='800 15px Manrope';c.fillText(r.demo?'SIMULATED JOURNEY':'DRIVING ITINERARY',545,56)
  y=124
 }
 function finish(){
  c.font='500 14px Manrope';c.fillStyle=ink
  c.fillText((r.demo?'DetourIQ simulation':'© OpenStreetMap contributors · OSRM · community places where included')+'   /   '+pdf.getNumberOfPages(),48,1090)
  pdf.addImage(canvas,'JPEG',0,0,210,297,undefined,'FAST')
 }
 function room(n:number){if(y+n>1040){finish();pdf.addPage();page()}}
 function line(text:string,size=18,color=ink,bold=false){
  const font=(bold?'800':'500')+' '+size+'px Manrope, sans-serif'
  let part=''
  function flush(){room(size+12);c.font=font;c.fillStyle=color;y+=size;c.fillText(part,48,y);part='';y+=10}
  c.font=font
  for(const word of text.split(/\s+/)){
   if(c.measureText(part+word).width>700&&part)flush()
   for(const ch of word){if(c.measureText(part+ch).width>700)flush();part+=ch}
   part+=' '
  }
  flush()
 }
 page()
 line(r.from+' → '+r.to,30,ink,true)
 line('Departure   '+f.departure)
 line('Estimated arrival   '+f.arrival)
 y+=12
 line(o.road.total.km.toFixed(1)+' km   /   '+time(o.duration)+' total   /   ₹'+o.cost+' estimated extra',22,rust,true)
 line(time(f.drive)+' driving · '+f.visits+' min visiting · '+r.delay+' min delay')
 line('Extra driving: '+o.distance.toFixed(1)+' km · '+f.extra+' min · ₹'+f.drivingCost)
 const path=o.road.geometry
 if(path.length>1){
  room(196);y+=12;line('Route overview · schematic only',16,rust,true)
  const bounds=path.reduce(([w,s,e,n],[x,v])=>[Math.min(w,x),Math.min(s,v),Math.max(e,x),Math.max(n,v)],[180,90,-180,-90])
  const [w,s,e,n]=bounds,k=Math.min(640/(e-w||0.00001),115/(n-s||0.00001))
  c.fillStyle='#f6f3eb';c.fillRect(48,y,704,150)
  c.beginPath();c.strokeStyle=ink;c.lineWidth=3
  for(const [x,v] of path)c.lineTo(400+(x-(e+w)/2)*k,y+75+((n+s)/2-v)*k)
  c.stroke();y+=166
 }
 if(!o.stops.length)line('Direct journey · no stops planned',20,ink,true)
 o.stops.forEach((p,i)=>{
  room(140);y+=12
  line((i+1)+'. '+p.name,21,ink,true)
  const description:Record<string,string>={
   Heritage:'A heritage stop for exploring local history.',Nature:'An outdoor break in a natural setting.',
   Food:'A chance to pause for refreshments.',Scenic:'A viewpoint along the drive.',
   'Hidden gems':'A place suggested by the local travel community.',Worship:'A place of worship. Check visitor etiquette.',
   Wildlife:'A stop focused on wildlife or conservation.',Waterfalls:'A waterfall stop. Check seasonal access.'
  }
  if(description[p.category])line(description[p.category],16)
  line(p.category.replaceAll('_',' ')+' · '+r.visit+' min visit · '+(r.demo?'₹'+p.allowance+' allowance':'fees unknown'))
  line('Hours: '+(p.hours||'unknown')+' · Wheelchair access: '+(p.access||'unknown'),16)
 })
 room(136);y+=20;line('Before you go',20,rust,true)
 line('Allow ₹8 per extra kilometre. Estimates exclude tolls, meals and actual admission charges. Confirm opening hours, accessibility, weather and road conditions before travel.',16)
 finish();pdf.save('DetourIQ-itinerary.pdf')
}

import {create} from 'zustand'
export const allowDemo=import.meta.env.DEV||import.meta.env.VITE_ENABLE_DEMO==='true'
export const tiles=import.meta.env.VITE_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const apiBase=(import.meta.env.VITE_API_BASE_URL||'/api/v1').replace(/\/$/,'')
export type Input={locked?:string[],from:string,to:string,fromCoords?:string|null,toCoords?:string|null,departure:string,deadline:string|null,minutes:number,budget:number,km:number,visit:number,limit:number,demo:boolean,accessible:boolean,interests:string[],exclude:string[],delay:number,order:string[]|null}
export type Point={id:string,name:string,category:string,lat:number,lon:number,hours:string|null,access:string|null,allowance:number}
export type Pick={place:Point,extra:number,distance:number,matches:boolean,score:number}
export type Option={title:string,road:{total:{km:number,minutes:number},geometry:[number,number][]},duration:number,extra:number,distance:number,cost:number,arrival:string,stops:Point[]}
export type Result={notices:string[],request:Input,options:Option[],calculated:string,candidates:Pick[]}
export type Trip={id:string,state:string,revision:number,plan:{request:Input,option:Option,direct:Option},history:{place:Point,visited:boolean}[]}
export type Account={email:string,role:string}
export const defaults:Input={from:'',to:'',departure:new Date(Date.now()+3600000).toISOString(),deadline:null,minutes:120,budget:1000,km:80,visit:30,limit:3,demo:false,interests:['Nature','Food','Heritage'],accessible:false,exclude:[],delay:0,order:null}
export const demoTrip:Input={...defaults,from:'Tirupati',to:'Bengaluru',demo:true}
export const useJourney=create<{result?:Result,input:Input,set:(input:Input,result?:Result)=>void}>(set=>({input:defaults,set:(input,result)=>set({input,result})}))
export async function api<T>(path:string,body?:unknown,method=body===undefined?'GET':'POST',signal?:AbortSignal):Promise<T>{
 const res=await fetch(apiBase+'/'+path,{credentials:'include',method,signal,headers:{'Content-Type':'application/json','X-Detour':'1'},body:JSON.stringify(body)})
 const raw=await res.text()
 if(!res.ok){
 let detail
 try{detail=JSON.parse(raw).detail}catch{}
 throw Error(detail||(res.status===401?'Please log in again.':res.status===429?'Too many requests. Wait a minute.':'Request failed. Check the form and server connection.'))
 }
 return raw?JSON.parse(raw):undefined as T
}
export function local(iso:string){
 const d=new Date(iso)
 return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
export const time=(min:number)=>Math.floor(min/60)+'h '+min%60+'m'
export function download(name:string,data:string){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([data],{type:'text/plain'}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

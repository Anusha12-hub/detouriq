// @vitest-environment jsdom
import {expect,it,vi} from 'vitest'
import {fireEvent,render,screen} from '@testing-library/react'
import Companion from '../src/Companion'
import {defaults,Result} from '../src/model'
it('uses only the active preview and cannot mutate a journey',()=>{
 const call=vi.fn()
 vi.stubGlobal('fetch',call)
 const data:Result={request:{...defaults,from:'Chennai',to:'Pondicherry'},notices:[],calculated:'2026-12-27',options:[],candidates:[
 {place:{name:'Fixture viewpoint',category:'Scenic',lat:0,lon:0,id:'fixture',access:null,hours:null,allowance:0},score:55,matches:true,extra:110,distance:5}]}
 const original=JSON.stringify(data)
 render(<Companion data={data}/>)
 for(const [q,expected] of [
 ['Find waterfalls along the Chennai to Pondicherry route','No matching'],
 ['Plan a journey from Hyderabad to Vijayawada within my budget','another journey'],
 ['Recommend scenic stops within two additional hours','Fixture viewpoint'],
 ['Explain why a particular attraction is recommended','55/100'],
 ['Find alternatives when it rains','forecast'],
 ['Replan my journey because I am running late','not changed']
 ]){
 fireEvent.change(screen.getByPlaceholderText('Food within 60 min'),{target:{value:q}})
 fireEvent.click(screen.getByLabelText('Send question'))
 expect(document.querySelector('[aria-live]')?.textContent).toContain(expected)
 }
 expect(call).not.toHaveBeenCalled()
 expect(JSON.stringify(data)).toBe(original)
 vi.unstubAllGlobals()
})

// @vitest-environment jsdom
import {it,expect,vi,beforeEach,afterEach} from 'vitest'
import {cleanup,fireEvent,render,screen} from '@testing-library/react'
import LocationPicker from '../src/LocationPicker'
import {defaults} from '../src/model'
beforeEach(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.open=true}
 HTMLDialogElement.prototype.close=function(){this.open=false}
})
afterEach(()=>{cleanup();vi.unstubAllGlobals()})
it('starts live with no implicit cities and searches only after submit',async()=>{
 expect(defaults.demo).toBe(false)
 expect(defaults.from+defaults.to).toBe('')
 const fetcher=vi.fn().mockResolvedValue(new Response('[]'))
 vi.stubGlobal('fetch',fetcher)
 render(<LocationPicker title="Start" initial="" map={false} choose={vi.fn()} close={vi.fn()}/>)
 fireEvent.change(screen.getByLabelText('Location query'),{target:{value:'Otavalo'}})
 expect(fetcher).not.toHaveBeenCalled()
 fireEvent.click(screen.getByText('Search'))
 expect(await screen.findByText(/No matches/)).toBeTruthy()
 expect(fetcher).toHaveBeenCalledTimes(1)
})
it('shows provider failure without simulating',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('{"detail":"Provider temporarily unavailable"}',{status:503})))
 const choose=vi.fn()
 render(<LocationPicker title="Start" initial="Auckland" map={false} choose={choose} close={vi.fn()}/>)
 expect((await screen.findByRole('alert')).textContent).toContain('unavailable')
 expect(choose).not.toHaveBeenCalled()
})

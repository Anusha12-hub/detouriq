// @vitest-environment jsdom
import {it,expect,vi,afterEach} from 'vitest'
import {render,screen,cleanup} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {QueryClient,QueryClientProvider} from '@tanstack/react-query'
import {Shared} from '../src/Tools'

afterEach(()=>{cleanup();vi.unstubAllGlobals()})
function openShare(path:string){
 render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={new QueryClient()}>
  <Shared/>
 </QueryClientProvider></MemoryRouter>)
}
it.each(['/shared','/shared#invalid'])('rejects %s without a request',path=>{
 const fetcher=vi.fn()
 vi.stubGlobal('fetch',fetcher)
 openShare(path)
 expect(screen.getByRole('alert').textContent).toContain('unavailable')
 expect(fetcher).not.toHaveBeenCalled()
})
it('loads a UUID share through the API',async()=>{
 const token=crypto.randomUUID()
 const fetcher=vi.fn().mockResolvedValue(Response.json({from:'A',to:'B',duration:60,distance:50,stops:[],cost:0,demo:false}))
 vi.stubGlobal('fetch',fetcher)
 openShare('/shared#'+token)
 expect(await screen.findByText('Direct drive')).toBeTruthy()
 expect(fetcher.mock.calls[0][1].body).toBe(JSON.stringify({token}))
})

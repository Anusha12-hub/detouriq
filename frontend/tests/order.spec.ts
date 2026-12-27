import {test,expect} from '@playwright/test'
test.use({channel:process.env.CI?undefined:'chrome',baseURL:process.env.BASE_URL||'http://127.0.0.1:5173'})
test('reordering calls the optimizer and recalculates a backtrack',async({page})=>{
 await page.route('https://tile.openstreetmap.org/**',r=>r.abort())
 await page.goto('/plan')
 await page.getByLabel('Data source').selectOption('demo')
 await page.getByLabel('Extra minutes').fill('1200')
 await page.getByLabel('Extra budget').fill('20000')
 await page.getByLabel('Extra km').fill('1200')
 await page.getByLabel('Max stops').fill('2')
 const result=()=>page.waitForResponse(r=>r.url().endsWith('/routes/discover')).then(r=>r.json())
 const first=result()
 await page.getByRole('button',{name:'Discover route'}).click()
 const original=(await first).options[1]
 const second=result()
 await page.getByText('Move up',{exact:true}).click()
 const next=(await second).options[1]
 expect(next.stops.map((p:{id:string})=>p.id)).toEqual(original.stops.map((p:{id:string})=>p.id).reverse())
 expect(next.duration).toBeGreaterThan(original.duration)
 await expect(page.getByText('Custom',{exact:false}).first()).toBeVisible()
})

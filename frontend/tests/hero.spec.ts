import {test,expect} from '@playwright/test'
test.use({channel:process.env.CI?undefined:'chrome',baseURL:process.env.BASE_URL||'http://127.0.0.1:5173'})
test('landing search fits the hero at every breakpoint',async({page},info)=>{
 test.setTimeout(90000)
 await page.goto('/')
 await page.getByRole('button',{name:'Explore my route'}).waitFor()
 for(const width of [360,390,768,1024,1280,1440,1920]){
  await page.setViewportSize({width,height:960})
  await page.evaluate(()=>document.fonts.ready)
  const m=await page.evaluate(()=>{
   const rect=(s:string)=>document.querySelector(s)!.getBoundingClientRect()
   const card=rect('.search'),hero=rect('.hero'),how=rect('#how')
   const controls=[...document.querySelectorAll('.search input,.search select,.search>button')].map(el=>el.getBoundingClientRect())
   const labels=[...document.querySelectorAll('.search label span')].map(el=>el.getBoundingClientRect())
   return {
    width:document.documentElement.scrollWidth,cardWidth:card.width,
    offset:Math.abs(card.x+card.width/2-innerWidth/2),aligned:Math.abs(how.left-card.left),
    gap:card.top-rect('.copy p').bottom,pad:hero.bottom-card.bottom,separation:how.top-hero.bottom,
    columns:controls.filter(r=>r.top===controls[0].top).length,
    heights:controls.map(r=>r.height),labels:labels.map(r=>r.height),
    clipped:[...document.querySelectorAll('.search label span,.search input,.search select,.search button,.search a')].some(el=>el.scrollWidth>el.clientWidth+1||el.getBoundingClientRect().right>card.right),
    overlap:controls.some((a,i)=>controls.slice(i+1).some(b=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom))
   }
  })
  console.log(width,m.cardWidth,m.pad,m.columns)
  expect(m.width).toBe(width)
  expect(m.cardWidth).toBeLessThanOrEqual(1100)
  expect(m.offset).toBeLessThan(1)
  expect(m.aligned).toBeLessThan(1)
  expect(m.gap).toBeGreaterThanOrEqual(24)
  expect(m.pad).toBeGreaterThanOrEqual(24)
  expect(m.separation).toBeGreaterThanOrEqual(0)
  expect(m.columns).toBe(width<=620?1:width<=1050?2:5)
  expect(new Set(m.labels).size).toBe(1)
  expect(m.heights).toEqual([48,48,48,48,48])
  expect(m.clipped||m.overlap).toBe(false)
  await page.screenshot({path:info.outputPath('hero-'+width+'.png'),fullPage:true})
 }
 await page.getByText('Pick on map').click()
 await expect(page.getByLabel('Map for Starting location')).toBeVisible()
})

// Offline smoke test of the production bundle and Vercel routing rules.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preview} from 'vite'
process.env.RENDER_ORIGIN='https://backend.example.org'
const {config}=await import('./vercel.ts')
assert.equal(config.rewrites[0].destination,'https://backend.example.org/api/:path*')
assert.equal(config.rewrites[1].destination,'/index.html')
const server=await preview({preview:{host:'127.0.0.1',port:0,proxy:{}}})
let browser
try{
 browser=await chromium.launch({channel:process.env.CI?undefined:'chrome'})
 const page=await browser.newPage()
 const origin=server.resolvedUrls.local[0]
 await page.route('**/api/v1/me',route=>route.fulfill({json:{account:null}}))
 await page.goto(origin+'plan')
 await page.reload()
 await page.getByLabel('Data source').waitFor()
 assert.equal(await page.getByLabel('Data source').inputValue(),'live')
 assert.equal(await page.locator('option[value="demo"]').count(),0)
 await page.goto(origin)
 await page.getByText('Explore my route').waitFor()
 assert.equal(await page.getByText(/Try a demo journey/).count(),0)
 console.log('Production SPA refresh, rewrite configuration and live-only controls passed')
}finally{
 await browser?.close()
 await server.close()
}

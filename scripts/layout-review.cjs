const {chromium}=require('../frontend/node_modules/playwright')
const {readFileSync}=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const page=await browser.newPage({viewport:{width:1200,height:1150}})
 let html='<style>body{background:#ddd;display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin:0}img{width:100%;max-height:540px;object-fit:contain;object-position:top}</style>'
 for(const w of [1920,1440,1280,1024,768,390,360])for(const p of ['home','plan','register','login','gems','trips','missing']){
 const data=readFileSync('frontend/test-results/tests-audit-navigation-and-layout-'+w+'/'+p+'.png')
 html+='<div>'+p+' · '+w+'<img src="data:image/png;base64,'+data.toString('base64')+'"></div>'
 }
 await page.setContent(html)
 await page.screenshot({path:'docs/layout-audit.png',fullPage:true})
 }finally{await browser.close()}
})()

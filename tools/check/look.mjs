import { chromium } from 'playwright';
import fs from 'fs';
fs.mkdirSync('shots',{recursive:true});
const b = await chromium.launch(); const out=[];
for (const [name,port] of [['old',8001],['new',8002]]) for (const [w,h] of [[1440,810],[1000,900],[390,844]]) {
  const p = await b.newPage({viewport:{width:w,height:h}}); const errs=[]; const got=[];
  p.on('console',m=>{ if(m.type()==='error') errs.push(m.text().slice(0,200)); }); p.on('pageerror',e=>errs.push('PAGE '+String(e).slice(0,300)));
  p.on('response',r=>{ if(/\.(mp4|avif)|assets\/(w8F|Sh5)/.test(r.url())) got.push(r.status()+' '+r.url().split('/').pop()); });
  await p.goto(`http://localhost:${port}/`,{waitUntil:'load'}); await p.waitForTimeout(5000);
  await p.screenshot({path:`shots/${name}-${w}-a.jpg`,quality:75,type:"jpeg"}); await p.waitForTimeout(5000);
  await p.screenshot({path:`shots/${name}-${w}-b.jpg`,quality:75,type:"jpeg"});
  const info = await p.evaluate(()=>({videos:document.querySelectorAll('video').length, ld:document.documentElement.innerHTML.includes('VideoObject'),
    pics:[...document.querySelectorAll('picture img')].map(i=>[i.currentSrc.split('/').pop(),i.naturalWidth,Math.round(i.getBoundingClientRect().width),Math.round(i.getBoundingClientRect().height)]),
    terms:[...document.querySelectorAll('a')].filter(a=>/terms/.test(a.href)).map(a=>a.href), nav:[...document.querySelectorAll('a[href*="#"]')].map(a=>a.getAttribute('href'))}));
  if(name==='new'&&w===1440){ await p.click('a:has-text("How it works")'); await p.waitForTimeout(1500); info.afterNav=[p.url(),await p.evaluate(()=>scrollY)];
    await p.click('.ampee-videos .av-play'); await p.waitForTimeout(1500); info.inline=await p.evaluate(()=>[...document.querySelectorAll('.ampee-videos iframe')].map(f=>f.src)); info.url=p.url(); }
  out.push({name,w,errs:[...new Set(errs)],got,...info}); await p.close();
}
for (const path of ['videos/','videos/one-real-day-of-solar-ev-charging/']) for (const w of [1280,390]) { const p=await b.newPage({viewport:{width:w,height:900}}); await p.goto('http://localhost:8002/'+path); await p.waitForTimeout(3000); await p.evaluate(()=>document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')); await p.waitForTimeout(800); await p.screenshot({path:`shots/${path.replace(/\//g,'_')}${w}.jpg`,quality:70,type:"jpeg",fullPage:true}); await p.close(); }
fs.writeFileSync('shots/out.json',JSON.stringify(out,null,1)); console.log(JSON.stringify(out,null,1)); await b.close();

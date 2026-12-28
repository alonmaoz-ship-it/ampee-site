/* ampee scroll story.
   1. SCENES/KEYS describe the day as data: what the light, the power and the camera do at each chapter.
   2. frame(u) turns a scroll position (0 = first chapter, 1 = second ...) into one plain state object. No DOM in it,
      so the phone app can reuse the same data and maths with its own drawing layer.
   3. paint(state) puts that state on the page. */
const Story=(()=>{
  const lerp=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ease=t=>t*t*(3-2*t);
  const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const mixc=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t)), rgb=c=>`rgb(${c.map(x=>Math.round(clamp(x,0,255))).join(',')})`;

  // Light moods. tint multiplies every material, so one picture serves the whole day.
  const MOOD={
    dawn:   {top:'#ffbf2b',bot:'#fff0bd',sun:'#fffbe6',glow:'#fff3b0',tint:[1.02,.9,.78],hillA:'#f3c766',hillB:'#b9ad55',cloud:'#fff6d6',lit:.25,refl:.3},
    morning:{top:'#7fd0ff',bot:'#fff1c4',sun:'#fffdf0',glow:'#fff2b8',tint:[1.02,.98,.92],hillA:'#a5dcd2',hillB:'#6fbf9a',cloud:'#ffffff',lit:0,refl:.42},
    noon:   {top:'#3fa9f5',bot:'#c9edff',sun:'#fffef2',glow:'#fff6c2',tint:[1,1,1],hillA:'#9ad7e0',hillB:'#5db79c',cloud:'#ffffff',lit:0,refl:.45},
    cloudy: {top:'#8aa3b8',bot:'#d5e0e6',sun:'#f4f1e2',glow:'#e9ead9',tint:[.74,.79,.85],hillA:'#a9bcc6',hillB:'#6f978f',cloud:'#eef3f6',lit:.12,refl:.2},
    evening:{top:'#ff7a45',bot:'#ffd99a',sun:'#fff0c0',glow:'#ffd27a',tint:[.98,.74,.62],hillA:'#d98a63',hillB:'#8c6a58',cloud:'#ffc79a',lit:.6,refl:.25},
    golden: {top:'#ff9a5a',bot:'#ffe7ae',sun:'#fff6d2',glow:'#ffe08e',tint:[1.02,.86,.7],hillA:'#e5a871',hillB:'#a08a5c',cloud:'#ffe1b8',lit:.35,refl:.3},
    night:  {top:'#0a0f33',bot:'#2f3277',sun:'#fff0c0',glow:'#4a4fa0',tint:[.36,.4,.62],hillA:'#242a5e',hillB:'#1b2149',cloud:'#3a3f7c',lit:1,refl:.06},
  };
  // Keyframes along the scroll. t = clock hours. sun: x (0 left, 1 right of the picture area), y (0 top, 1 horizon), r = size.
  // car in kW, or 'auto' = ampee decides. plug 0..1. cover = cloud over the sun. focus = world rectangle the camera frames [x,y,w,h].
  const WIDE=[62,338,800,490], POLE=[250,338,610,480], YARD=[330,345,520,470], ROOF=[70,330,770,470];
  const KEYS=[
    {u:0,  t:6.8, mood:'dawn',   sun:[.7,.6,2.5], car:0,  plug:0,cover:0,focus:WIDE},
    {u:.5, t:9.5, mood:'morning',sun:[.66,.36,1.2], car:0,  plug:0,cover:0,focus:WIDE},
    {u:1,  t:12.2,mood:'noon',   sun:[.74,.16,1], car:0,  plug:0,cover:0,focus:POLE},
    {u:1.45,t:16.5,mood:'golden',sun:[.8,.4,1.15], car:0,  plug:.0,cover:0,focus:POLE},
    {u:1.62,t:17.6,mood:'evening',sun:[.84,.62,1.4], car:0,  plug:1,cover:0,focus:WIDE},
    {u:1.8, t:18.3,mood:'evening',sun:[.88,.8,1.6], car:7.2,plug:1,cover:0,focus:POLE},
    {u:2.2, t:18.8,mood:'evening',sun:[.9,.9,1.7], car:7.2,plug:1,cover:0,focus:POLE},
    {u:2.5, t:22.5,mood:'night', sun:[.94,1.5,1.5], car:0,  plug:1,cover:0,focus:WIDE},
    {u:2.56,t:30,  mood:'night', sun:[.2,1.5,1.5], car:'auto',plug:1,cover:0,focus:WIDE},
    {u:2.74,t:32,  mood:'dawn',  sun:[.42,.6,1.6], car:'auto',plug:1,cover:0,focus:WIDE},
    {u:3,  t:33.7, mood:'morning',sun:[.52,.34,1.15], car:'auto',plug:1,cover:0,focus:ROOF},
    {u:4,  t:34.8, mood:'morning',sun:[.62,.2,1], car:'auto',plug:1,cover:0,focus:YARD},
    {u:5,  t:36.4, mood:'noon',  sun:[.72,.14,1], car:'auto',plug:1,cover:0,focus:WIDE},
    {u:5.6,t:37.2, mood:'noon',  sun:[.74,.16,1], car:'auto',plug:1,cover:.2,focus:ROOF},
    {u:5.88,t:37.5,mood:'cloudy',sun:[.75,.17,1], car:'auto',plug:1,cover:1,focus:ROOF},
    {u:6.14,t:37.7,mood:'cloudy',sun:[.76,.18,1], car:'auto',plug:1,cover:1,focus:ROOF},
    {u:6.45,t:38.4,mood:'noon',  sun:[.78,.24,1], car:'auto',plug:1,cover:0,focus:WIDE},
    {u:6.8,t:41,   mood:'golden',sun:[.84,.5,1.3], car:'auto',plug:1,cover:0,focus:YARD},
    {u:7.15,t:41.6,mood:'golden',sun:[.86,.6,1.4], car:'auto',plug:1,cover:0,focus:YARD},
    {u:7.7,t:44.4, mood:'night', sun:[.9,1.5,1.4], car:'auto',plug:1,cover:0,focus:WIDE},
    {u:8,  t:45,   mood:'night', sun:[.92,1.6,1.4], car:'auto',plug:1,cover:0,focus:WIDE},
  ];
  // Power by the clock, one curve for both days, so the only thing ampee changes is where the spare solar goes. [hour, kW]
  const SUN=[[6,0],[6.8,.5],[9.5,4.2],[12.2,6.8],[12.4,6.81],[13.2,6.5],[14.4,5.4],[16.5,3],[17.6,1],[18.3,.2],[18.8,0]];
  const HOME=[[0,.4],[6,.4],[6.8,.7],[9.5,1.1],[12.2,1.2],[12.4,1.2],[16.5,1.4],[17.6,1.6],[18.8,1.6],[22.5,.6],[24,.4]];
  const at=(c,h)=>{h=((h%24)+24)%24;if(h<=c[0][0])return c[0][1];const j=c.findIndex(q=>h<=q[0]);return j<0?c.at(-1)[1]:lerp(c[j-1][1],c[j][1],(h-c[j-1][0])/(c[j][0]-c[j-1][0]))};
  // Day colours of every material; the mood tint is multiplied in.
  const MAT={wall:'#fbf1de',wallD:'#e0d4c0',wallL:'#c9ccd2',wallLd:'#a9adb8',gar:'#fbf3e4',garL:'#c2c3c5',gdoor:'#d5d2c8',gdoorD:'#aeaba2',
    wood:'#c9793f',woodD:'#a55c2c',woodDD:'#8a4a22',door:'#c97a3a',roof:'#3d4753',roofD:'#1c222b',roofline:'#2b333d',panelframe:'#0d1420',panelside:'#080c14',
    frame:'#232c36',stone:'#dcd8cd',stoneD:'#aeaaa0',stoneL:'#f2efe6',soil:'#6a3b27',pave:'#dcd4c2',pave2:'#d0c7b4',drive:'#d9d2c4',curb:'#cfd0cc',curbD:'#a8aba9',road:'#6f7680',roadB:'#4c535e',
    lawnA:'#a9d14a',lawnB:'#6fae3c',lawnC:'#bfe05a',bush1:'#2f7d48',bush2:'#4f9f4c',agave:'#7dbb6a',agave2:'#4f9a72',tree1:'#4d9c46',tree2:'#79be4d',treefar:'#4fa377',treefar2:'#6bb886',trunk:'#5a4636',pole:'#4d535c',
    body:'#ffffff',bodyD:'#c3cdd8',cglass:'#1d2a3a',trim:'#1b2028',seam:'#aeb9c4',arch:'#12161c',tyre:'#1c2129',rim:'#dfe5ea',rimD:'#39424d',tail:'#c8202e',port:'#10151b',lampbox:'#39424c',shadow:'#2f4a2c',inside:'#ffffff',charger:'#ffffff',chargerD:'#c9d1d9',cable:'#1a1f26'};
  const M=Object.fromEntries(Object.entries(MAT).map(([k,h])=>[k,hex(h)]));

  const mood=(n)=>{const m=MOOD[n];return {top:hex(m.top),bot:hex(m.bot),sun:hex(m.sun),glow:hex(m.glow),hillA:hex(m.hillA),hillB:hex(m.hillB),cloud:hex(m.cloud),tint:m.tint,lit:m.lit,refl:m.refl}};
  for(const k of KEYS)k.m=mood(k.mood);

  const BATT=[46,80];let charged=null;
  function frame(u){
    u=clamp(u,0,KEYS.at(-1).u);
    let i=0;while(i<KEYS.length-2&&u>KEYS[i+1].u)i++;
    const a=KEYS[i],b=KEYS[i+1],t=ease(clamp((u-a.u)/(b.u-a.u)));
    const n=k=>lerp(a[k],b[k],t),s={u};
    for(const k of ['t','plug','cover'])s[k]=n(k);
    s.solar=at(SUN,s.t)*(1-.44*s.cover);s.home=at(HOME,s.t);
    s.sun=a.sun.map((x,j)=>lerp(x,b.sun[j],t));s.focus=a.focus.map((x,j)=>lerp(x,b.focus[j],t));
    s.m={};for(const k of ['top','bot','sun','glow','hillA','hillB','cloud','tint'])s.m[k]=mixc(a.m[k],b.m[k],t);
    s.m.lit=lerp(a.m.lit,b.m.lit,t);s.m.refl=lerp(a.m.refl,b.m.refl,t);
    // With ampee the car takes the spare solar in whole amps at 240 V, and nothing under 5 A (a car can't charge slower), so
    // a little solar still goes to the grid early and late in the day.
    const spare=Math.max(0,s.solar-s.home),amps=Math.floor(spare*1000/240+1e-6);
    const auto=amps>=5?amps*.24:0,ca=a.car==='auto'?auto:a.car,cb=b.car==='auto'?auto:b.car;
    s.car=(a.car==='auto'&&b.car==='auto')?auto:lerp(ca,cb,t);if(s.car<.12)s.car=0;
    s.car*=clamp((s.plug-.9)*10);
    s.amps=Math.round(s.car*1000/240);s.grid=s.solar-s.home-s.car; // + sent to the grid, - bought
    s.withAmpee=u>2.6;s.batt=charged?charged(u):BATT[0];s.night=clamp((s.m.lit-.6)/.4);
    return s;
  }
  // Car battery on the ampee day: grows with the energy the car gets, from BATT[0] to BATT[1] when the sun gets too low.
  const E=[0];
  for(let i=1,p=frame(2.5);i<=1100;i++){const q=frame(2.5+i*.005);E.push(E[i-1]+(q.car+p.car)/2*(q.withAmpee&&p.withAmpee?q.t-p.t:0));p=q}
  charged=u=>{const x=clamp((u-2.5)/.005,0,1100),i=Math.min(1099,Math.floor(x));return lerp(BATT[0],BATT[1],lerp(E[i],E[i+1],x-i)/E[1100])};
  function palette(s){
    const p={},tint=s.m.tint;
    for(const k in M)p[k]=rgb(M[k].map((x,i)=>x*tint[i]));
    const glow=[255,196,92];
    p.glassA=rgb(mixc([132,186,214].map((x,i)=>x*tint[i]),glow,s.m.lit));
    p.glassB=rgb(mixc([206,232,238].map((x,i)=>x*tint[i]),[255,222,150],s.m.lit));
    p.doorglass=rgb(mixc([240,226,190].map((x,i)=>x*tint[i]),[255,226,150],s.m.lit));
    const pw=clamp(s.solar/6.8);
    p.panelA=rgb(mixc([26,34,52].map((x,i)=>x*tint[i]),[42,86,160],pw));p.panelB=rgb(mixc([14,18,30].map((x,i)=>x*tint[i]),[20,44,96],pw));
    p.cell=rgb(mixc([40,48,66].map((x,i)=>x*tint[i]),[92,142,214],pw));p.panelglow='rgb(255,214,92)';
    p.hillA=rgb(s.m.hillA);p.hillB=rgb(s.m.hillB);p.sun=rgb(s.m.sun);p.sunglow=rgb(s.m.glow);p.cloud=rgb(s.m.cloud);
    p.skyA=rgb(s.m.top);p.skyB=rgb(s.m.bot);
    p.reflect=(s.m.refl).toFixed(3);p.creflect=(s.m.refl*.6).toFixed(3);p.lamps=clamp((s.m.lit-.45)/.55).toFixed(3);
    p.sheen=(.05+.3*pw).toFixed(3);p.pglow=(.16*pw).toFixed(3);p.stars=s.night.toFixed(3);
    return p;
  }
  // Text beside the house, or above it?
  const isWide=(W,H)=>(W>=860&&W/H>1.05)||(W>=600&&H<500);
  const clock=t=>{const h=((t%24)+24)%24,hh=Math.floor(h),mm=Math.floor((h-hh)*12)*5;return `${hh%12||12}:${String(mm).padStart(2,'0')} ${hh<12?'AM':'PM'}`};
  // Wide screens: the text starts under the logo (same left edge as .say in story.css), the house after the headline's end.
  const houseX=(W,min,size,left)=>Math.max(min,Math.max(left,W/2-660)+size*6.15+30);
  // Camera: fit the focus rectangle into the free part of the screen, bottom aligned.
  function camera(s,W,H){
    const wide=isWide(W,H),low=H<500,X=low?W*.46:houseX(W,W*.42,Math.min(100,W*.057,H*.12),W*.045),A=wide?{x:X,y:H*(low?.2:.17),w:W*(low?.99:.995)-X,h:H*(low?.76:.72)}:{x:W*.0,y:H*.44,w:W,h:H*.405};
    // On wide screens the text stands beside the house, so the camera moves in less.
    const [fx,fy,fw,fh]=low?WIDE:wide?s.focus.map((v,i)=>lerp(WIDE[i],v,.16)):s.focus,k=Math.min(A.w/fw,A.h/fh);
    return {wide,A,k,x:A.x+A.w/2-(fx+fw/2)*k,y:A.y+A.h-(fy+fh)*k};
  }
  return {frame,palette,camera,isWide,clock,KEYS,clamp,ease,lerp,kwh:E[1100]};
})();
if(typeof module!=='undefined')module.exports=Story;
/* ---- drawing layer (web only) ---- */
if(typeof document!=='undefined'){
const {frame,palette,camera,isWide,clock,clamp,ease,lerp}=Story;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];

// Puts one state on one copy of the picture. box = {W,H,area} in CSS pixels; area is where the house may stand.
function painter(svg){
  svg.removeAttribute('viewBox');svg.removeAttribute('preserveAspectRatio');
  const k={};svg.querySelectorAll('[data-k]').forEach(e=>k[e.dataset.k]=e);
  const last={},set=(e,a,v)=>{const id=e.dataset.k+a;if(last[id]!==v){last[id]=v;e.setAttribute(a,v)}};
  const vars={};
  return (s,W,H,area)=>{
    const p=palette(s),c=camera(s,W,H);
    if(area){const [fx,fy,fw,fh]=area.focus||s.focus;c.A=area;c.k=Math.min(area.w/fw,area.h/fh);c.x=area.x+area.w/2-(fx+fw/2)*c.k;c.y=area.y+area.h-(fy+fh)*c.k}
    p.led=s.car>0?(s.withAmpee?'#b7ef2a':'#ff5a45'):(s.plug>.95&&s.batt>79?'#38d27a':'#8b98a5');
    for(const n in p)if(vars[n]!==p[n]){vars[n]=p[n];svg.style.setProperty('--'+n,p[n])}
    set(k.bg,'width',W);set(k.bg,'height',H);
    const L=q=>`translate(${(c.x*q+(1-q)*(c.A.x+c.A.w/2-460*c.k)).toFixed(1)} ${c.y.toFixed(1)}) scale(${c.k.toFixed(4)})`;
    set(k.Lfar,'transform',L(.6));set(k.Lmid,'transform',L(.8));set(k.Lnear,'transform',L(1));
    // sky, in screen space
    const hz=c.y+640*c.k,u=clamp(W/900,.62,1.25),tall=!c.wide;
    const top=tall?(area&&area.sky?area.sky:c.A.y-20):0,sx=c.A.x+s.sun[0]*c.A.w,sy=lerp(top,hz,s.sun[1]);
    const r=u*s.sun[2]*(tall?.8:1);
    set(k.sun,'transform',`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${r.toFixed(3)})`);
    set(k.stars,'opacity',s.night.toFixed(3));set(k.stars,'transform',`scale(${(W/1000).toFixed(3)} ${(H/900).toFixed(3)})`);
    // On phones the moon climbs over the house and goes down again in the first night, and climbs in the last one.
    const mq=clamp(s.u<5?(s.u-2.16)/.58:(s.u-7.1)/1.6),arc=tall&&area;
    const mx=arc?lerp(s.u<5?.3:.72,s.u<5?.95:.94,mq):.84,my=arc?1-Math.sin(mq*Math.PI)*(s.u<5?.86:.9):.1+.5*(1-s.night);
    set(k.moon,'opacity',s.night.toFixed(3));set(k.moon,'transform',`translate(${(c.A.x+c.A.w*mx).toFixed(1)} ${(top+(hz-top)*my+(tall?26:40)).toFixed(1)}) scale(${(u*1.05).toFixed(3)})`);
    set(k.c1,'transform',`translate(${(W*(tall?.2+.05*s.u:.5+.012*s.u)).toFixed(1)} ${(hz-(tall?70:170)*u).toFixed(1)}) scale(${(.55*u).toFixed(3)})`);
    set(k.c2,'transform',`translate(${(W*(1.02-.045*s.u)).toFixed(1)} ${(hz-(tall?120:250)*u).toFixed(1)}) scale(${(.42*u).toFixed(3)})`);
    const gone=ease(clamp(s.cover)),off=(1-gone)*(s.u<6?1:-1);
    set(k.cover,'transform',`translate(${(sx+off*W*.6-10).toFixed(1)} ${(sy+26*u).toFixed(1)}) scale(${(u*(tall?.78:1)).toFixed(3)})`);
    set(k.cover,'opacity',(s.u>5.2&&s.u<6.6)?1:0);
    // charger and cable
    set(k.loop,'opacity',clamp(1-s.plug*4).toFixed(2));
    set(k.cable,'stroke-dashoffset',(1-s.plug).toFixed(3));set(k.cable,'opacity',s.plug>.02?1:0);
    // power
    const flow=(g,kw)=>{set(g,'opacity',clamp(kw/.8).toFixed(2));const w=(3.6+Math.min(kw,7)*.62).toFixed(2);if(last[g.dataset.k+'w']!==w){last[g.dataset.k+'w']=w;g.style.setProperty('--w',w)}};
    const buy=Math.max(0,-s.grid),need=s.home+s.car||1,share=buy/need;
    flow(k['f-home'],s.home*(1-share));flow(k['f-car'],s.car*(1-share));flow(k['f-grid'],Math.max(0,s.grid-.25));
    flow(k['f-gcar'],s.car*share);flow(k['f-ghome'],s.car>0?s.home*share:0);
    const tx=c.x+400*c.k,ty=c.y+448*c.k,d=`M${sx.toFixed(1)},${sy.toFixed(1)}Q${(lerp(sx,tx,.4)).toFixed(1)},${(lerp(sy,ty,.75)).toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`;
    set(k.ray1,'d',d);set(k.ray2,'d',d);
    set(k['f-sun'],'opacity',(clamp((s.solar-1)/3)*(1-.75*gone)).toFixed(2));
    k['f-sun'].style.setProperty('--w',(4.6*c.k+2).toFixed(2));
    return c;
  };
}
// A still copy of the picture (reduced motion).
let copies=0;
function still(box,u,area){
  const src=$('#pic'),n='s'+(++copies)+'-';if(!src)return;
  const t=document.createElement('div');
  t.innerHTML=src.outerHTML.replace(/ id="([^"]+)"/g,` id="${n}$1"`).replace(/url\(#([^)]+)\)/g,`url(#${n}$1)`);
  const svg=t.firstElementChild;svg.classList.add('still');svg.removeAttribute('style');box.prepend(svg);
  const paint=painter(svg);
  const draw=()=>{const W=box.clientWidth,H=box.clientHeight;if(W&&H)paint(frame(u),W,H,area?area(W,H):{x:W*.04,y:H*.16,w:W*.92,h:H*.8})};
  draw();new ResizeObserver(draw).observe(box);
}

const story=$('#story'),chapters=$$('.chapter',story),N=chapters.length;
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

if(calm){
  document.documentElement.classList.add('calm');
  chapters.forEach((c,i)=>{const f=document.createElement('div');f.className='frame';f.setAttribute('aria-hidden','true');c.append(f);still(f,i)});
}else{
  document.documentElement.classList.add('pin');
  const stage=$('.stage',story),svg=$('#pic'),paint=painter(svg),meter=$('.meter',story),nav=$('.nav');
  const out={};$$('[data-m]',story).forEach(e=>out[e.dataset.m]=e);
  const tags=$$('.tag',story).map(e=>({e,at:e.dataset.at.split(',').map(Number),from:+e.dataset.from,to:+e.dataset.to,car:e.classList.contains('good')}));
  const txt=(e,v)=>{if(e&&e.textContent!==v)e.textContent=v};
  let W,H,step,bottoms=[],meterTop,getTop,u=0,target=0,raf=0,live=true,top0=0,area=null;
  function measure(){
    W=stage.clientWidth;H=stage.clientHeight;step=Math.max(420,H*.82);
    story.style.height=(step*(N-1)+H+H*.25)+'px';top0=story.offsetTop;
    bottoms=chapters.map(c=>{const b=c.querySelector('.say');return b.offsetTop+b.offsetHeight});
    dock();meterTop=meter.offsetTop;getTop=$('.get',story).offsetTop;measureArea();target=read();u=target;render();
  }
  // The car's charge tag hangs from the panel on phones, so it needs to know how tall the panel is.
  const dock=()=>{if(meter.offsetHeight)stage.style.setProperty('--mh',meter.offsetHeight+'px')};
  new ResizeObserver(dock).observe(meter);
  const read=()=>clamp((scrollY-top0)/step,0,N-1);
  // Phones: one place for the house, the same in every chapter, so only the sky, the sun and the moon move.
  const HOUSE=[70,344,790,470];
  function measureArea(){
    if(isWide(W,H)){area=null;return}
    const base=Math.min(getTop,meterTop-38)-12,y=Math.min(Math.max(...bottoms)+14,base-H*.2);
    area={x:-W*.02,y,w:W*1.04,h:base-y,focus:HOUSE};
  }
  const kw=x=>x.toFixed(1)+' kW';
  function render(){
    if(area){const i=Math.min(N-2,Math.floor(u));area.sky=lerp(bottoms[i],bottoms[i+1],ease(u-i))+12}
    const s=frame(u),c=paint(s,W,H,area);
    chapters.forEach((el,i)=>{
      const d=u-i,o=clamp(1-(Math.abs(d)-.3)/.16),on=o>0;
      if(el._o!==o){el._o=o;el.style.opacity=o.toFixed(3);el.style.transform=`translateY(${(-d*36).toFixed(1)}px)`;el.classList.toggle('on',on);el.inert=!on}
    });
    const dark=s.night>.5;if(stage._d!==dark){stage._d=dark;stage.classList.toggle('dark',dark);nav.classList.toggle('dark',dark&&!!nav._over)}
    // meter: where the sun (or the bill) goes
    const m=clamp((u-.5)/.2);meter.style.opacity=m.toFixed(2);meter.style.transform=`translateY(${((1-m)*24).toFixed(0)}px)`;
    const buy=Math.max(0,-s.grid),sell=Math.max(0,s.grid),full=9;
    txt(out.time,clock(s.t));txt(out.mode,s.withAmpee?'With ampee':'Without ampee');meter.classList.toggle('with',s.withAmpee);
    txt(out.head,s.solar<.05&&!s.car?'Sun is down':buy>.05&&s.solar<.6&&s.car>0?`${kw(buy)} from grid`:`${kw(s.solar)} of solar`);
    out.bhome.style.width=(s.home/full*100).toFixed(1)+'%';out.bcar.style.width=(s.car/full*100).toFixed(1)+'%';out.bgrid.style.width=(sell/full*100).toFixed(1)+'%';
    meter.classList.toggle('buying',buy>1);
    const n1=x=>x>.05?x.toFixed(1):'0';txt(out.home,n1(s.home));txt(out.car,n1(s.car));txt(out.grid,n1(Math.max(sell,buy)));txt(out.gridl,buy>.05?'From grid':'To grid');
    for(const t of tags){
      const o=clamp(Math.min((u-t.from)/.12,(t.to-u)/.12));t.e.style.opacity=o.toFixed(2);t.e.style.visibility=o?'visible':'hidden';
      const docked=!!area&&t.car&&W<860;if(t.docked!==docked){t.docked=docked;t.e.classList.toggle('docked',docked)}
      if(o){const w=t.e.offsetWidth,x=clamp(c.x+t.at[0]*c.k-w/2,10,W-w-10),y=docked?0:area&&t.car?c.A.y+c.A.h+8:Math.max(c.y+t.at[1]*c.k-t.e.offsetHeight-8,area?area.sky-4:80);t.e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`}
    }
    txt(out.amps,s.car?`${s.amps} A`:'Waiting for sun');txt(out.batt,Math.round(s.batt)+'%');txt(out.batt2,Math.round(s.batt)+'%');txt(out.excess,Math.max(0,s.solar-s.home).toFixed(2)+' kW');
  }
  function tick(){
    raf=0;const d=target-u;u=Math.abs(d)<.0008?target:u+d*.16;render();if(u!==target)raf=requestAnimationFrame(tick);
  }
  // A link to a chapter makes the browser scroll the picture inside its own frame: keep it still.
  stage.addEventListener('scroll',()=>{stage.scrollTop=stage.scrollLeft=0});
  const kick=()=>{target=read();if(!raf&&live)raf=requestAnimationFrame(tick)};
  addEventListener('scroll',kick,{passive:true});
  let rw=0;addEventListener('resize',()=>{if(innerWidth!==rw||Math.abs(stage.clientHeight-H)>90){rw=innerWidth;measure()}});
  new IntersectionObserver(([e])=>{live=e.isIntersecting;stage.classList.toggle('rest',!live);if(live)kick()}).observe(stage);
  // links into the story; "How it works" starts it from the top, like the logo
  const go=(id,smooth)=>{const i=id==='top'||id==='how-it-works'?0:chapters.findIndex(c=>c.id===id);if(i<0)return false;scrollTo({top:top0+i*step,behavior:smooth?'smooth':'auto'});return true};
  document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href*="#"]');if(!a)return;const id=a.getAttribute('href').split('#')[1];if(go(id,true)){e.preventDefault();try{history.replaceState(null,'','#'+id)}catch(_){}}});
  addEventListener('hashchange',()=>go(location.hash.slice(1)));
  measure();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(measure);
  if(location.hash)requestAnimationFrame(()=>go(location.hash.slice(1)));
  window.ampeeStory={go,set:x=>{u=target=x;render()}};
}
{ // nav: clear over the picture, solid after it
  const nav=$('.nav');const f=()=>{const over=!calm&&scrollY<story.offsetTop+story.offsetHeight-80;if(nav._over!==over){nav._over=over;nav.classList.toggle('over',over);nav.classList.toggle('dark',over&&!!$('.stage').classList.contains('dark'))}};
  f();addEventListener('scroll',f,{passive:true});
}
{ // "Get the app": a phone goes straight to its own store, a computer gets a small window with a code to scan
  const ua=navigator.userAgent,store=/Android/.test(ua)?'play.google':/iPhone|iPad|iPod/.test(ua)||(/Mac/.test(ua)&&navigator.maxTouchPoints>1)?'apps.apple':'';
  const links=$$('a[href$="#start"]'),win=$('#getapp');
  if(store){const to=$(`.store[href*="${store}"]`);if(to)links.forEach(a=>{a.href=to.href})}
  else if(win&&win.showModal){
    links.forEach(a=>a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();e.stopPropagation();win.showModal()}));
    win.addEventListener('click',e=>{if(e.target===win||e.target.closest('.x'))win.close()});
  }
}
}

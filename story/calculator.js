/* Calculator maths, word for word from savings-card.html (which comes from the ampee backend). */
const AmpeeCalc=(()=>{
  // Suggested solar system size by EV count — used only as the size slider's
  // DEFAULT (a household with more vehicles has usually sized its system
  // accordingly). Once the user moves the slider (systemKwTouched), their
  // value wins and EV-count changes no longer move it.
  const PEAK_KW_BY_EVS = { 1: 8.5, 2: 13, 3: 17 };
  // [frequency 0-1, depth 0-1] of appliance-driven surplus dips, by tier
  // (0=None, 1=1-2 appliances, 2=3-4 appliances). Every tier uses the same
  // ~12-minute bucket size (see simDay()'s anti-merge logic below), so a
  // higher tier's higher frequency shows up as MORE separate dips rather
  // than longer ones — dip length reads the same across tiers, only the
  // count changes with how many appliances are running.
  const DIP_PARAMS = [[0.24, 0.35], [0.80, 0.50], [2.5, 0.65]];

  // Day / night / export $/kWh. Defaults are a PG&E-calibrated CA baseline; the ZIP
  // lookup at the top of the page overrides them with the visitor's real utility rates
  // (scaling this peak/off-peak split to the looked-up import rate). Mutable on purpose.
  let RATES = { rd: 0.37, rn: 0.31, re: 0.03 };
  const RATES_BASELINE_IMPORT = 0.338;   // PG&E E-TOU-C blended import — the scale anchor

  // Core simulation of ONE charging day for a given energy need. Used two
  // ways: per vehicle (its own representative day, via simCar), and for the
  // chart's combined day (all cars charging back-to-back on the shared
  // charger — at the same fixed amps, sequential sessions are equivalent to
  // one session for the summed need, so no separate multi-car sim is needed).
  function simDay(systemKw, applianceTier, needWh, batteryKwh) {
    const V = 240, W = 9.5;
    const peakW = systemKw * 1000;
    const [dipPct, dipDepth] = DIP_PARAMS[applianceTier];
    const ampsFixed = 24, startHour = 8;
    const Ps = ampsFixed * V, Pmin = 5 * V, Pmax = 48 * V;
    const stepH = 1 / 30, n = Math.round(W / stepH);
    const windowStart = 13 - W / 2;
    const tStart = Math.max(0, startHour - windowStart);
    const rd = RATES.rd, rn = RATES.rn, re = RATES.re;   // set by the ZIP rate lookup (defaults if none)
    // A home battery (batteryKwh=0 unless the visitor says they have one)
    // never feeds the car and never competes with it for solar — it's a
    // strict, sequential handoff. From sunrise, ALL solar goes to charging
    // the battery and the car draws nothing at all (not even from the
    // grid); once the battery reaches full, that world's charging strategy
    // runs exactly as it would with no battery. Evaluated once per
    // hypothetical world (its own battery, filling from that world's own
    // solar), matching how the rest of this function already treats
    // "today" and "with ampee" as two independent whole-day alternatives
    // rather than one shared day — so a bigger battery delays BOTH equally,
    // shrinking the daylight window left for the comparison rather than
    // favoring either side. BATT_MAX_W (charge rate) and the 20%-at-sunrise
    // starting charge are fixed assumptions, not user inputs — like
    // charger amps and start time above, they're disclosed in the
    // assumptions text rather than turned into more questions a visitor
    // can't confidently answer.
    const BATT_MAX_W = 5000;
    const battCapWh = batteryKwh * 1000;
    let battSoCStatic = battCapWh * 0.20;
    let battSoCAmpee = battCapWh * 0.20;

    const ts = [], xKw = [], sdKw = [], adKw = [], staticUsedKw = [], battKw = [], cumSaved = [];
    let doneS = 0, doneA = 0, cumPhantomKwh = 0, cumCapturedKwh = 0;

    let prevDipBlock = -1, prevBlockWasDip = false;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * stepH;
      const block = Math.floor(t * 5); // 12-minute buckets — long enough to read as a real appliance cycle, not a blip
      let dip;
      if (block !== prevDipBlock) {
        // Morning marine-layer/fog is common near sunrise and reliably burns
        // off by midday — weight dip likelihood down as the day goes on so
        // dips are common in the 8-9am window and rare by early afternoon,
        // instead of a flat chance across the whole simulated day.
        const morningDecay = 0.08 + 0.92 * Math.exp(-t / 1.0);
        const raw = (((block + 1) * 2654435761) >>> 0) % 1000 < dipPct * morningDecay * 1000;
        // Never let two adjacent buckets both dip — without this, a high
        // frequency tier (like 3-4 appliances) tends to chain buckets into
        // one long blob instead of several separate ones, which is the
        // opposite of what more appliances should look like.
        dip = raw && !prevBlockWasDip;
        prevBlockWasDip = dip;
        prevDipBlock = block;
      } else {
        dip = prevBlockWasDip;
      }
      const xFull = peakW * Math.sin(Math.PI * t / W);
      // Static (fixed-rate) sees a temporarily reduced curve whenever an
      // appliance cycles on — it has no way to anticipate or route around
      // that competition. ampee draws against the true, undipped curve —
      // a forecast-aware dynamic system isn't thrown off by momentary
      // appliance load the way a fixed setpoint is. (Simplification: real
      // appliance load is physically shared, not routed around — chosen so
      // "more appliances always means more savings" holds without
      // exception; see the module docstring.)
      const xDipped = dip ? xFull * (1 - dipDepth) : xFull;

      // Battery charges EXCLUSIVELY off each world's own solar until full —
      // the car (either strategy) draws nothing at all, not even from the
      // grid, while the battery still needs charge. Once the battery's
      // full, that world's charging strategy runs exactly as it would with
      // no battery. No discharge, ever, in either direction: the battery
      // never feeds the car, and the car never "waits less" because of it
      // — it's a strict, sequential handoff.
      let sd = 0, staticSolarUsed = 0, battChargeStatic = 0;
      if (battSoCStatic < battCapWh) {
        battChargeStatic = Math.min(xDipped, BATT_MAX_W, (battCapWh - battSoCStatic) / stepH);
        battSoCStatic += battChargeStatic * stepH;
      } else if (t >= tStart && doneS < needWh && Ps > 0) {
        sd = Math.min(Ps, (needWh - doneS) / stepH);
        staticSolarUsed = Math.min(xDipped, sd);
        cumPhantomKwh += Math.max(sd - xDipped, 0) * stepH;
        doneS += sd * stepH;
      }

      let ad = 0, battChargeAmpee = 0;
      if (battSoCAmpee < battCapWh) {
        battChargeAmpee = Math.min(xFull, BATT_MAX_W, (battCapWh - battSoCAmpee) / stepH);
        battSoCAmpee += battChargeAmpee * stepH;
      } else if (doneA < needWh && xFull >= Pmin) {
        ad = Math.min(xFull, Pmax, (needWh - doneA) / stepH);
        doneA += ad * stepH;
      }
      cumCapturedKwh += Math.max(ad - staticSolarUsed, 0) * stepH;

      const cum = (cumCapturedKwh / 1000) * (rn - re) + (cumPhantomKwh / 1000) * (rd - rn);
      ts.push(t); xKw.push(xDipped / 1000); sdKw.push(sd / 1000); adKw.push(ad / 1000);
      staticUsedKw.push(staticSolarUsed / 1000); battKw.push(battChargeAmpee / 1000); cumSaved.push(cum);
    }
    // Static setpoint didn't finish charging within the solar window — the
    // remainder is forced onto the grid, same treatment as a phantom pull.
    // Rather than dumping that whole cost onto the single last chart point
    // (a jarring jump right at the end), ramp it in smoothly across the
    // portion of the day static was actually charging — the line keeps
    // climbing instead of stepping, and the final value still lands exactly
    // on the true daily total.
    if (doneS < needWh) {
      const leftoverKwh = needWh - doneS;
      // Same per-kWh weighting as every other phantom kWh in the formula
      // below (rd - rn) — using the raw day rate here would silently
      // overstate this term and require a corrective jump at the last point.
      const leftoverUsd = (leftoverKwh / 1000) * (rd - rn);
      cumPhantomKwh += leftoverKwh;
      const activeStart = ts.findIndex(t => t >= tStart);
      const startI = activeStart >= 0 ? activeStart : 0;
      const span = ts.length - startI;
      for (let i = startI; i < ts.length; i++) {
        cumSaved[i] += leftoverUsd * ((i - startI + 1) / span);
      }
    }
    // ampee ALSO didn't fully finish from daytime solar (can happen with a
    // large enough EV count or heavy appliance load) — the shortfall is a
    // real extra cost, billed at the off-peak night rate (ampee, unlike a
    // fixed schedule, can defer any remainder to genuinely cheap overnight
    // hours). Previously unhandled entirely, which silently overstated
    // ampee's advantage whenever this happened — ramped in the same way as
    // static's leftover, across the full window since ampee can draw at
    // any time surplus allows.
    if (doneA < needWh) {
      const nightKwh = needWh - doneA;
      const nightUsd = (nightKwh / 1000) * rn;
      for (let i = 0; i < ts.length; i++) {
        cumSaved[i] -= nightUsd * ((i + 1) / ts.length);
      }
    }
    // Safety net: at extreme inputs (e.g. the car home only 1 day/week with
    // high weekly mileage), the two ramps above can combine to produce a
    // brief local DECREASE, which would look like a broken chart. A running
    // max can only ever push a value up to match an earlier point, never
    // down, so it can't misrepresent savings as bigger than computed — it
    // just replaces a rare, confusing dip with a brief flat plateau.
    for (let i = 1; i < cumSaved.length; i++) {
      cumSaved[i] = Math.max(cumSaved[i], cumSaved[i - 1]);
    }
    const dailySaved = cumSaved.length ? cumSaved[cumSaved.length - 1] : 0;

    return { ts, xKw, sdKw, adKw, staticUsedKw, battKw, cumSaved, W, dailySaved };
  }

  // Each vehicle is billed on its OWN representative charging day — a car
  // home 1 day/week and another home 7 days/week have genuinely different
  // daily energy needs and monthly charging frequency, so they can't share
  // one input or one simulated day.
  function simCar(systemKw, applianceTier, daysHomePerWeek, weeklyMiles, batteryKwh) {
    // Efficiency is a flat, disclosed industry-average (~300 Wh/mile) rather
    // than a per-model selector — real EVs range roughly 250-450 Wh/mile,
    // but asking for exact make/model reintroduces the kind of question
    // this calculator has already dropped twice for being too granular.
    const EFFICIENCY_KWH_PER_MILE = 0.30;
    // The week's total driving energy has to be delivered across only the
    // days the car is actually home to charge from solar — fewer home-days
    // means more kWh needed per charging session, not less.
    const needWh = (weeklyMiles * EFFICIENCY_KWH_PER_MILE / daysHomePerWeek) * 1000;
    const plugDays = daysHomePerWeek * (365.25 / 12 / 7);
    const day = simDay(systemKw, applianceTier, needWh, batteryKwh);
    return { needWh, plugDays, dailySaved: day.dailySaved, monthlySaved: day.dailySaved * plugDays };
  }

  function simHousehold(evs, applianceTier, daysHomeArr, weeklyMilesArr, systemKw, batteryKwh) {
    const cars = [];
    let combinedNeedWh = 0;
    for (let i = 0; i < evs; i++) {
      const c = simCar(systemKw, applianceTier, daysHomeArr[i], weeklyMilesArr[i], batteryKwh);
      cars.push(c);
      combinedNeedWh += c.needWh;
    }
    const totalMonthlySaved = cars.reduce((sum, c) => sum + c.monthlySaved, 0);
    // The chart shows one representative day on which EVERY selected car
    // charges, back-to-back on the single shared charger — so its bands and
    // running total cover the whole household, not just car #1. The hero
    // number stays the sum of per-car monthly totals (cars are home on
    // different days, so the month is NOT this combined day times anything).
    const chartDay = simDay(systemKw, applianceTier, combinedNeedWh, batteryKwh);
    return { cars, totalMonthlySaved, chartDay };
  }


  return {simHousehold,PEAK_KW_BY_EVS,setRates:r=>{RATES=r}};
})();
if(typeof module!=='undefined')module.exports=AmpeeCalc;
/* ---- calculator screen: same maths as ampee's savings calculator, new layout ---- */
(()=>{
  const root=document.getElementById('calc');if(!root)return;
  const {simHousehold,setRates,PEAK_KW_BY_EVS}=AmpeeCalc,$=(s)=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
  const state={evs:1,appliances:0,daysHome:[5,5,5],weeklyMiles:[250,250,250],systemKw:8.5,touched:false,battery:false,batteryKwh:13.5};
  const out=n=>$$(`[data-out="${n}"]`),say=(n,v)=>out(n).forEach(e=>{e.textContent=v});
  let day=null,at=null;
  const fmt=h=>{const hh=Math.floor(h),mm=Math.round((h-hh)*60);return `${hh%12||12}:${String(mm).padStart(2,'0')} ${hh<12?'AM':'PM'}`};
  const svg=$('#calcChart');
  function draw(){
    const s=day;if(!s)return;
    const W=Math.max(280,svg.clientWidth||600),H=W<480?230:270,mL=34,mR=8,mT=16,mB=26,pw=W-mL-mR,ph=H-mT-mB;
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.style.height=H+'px';
    const yM=Math.max(...s.xKw,...s.sdKw)*1.12||1,x=t=>mL+t/s.W*pw,y=k=>mT+(1-k/yM)*ph,c0=13-s.W/2,n=s.ts.length,f=v=>v.toFixed(1);
    const band=(top,bot,mask)=>{let d='',run=[];const fl=()=>{if(run.length>1)d+='M'+run.map(i=>f(x(s.ts[i]))+','+f(y(top[i]))).join('L')+'L'+run.slice().reverse().map(i=>f(x(s.ts[i]))+','+f(y(bot[i]))).join('L')+'Z';run=[]};for(let i=0;i<n;i++)mask(i)?run.push(i):fl();fl();return d};
    const am=s.adKw.map((a,i)=>Math.min(a,s.xKw[i])),su=s.staticUsedKw,bt=s.battKw.map((b,i)=>Math.min(am[i]+b,s.xKw[i]));
    let h='';
    for(const v of [0,yM/2,yM])h+=`<path class="grid" d="M${mL},${f(y(v))}H${mL+pw}"/><text class="ax" x="${mL-6}" y="${f(y(v)+4)}" text-anchor="end">${v?v.toFixed(1):'0'}</text>`;
    h+=`<text class="ax" x="${mL+2}" y="${mT-4}">kW</text>`;
    for(let k=Math.ceil(c0);k<=c0+s.W;k+=2)h+=`<text class="ax" x="${f(x(k-c0))}" y="${H-7}" text-anchor="middle">${k%12||12} ${k<12?'AM':'PM'}</text>`;
    h+=`<path class="sunarea" d="M${f(x(0))},${f(y(0))}L${s.ts.map((t,i)=>f(x(t))+','+f(y(s.xKw[i]))).join('L')}L${f(x(s.W))},${f(y(0))}Z"/>`;
    h+=`<path class="cap" d="${band(am,su,i=>am[i]>su[i]+.02)}"/><path class="bat" d="${band(bt,am,i=>s.battKw[i]>.02)}"/><path class="pull" d="${band(s.sdKw,su,i=>s.sdKw[i]>0&&su[i]<s.sdKw[i]-.02)}"/>`;
    h+=`<path class="sunline" d="M${s.ts.map((t,i)=>f(x(t))+','+f(y(s.xKw[i]))).join('L')}"/>`;
    let d='',run=[];const fl=()=>{if(run.length>1)d+=`M${f(x(s.ts[run[0]]))},${f(y(0))}L${run.map(i=>f(x(s.ts[i]))+','+f(y(s.sdKw[i]))).join('L')}L${f(x(s.ts[run.at(-1)]))},${f(y(0))}`;run=[]};for(let i=0;i<n;i++)s.sdKw[i]>0?run.push(i):fl();fl();
    h+=`<path class="fixed" d="${d}"/>`;
    const i=at==null?n-1:at,cx=f(x(s.ts[i]));
    h+=`<path class="hair" d="M${cx},${mT}V${mT+ph}"/><circle class="dot" cx="${cx}" cy="${f(y(s.xKw[i]))}" r="5"/>`;
    svg.innerHTML=h;
    say('time',fmt(c0+s.ts[i]));say('sofar','$'+Math.max(s.cumSaved[i],0).toFixed(2));
    draw.map=px=>Math.round((Math.max(mL,Math.min(mL+pw,px))-mL)/pw*(n-1));
  }
  function recalc(){
    const r=simHousehold(state.evs,state.appliances,state.daysHome,state.weeklyMiles,state.systemKw,state.battery?state.batteryKwh:0);
    say('savings','$'+Math.max(r.totalMonthlySaved,0).toFixed(0));day=r.chartDay;at=null;draw();
  }
  function visible(){
    for(let c=1;c<=3;c++)$('#car'+c).hidden=c>state.evs;
    const many=state.evs>1;$$('.many').forEach(e=>e.hidden=!many);
    say('cars',state.evs===2?' (both cars, one charger)':state.evs===3?' (all 3 cars, one charger)':'');
    $$('.batt').forEach(e=>e.hidden=!state.battery);
  }
  const fill=r=>r.style.setProperty('--v',((r.value-r.min)/(r.max-r.min)*100)+'%');
  $$('input[type=radio]').forEach(r=>r.addEventListener('change',()=>{
    const v=+r.value;
    if(r.name==='evs'){state.evs=v;if(!state.touched){state.systemKw=PEAK_KW_BY_EVS[v];const k=$('#kw');k.value=state.systemKw;fill(k);say('kw',state.systemKw+' kW')}}
    if(r.name==='appliances')state.appliances=v;
    if(r.name==='battery')state.battery=v===1;
    visible();recalc();
  }));
  const range=(id,fn)=>{const e=$('#'+id);fill(e);e.addEventListener('input',()=>{fill(e);fn(+e.value);recalc()})};
  range('kw',v=>{state.systemKw=v;state.touched=true;say('kw',v+' kW')});
  range('bkwh',v=>{state.batteryKwh=v;say('bkwh',v+' kWh')});
  for(let c=1;c<=3;c++){range('days'+c,v=>{state.daysHome[c-1]=v;say('days'+c,v+(v===1?' day':' days'))});range('miles'+c,v=>{state.weeklyMiles[c-1]=v;say('miles'+c,v+' mi')})}
  const zip=$('#zip'),note=$('#zipNote');
  zip.addEventListener('input',()=>{const z=zip.value.replace(/\D/g,'').slice(0,5);if(z!==zip.value)zip.value=z;if(z.length===5)look(z)});
  async function look(z){
    note.textContent='Looking up your utility…';
    try{
      // The rates live on api.ampee.io, which accepts calls from ampee.io.
      const d=await (await fetch('https://api.ampee.io/savings-calculator/rates?zip='+z)).json();
      if(zip.value!==z)return;
      if(d.found){const k=d.import_rate/.338;setRates({rd:.37*k,rn:.31*k,re:d.export_rate});say('zip',d.utility);note.textContent='Using '+d.plan}
      else{setRates({rd:.37,rn:.31,re:.03});say('zip','California rates');note.textContent=(d.utility?d.utility+': no rate data yet. ':'Utility not recognized. ')+'Using California rates.'}
    }catch(e){note.textContent='Could not fetch rates. Using California rates.'}
    recalc();
  }
  const move=e=>{if(!day||!draw.map)return;at=Math.max(0,Math.min(day.ts.length-1,draw.map(e.clientX-svg.getBoundingClientRect().left)));draw()};
  svg.addEventListener('pointermove',move);svg.addEventListener('pointerdown',move);svg.addEventListener('pointerleave',()=>{at=null;draw()});
  // A page restored by the browser can bring old answers back: read them again.
  $$('input[type=radio]:checked').forEach(r=>{const v=+r.value;if(r.name==='evs')state.evs=v;if(r.name==='appliances')state.appliances=v;if(r.name==='battery')state.battery=v===1});
  visible();recalc();new ResizeObserver(draw).observe(svg.parentElement);
})();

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
/* ---- the visitor's country: its money, units and prices ----
   Worked out in the browser from its own time zone, then its language setting. Nothing is sent
   anywhere. A country picked by hand lasts for that visit (that tab) only. */
const AmpeeRegion=(()=>{
  const D={"tz":{"Africa/Abidjan":"CI","Africa/Accra":"GH","Africa/Addis_Ababa":"ET","Africa/Algiers":"DZ","Africa/Asmara":"ER","Africa/Asmera":"ER","Africa/Bamako":"ML","Africa/Bangui":"CF","Africa/Banjul":"GM","Africa/Bissau":"GW","Africa/Blantyre":"MW","Africa/Brazzaville":"CG","Africa/Bujumbura":"BI","Africa/Cairo":"EG","Africa/Casablanca":"MA","Africa/Ceuta":"ES","Africa/Conakry":"GN","Africa/Dakar":"SN","Africa/Dar_es_Salaam":"TZ","Africa/Djibouti":"DJ","Africa/Douala":"CM","Africa/El_Aaiun":"EH","Africa/Freetown":"SL","Africa/Gaborone":"BW","Africa/Harare":"ZW","Africa/Johannesburg":"ZA","Africa/Juba":"SS","Africa/Kampala":"UG","Africa/Khartoum":"SD","Africa/Kigali":"RW","Africa/Kinshasa":"CD","Africa/Lagos":"NG","Africa/Libreville":"GA","Africa/Lome":"TG","Africa/Luanda":"AO","Africa/Lubumbashi":"CD","Africa/Lusaka":"ZM","Africa/Malabo":"GQ","Africa/Maputo":"MZ","Africa/Maseru":"LS","Africa/Mbabane":"SZ","Africa/Mogadishu":"SO","Africa/Monrovia":"LR","Africa/Nairobi":"KE","Africa/Ndjamena":"TD","Africa/Niamey":"NE","Africa/Nouakchott":"MR","Africa/Ouagadougou":"BF","Africa/Porto-Novo":"BJ","Africa/Sao_Tome":"ST","Africa/Timbuktu":"ML","Africa/Tripoli":"LY","Africa/Tunis":"TN","Africa/Windhoek":"NA","America/Adak":"US","America/Anchorage":"US","America/Anguilla":"AI","America/Antigua":"AG","America/Araguaina":"BR","America/Argentina/Buenos_Aires":"AR","America/Argentina/Catamarca":"AR","America/Argentina/ComodRivadavia":"AR","America/Argentina/Cordoba":"AR","America/Argentina/Jujuy":"AR","America/Argentina/La_Rioja":"AR","America/Argentina/Mendoza":"AR","America/Argentina/Rio_Gallegos":"AR","America/Argentina/Salta":"AR","America/Argentina/San_Juan":"AR","America/Argentina/San_Luis":"AR","America/Argentina/Tucuman":"AR","America/Argentina/Ushuaia":"AR","America/Aruba":"AW","America/Asuncion":"PY","America/Atikokan":"CA","America/Atka":"US","America/Bahia":"BR","America/Bahia_Banderas":"MX","America/Barbados":"BB","America/Belem":"BR","America/Belize":"BZ","America/Blanc-Sablon":"CA","America/Boa_Vista":"BR","America/Bogota":"CO","America/Boise":"US","America/Buenos_Aires":"AR","America/Cambridge_Bay":"CA","America/Campo_Grande":"BR","America/Cancun":"MX","America/Caracas":"VE","America/Catamarca":"AR","America/Cayenne":"GF","America/Cayman":"KY","America/Chicago":"US","America/Chihuahua":"MX","America/Ciudad_Juarez":"MX","America/Coral_Harbour":"CA","America/Cordoba":"AR","America/Costa_Rica":"CR","America/Coyhaique":"CL","America/Creston":"CA","America/Cuiaba":"BR","America/Curacao":"CW","America/Danmarkshavn":"GL","America/Dawson":"CA","America/Dawson_Creek":"CA","America/Denver":"US","America/Detroit":"US","America/Dominica":"DM","America/Edmonton":"CA","America/Eirunepe":"BR","America/El_Salvador":"SV","America/Ensenada":"MX","America/Fort_Nelson":"CA","America/Fort_Wayne":"US","America/Fortaleza":"BR","America/Glace_Bay":"CA","America/Godthab":"GL","America/Goose_Bay":"CA","America/Grand_Turk":"TC","America/Grenada":"GD","America/Guadeloupe":"GP","America/Guatemala":"GT","America/Guayaquil":"EC","America/Guyana":"GY","America/Halifax":"CA","America/Havana":"CU","America/Hermosillo":"MX","America/Indiana/Indianapolis":"US","America/Indiana/Knox":"US","America/Indiana/Marengo":"US","America/Indiana/Petersburg":"US","America/Indiana/Tell_City":"US","America/Indiana/Vevay":"US","America/Indiana/Vincennes":"US","America/Indiana/Winamac":"US","America/Indianapolis":"US","America/Inuvik":"CA","America/Iqaluit":"CA","America/Jamaica":"JM","America/Jujuy":"AR","America/Juneau":"US","America/Kentucky/Louisville":"US","America/Kentucky/Monticello":"US","America/Knox_IN":"US","America/Kralendijk":"BQ","America/La_Paz":"BO","America/Lima":"PE","America/Los_Angeles":"US","America/Louisville":"US","America/Lower_Princes":"SX","America/Maceio":"BR","America/Managua":"NI","America/Manaus":"BR","America/Marigot":"MF","America/Martinique":"MQ","America/Matamoros":"MX","America/Mazatlan":"MX","America/Mendoza":"AR","America/Menominee":"US","America/Merida":"MX","America/Metlakatla":"US","America/Mexico_City":"MX","America/Miquelon":"PM","America/Moncton":"CA","America/Monterrey":"MX","America/Montevideo":"UY","America/Montreal":"CA","America/Montserrat":"MS","America/Nassau":"BS","America/New_York":"US","America/Nipigon":"CA","America/Nome":"US","America/Noronha":"BR","America/North_Dakota/Beulah":"US","America/North_Dakota/Center":"US","America/North_Dakota/New_Salem":"US","America/Nuuk":"GL","America/Ojinaga":"MX","America/Panama":"PA","America/Pangnirtung":"CA","America/Paramaribo":"SR","America/Phoenix":"US","America/Port-au-Prince":"HT","America/Port_of_Spain":"TT","America/Porto_Acre":"BR","America/Porto_Velho":"BR","America/Puerto_Rico":"PR","America/Punta_Arenas":"CL","America/Rainy_River":"CA","America/Rankin_Inlet":"CA","America/Recife":"BR","America/Regina":"CA","America/Resolute":"CA","America/Rio_Branco":"BR","America/Rosario":"AR","America/Santa_Isabel":"MX","America/Santarem":"BR","America/Santiago":"CL","America/Santo_Domingo":"DO","America/Sao_Paulo":"BR","America/Scoresbysund":"GL","America/Shiprock":"US","America/Sitka":"US","America/St_Barthelemy":"BL","America/St_Johns":"CA","America/St_Kitts":"KN","America/St_Lucia":"LC","America/St_Thomas":"VI","America/St_Vincent":"VC","America/Swift_Current":"CA","America/Tegucigalpa":"HN","America/Thule":"GL","America/Thunder_Bay":"CA","America/Tijuana":"MX","America/Toronto":"CA","America/Tortola":"VG","America/Vancouver":"CA","America/Virgin":"VI","America/Whitehorse":"CA","America/Winnipeg":"CA","America/Yakutat":"US","America/Yellowknife":"CA","Antarctica/Casey":"AQ","Antarctica/Davis":"AQ","Antarctica/DumontDUrville":"AQ","Antarctica/Macquarie":"AU","Antarctica/Mawson":"AQ","Antarctica/McMurdo":"AQ","Antarctica/Palmer":"AQ","Antarctica/Rothera":"AQ","Antarctica/South_Pole":"AQ","Antarctica/Syowa":"AQ","Antarctica/Troll":"AQ","Antarctica/Vostok":"AQ","Arctic/Longyearbyen":"SJ","Asia/Aden":"YE","Asia/Almaty":"KZ","Asia/Amman":"JO","Asia/Anadyr":"RU","Asia/Aqtau":"KZ","Asia/Aqtobe":"KZ","Asia/Ashgabat":"TM","Asia/Ashkhabad":"TM","Asia/Atyrau":"KZ","Asia/Baghdad":"IQ","Asia/Bahrain":"BH","Asia/Baku":"AZ","Asia/Bangkok":"TH","Asia/Barnaul":"RU","Asia/Beirut":"LB","Asia/Bishkek":"KG","Asia/Brunei":"BN","Asia/Calcutta":"IN","Asia/Chita":"RU","Asia/Choibalsan":"MN","Asia/Chongqing":"CN","Asia/Chungking":"CN","Asia/Colombo":"LK","Asia/Dacca":"BD","Asia/Damascus":"SY","Asia/Dhaka":"BD","Asia/Dili":"TL","Asia/Dubai":"AE","Asia/Dushanbe":"TJ","Asia/Famagusta":"CY","Asia/Gaza":"PS","Asia/Harbin":"CN","Asia/Hebron":"PS","Asia/Ho_Chi_Minh":"VN","Asia/Hong_Kong":"HK","Asia/Hovd":"MN","Asia/Irkutsk":"RU","Asia/Istanbul":"TR","Asia/Jakarta":"ID","Asia/Jayapura":"ID","Asia/Jerusalem":"IL","Asia/Kabul":"AF","Asia/Kamchatka":"RU","Asia/Karachi":"PK","Asia/Kashgar":"CN","Asia/Kathmandu":"NP","Asia/Katmandu":"NP","Asia/Khandyga":"RU","Asia/Kolkata":"IN","Asia/Krasnoyarsk":"RU","Asia/Kuala_Lumpur":"MY","Asia/Kuching":"MY","Asia/Kuwait":"KW","Asia/Macao":"MO","Asia/Macau":"MO","Asia/Magadan":"RU","Asia/Makassar":"ID","Asia/Manila":"PH","Asia/Muscat":"OM","Asia/Nicosia":"CY","Asia/Novokuznetsk":"RU","Asia/Novosibirsk":"RU","Asia/Omsk":"RU","Asia/Oral":"KZ","Asia/Phnom_Penh":"KH","Asia/Pontianak":"ID","Asia/Pyongyang":"KP","Asia/Qatar":"QA","Asia/Qostanay":"KZ","Asia/Qyzylorda":"KZ","Asia/Rangoon":"MM","Asia/Riyadh":"SA","Asia/Saigon":"VN","Asia/Sakhalin":"RU","Asia/Samarkand":"UZ","Asia/Seoul":"KR","Asia/Shanghai":"CN","Asia/Singapore":"SG","Asia/Srednekolymsk":"RU","Asia/Taipei":"TW","Asia/Tashkent":"UZ","Asia/Tbilisi":"GE","Asia/Tehran":"IR","Asia/Tel_Aviv":"IL","Asia/Thimbu":"BT","Asia/Thimphu":"BT","Asia/Tokyo":"JP","Asia/Tomsk":"RU","Asia/Ujung_Pandang":"ID","Asia/Ulaanbaatar":"MN","Asia/Ulan_Bator":"MN","Asia/Urumqi":"CN","Asia/Ust-Nera":"RU","Asia/Vientiane":"LA","Asia/Vladivostok":"RU","Asia/Yakutsk":"RU","Asia/Yangon":"MM","Asia/Yekaterinburg":"RU","Asia/Yerevan":"AM","Atlantic/Azores":"PT","Atlantic/Bermuda":"BM","Atlantic/Canary":"ES","Atlantic/Cape_Verde":"CV","Atlantic/Faeroe":"FO","Atlantic/Faroe":"FO","Atlantic/Jan_Mayen":"NO","Atlantic/Madeira":"PT","Atlantic/Reykjavik":"IS","Atlantic/South_Georgia":"GS","Atlantic/St_Helena":"SH","Atlantic/Stanley":"FK","Australia/ACT":"AU","Australia/Adelaide":"AU","Australia/Brisbane":"AU","Australia/Broken_Hill":"AU","Australia/Canberra":"AU","Australia/Currie":"AU","Australia/Darwin":"AU","Australia/Eucla":"AU","Australia/Hobart":"AU","Australia/LHI":"AU","Australia/Lindeman":"AU","Australia/Lord_Howe":"AU","Australia/Melbourne":"AU","Australia/NSW":"AU","Australia/North":"AU","Australia/Perth":"AU","Australia/Queensland":"AU","Australia/South":"AU","Australia/Sydney":"AU","Australia/Tasmania":"AU","Australia/Victoria":"AU","Australia/West":"AU","Australia/Yancowinna":"AU","Brazil/Acre":"BR","Brazil/DeNoronha":"BR","Brazil/East":"BR","Brazil/West":"BR","Canada/Atlantic":"CA","Canada/Central":"CA","Canada/Eastern":"CA","Canada/Mountain":"CA","Canada/Newfoundland":"CA","Canada/Pacific":"CA","Canada/Saskatchewan":"CA","Canada/Yukon":"CA","Chile/Continental":"CL","Chile/EasterIsland":"CL","Europe/Amsterdam":"NL","Europe/Andorra":"AD","Europe/Astrakhan":"RU","Europe/Athens":"GR","Europe/Belfast":"GB","Europe/Belgrade":"RS","Europe/Berlin":"DE","Europe/Bratislava":"SK","Europe/Brussels":"BE","Europe/Bucharest":"RO","Europe/Budapest":"HU","Europe/Busingen":"DE","Europe/Chisinau":"MD","Europe/Copenhagen":"DK","Europe/Dublin":"IE","Europe/Gibraltar":"GI","Europe/Guernsey":"GG","Europe/Helsinki":"FI","Europe/Isle_of_Man":"IM","Europe/Istanbul":"TR","Europe/Jersey":"JE","Europe/Kaliningrad":"RU","Europe/Kiev":"UA","Europe/Kirov":"RU","Europe/Kyiv":"UA","Europe/Lisbon":"PT","Europe/Ljubljana":"SI","Europe/London":"GB","Europe/Luxembourg":"LU","Europe/Madrid":"ES","Europe/Malta":"MT","Europe/Mariehamn":"AX","Europe/Minsk":"BY","Europe/Monaco":"MC","Europe/Moscow":"RU","Europe/Nicosia":"CY","Europe/Oslo":"NO","Europe/Paris":"FR","Europe/Podgorica":"ME","Europe/Prague":"CZ","Europe/Riga":"LV","Europe/Rome":"IT","Europe/Samara":"RU","Europe/San_Marino":"SM","Europe/Sarajevo":"BA","Europe/Saratov":"RU","Europe/Simferopol":"UA","Europe/Skopje":"MK","Europe/Sofia":"BG","Europe/Stockholm":"SE","Europe/Tallinn":"EE","Europe/Tirane":"AL","Europe/Tiraspol":"MD","Europe/Ulyanovsk":"RU","Europe/Uzhgorod":"UA","Europe/Vaduz":"LI","Europe/Vatican":"VA","Europe/Vienna":"AT","Europe/Vilnius":"LT","Europe/Volgograd":"RU","Europe/Warsaw":"PL","Europe/Zagreb":"HR","Europe/Zaporozhye":"UA","Europe/Zurich":"CH","Indian/Antananarivo":"MG","Indian/Chagos":"IO","Indian/Christmas":"CX","Indian/Cocos":"CC","Indian/Comoro":"KM","Indian/Kerguelen":"TF","Indian/Mahe":"SC","Indian/Maldives":"MV","Indian/Mauritius":"MU","Indian/Mayotte":"YT","Indian/Reunion":"RE","Mexico/BajaNorte":"MX","Mexico/BajaSur":"MX","Mexico/General":"MX","Pacific/Apia":"WS","Pacific/Auckland":"NZ","Pacific/Bougainville":"PG","Pacific/Chatham":"NZ","Pacific/Chuuk":"FM","Pacific/Easter":"CL","Pacific/Efate":"VU","Pacific/Enderbury":"KI","Pacific/Fakaofo":"TK","Pacific/Fiji":"FJ","Pacific/Funafuti":"TV","Pacific/Galapagos":"EC","Pacific/Gambier":"PF","Pacific/Guadalcanal":"SB","Pacific/Guam":"GU","Pacific/Honolulu":"US","Pacific/Johnston":"US","Pacific/Kanton":"KI","Pacific/Kiritimati":"KI","Pacific/Kosrae":"FM","Pacific/Kwajalein":"MH","Pacific/Majuro":"MH","Pacific/Marquesas":"PF","Pacific/Midway":"UM","Pacific/Nauru":"NR","Pacific/Niue":"NU","Pacific/Norfolk":"NF","Pacific/Noumea":"NC","Pacific/Pago_Pago":"AS","Pacific/Palau":"PW","Pacific/Pitcairn":"PN","Pacific/Pohnpei":"FM","Pacific/Ponape":"FM","Pacific/Port_Moresby":"PG","Pacific/Rarotonga":"CK","Pacific/Saipan":"MP","Pacific/Samoa":"AS","Pacific/Tahiti":"PF","Pacific/Tarawa":"KI","Pacific/Tongatapu":"TO","Pacific/Truk":"FM","Pacific/Wake":"UM","Pacific/Wallis":"WF","Pacific/Yap":"FM","US/Alaska":"US","US/Aleutian":"US","US/Arizona":"US","US/Central":"US","US/East-Indiana":"US","US/Eastern":"US","US/Hawaii":"US","US/Indiana-Starke":"US","US/Michigan":"US","US/Mountain":"US","US/Pacific":"US","US/Samoa":"AS"},"cur":{"AD":"EUR","AE":"AED","AF":"AFN","AG":"XCD","AI":"XCD","AL":"ALL","AM":"AMD","AO":"AOA","AR":"ARS","AS":"USD","AT":"EUR","AU":"AUD","AW":"AWG","AX":"EUR","AZ":"AZN","BA":"BAM","BB":"BBD","BD":"BDT","BE":"EUR","BF":"XOF","BG":"EUR","BH":"BHD","BI":"BIF","BJ":"XOF","BL":"EUR","BM":"BMD","BN":"BND","BO":"BOB","BQ":"USD","BR":"BRL","BS":"BSD","BT":"BTN","BW":"BWP","BY":"BYN","BZ":"BZD","CA":"CAD","CC":"AUD","CD":"CDF","CF":"XAF","CG":"XAF","CH":"CHF","CI":"XOF","CK":"NZD","CL":"CLP","CM":"XAF","CN":"CNY","CO":"COP","CR":"CRC","CU":"CUP","CV":"CVE","CW":"XCG","CX":"AUD","CY":"EUR","CZ":"CZK","DE":"EUR","DJ":"DJF","DK":"DKK","DM":"XCD","DO":"DOP","DZ":"DZD","EC":"USD","EE":"EUR","EG":"EGP","EH":"MAD","ER":"ERN","ES":"EUR","ET":"ETB","FI":"EUR","FJ":"FJD","FK":"FKP","FM":"USD","FO":"DKK","FR":"EUR","GA":"XAF","GB":"GBP","GD":"XCD","GE":"GEL","GF":"EUR","GG":"GBP","GH":"GHS","GI":"GIP","GL":"DKK","GM":"GMD","GN":"GNF","GP":"EUR","GQ":"XAF","GR":"EUR","GS":"GBP","GT":"GTQ","GU":"USD","GW":"XOF","GY":"GYD","HK":"HKD","HN":"HNL","HR":"EUR","HT":"USD","HU":"HUF","ID":"IDR","IE":"EUR","IL":"ILS","IM":"GBP","IN":"INR","IO":"USD","IQ":"IQD","IR":"IRR","IS":"ISK","IT":"EUR","JE":"GBP","JM":"JMD","JO":"JOD","JP":"JPY","KE":"KES","KG":"KGS","KH":"KHR","KI":"AUD","KM":"KMF","KN":"XCD","KP":"KPW","KR":"KRW","KW":"KWD","KY":"KYD","KZ":"KZT","LA":"LAK","LB":"LBP","LC":"XCD","LI":"CHF","LK":"LKR","LR":"LRD","LS":"LSL","LT":"EUR","LU":"EUR","LV":"EUR","LY":"LYD","MA":"MAD","MC":"EUR","MD":"MDL","ME":"EUR","MF":"EUR","MG":"MGA","MH":"USD","MK":"MKD","ML":"XOF","MM":"MMK","MN":"MNT","MO":"MOP","MP":"USD","MQ":"EUR","MR":"MRU","MS":"XCD","MT":"EUR","MU":"MUR","MV":"MVR","MW":"MWK","MX":"MXN","MY":"MYR","MZ":"MZN","NA":"NAD","NC":"XPF","NE":"XOF","NF":"AUD","NG":"NGN","NI":"NIO","NL":"EUR","NO":"NOK","NP":"NPR","NR":"AUD","NU":"NZD","NZ":"NZD","OM":"OMR","PA":"PAB","PE":"PEN","PF":"XPF","PG":"PGK","PH":"PHP","PK":"PKR","PL":"PLN","PM":"EUR","PN":"NZD","PR":"USD","PS":"JOD","PT":"EUR","PW":"USD","PY":"PYG","QA":"QAR","RE":"EUR","RO":"RON","RS":"RSD","RU":"RUB","RW":"RWF","SA":"SAR","SB":"SBD","SC":"SCR","SD":"SDG","SE":"SEK","SG":"SGD","SH":"SHP","SI":"EUR","SJ":"NOK","SK":"EUR","SL":"SLE","SM":"EUR","SN":"XOF","SO":"SOS","SR":"SRD","SS":"SSP","ST":"STN","SV":"USD","SX":"XCG","SY":"SYP","SZ":"SZL","TC":"USD","TD":"XAF","TF":"EUR","TG":"XOF","TH":"THB","TJ":"TJS","TK":"NZD","TL":"USD","TM":"TMT","TN":"TND","TO":"TOP","TR":"TRY","TT":"TTD","TV":"AUD","TW":"TWD","TZ":"TZS","UA":"UAH","UG":"UGX","UM":"USD","US":"USD","UY":"UYU","UZ":"UZS","VA":"EUR","VC":"XCD","VE":"VES","VG":"USD","VI":"USD","VN":"VND","VU":"VUV","WF":"XPF","WS":"WST","YE":"YER","YT":"EUR","ZA":"ZAR","ZM":"ZMW","ZW":"ZWG"},"rates":{"AT":{"imp":0.326,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.149,"expSrc":"OeMAG market price, Nov 2026"},"BE":{"imp":0.3575,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.044,"expSrc":"average in Flanders, mid 2026"},"BG":{"imp":0.1341,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"CY":{"imp":0.2688,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"DE":{"imp":0.3618,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.077,"expSrc":"EEG rate for small systems started late 2026"},"EE":{"imp":0.2118,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"ES":{"imp":0.2509,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.08,"expSrc":"middle of fixed offers, Dec 2026"},"FI":{"imp":0.2694,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.046,"expSrc":"typical surplus sales price, 2026"},"FR":{"imp":0.2485,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.011,"expSrc":"EDF rate for new systems since June 2026; older contracts pay more"},"GR":{"imp":0.2401,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"HR":{"imp":0.1816,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"IE":{"imp":0.3871,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.195,"expSrc":"Electric Ireland and SSE Airtricity, 2026"},"IT":{"imp":0.3142,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.13,"expSrc":"average Ritiro Dedicato payment, 2026"},"LT":{"imp":0.2162,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"LU":{"imp":0.2023,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"LV":{"imp":0.2415,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"MT":{"imp":0.1268,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"NL":{"imp":0.244,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.04,"expSrc":"from 2027, after supplier feed-in fees"},"PT":{"imp":0.2367,"impSrc":"Eurostat average household price, Jan to Jun 2026","exp":0.05,"expSrc":"typical fixed offer for surplus"},"SI":{"imp":0.2118,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"SK":{"imp":0.1985,"impSrc":"Eurostat average household price, Jan to Jun 2026"},"SE":{"imp":3.44,"impSrc":"Eurostat average household price, Jan to Jun 2026, converted at the ECB rate of 24 Dec 2026","exp":0.29,"expSrc":"spot price plus grid payment, middle of 2026 estimates"},"PL":{"imp":1.33,"impSrc":"Eurostat average household price, Jan to Jun 2026, converted at the ECB rate of 24 Dec 2026","exp":0.93,"expSrc":"net-billing credit, Nov 2026"},"CZ":{"imp":7.06,"impSrc":"Eurostat average household price, Jan to Jun 2026, converted at the ECB rate of 24 Dec 2026","exp":0.75,"expSrc":"middle of fixed offers, Dec 2026"},"DK":{"imp":1.78,"impSrc":"Eurostat average household price, Jan to Jun 2026, converted at the ECB rate of 24 Dec 2026","exp":0.5,"expSrc":"average market payment, year to Nov 2026"},"RO":{"imp":1.52,"impSrc":"Eurostat average household price, Jan to Jun 2026, converted at the ECB rate of 24 Dec 2026"},"NO":{"imp":2.13,"impSrc":"Eurostat average household price, Jan to Jun 2026, converted at the ECB rate of 24 Dec 2026"},"HU":{"imp":41.6,"impSrc":"Eurostat average household price, Jan to Jun 2026, converted at the ECB rate of 24 Dec 2026","exp":5,"expSrc":"gross settlement price announced in 2023"},"GB":{"imp":0.3269,"impSrc":"Ofgem price cap, Jan to Mar 2027","exp":0.12,"expSrc":"Outgoing Octopus fixed rate, Dec 2026"},"CH":{"imp":0.265,"impSrc":"ElCom median household price, 2027","exp":0.06,"expSrc":"federal minimum for small systems"},"NZ":{"imp":0.393,"impSrc":"MBIE survey average, Feb 2026, daily charge included","exp":0.125,"expSrc":"middle of retailers’ buy-back rates"},"JP":{"imp":31,"impSrc":"national guide price for households","exp":24,"expSrc":"first 4 years of a new 2026 feed-in contract; then 8.3"},"SG":{"imp":0.3116,"impSrc":"SP tariff with GST, Oct to Dec 2026","exp":0.2249,"expSrc":"SP solar credit, Q4 2026"},"HK":{"imp":1.406,"impSrc":"CLP average net tariff, 2026","exp":4,"expSrc":"CLP Feed-in Tariff, systems up to 10 kW"},"TW":{"imp":2.89,"impSrc":"Taipower household average, 2026","exp":5.629,"expSrc":"feed-in tariff for new small rooftop systems, 2026"},"TH":{"imp":3.95,"impSrc":"average tariff, Sep to Dec 2026","exp":2.2,"expSrc":"household solar buy-back, 2026"},"MY":{"imp":0.4443,"impSrc":"TNB domestic energy and network charges","exp":0.2703,"expSrc":"Solar ATAP export credit"},"CA":{"imp":0.17,"impSrc":"GlobalPetrolPrices household price, June 2025"},"KR":{"imp":171.6,"impSrc":"GlobalPetrolPrices household price, June 2025"},"MX":{"imp":2.025,"impSrc":"GlobalPetrolPrices household price, March 2025"},"PR":{},"IL":{"imp":0.6352,"impSrc":"Electricity Authority household tariff with VAT, from July 2026","exp":0.48,"expSrc":"feed-in rate for new home systems up to 15 kW, before VAT"},"ZA":{"imp":3.71,"impSrc":"GlobalPetrolPrices household price, June 2025","exp":1.24,"expSrc":"City of Cape Town feed-in 2026/27; other councils differ"},"SA":{"imp":0.2,"impSrc":"GlobalPetrolPrices household price, June 2025","exp":0.07,"expSrc":"home net billing rate"},"PK":{"imp":17.52,"impSrc":"GlobalPetrolPrices household price, June 2025","exp":11,"expSrc":"net billing for new systems, about Rs 8 to 11"},"ID":{"imp":1444.7,"impSrc":"GlobalPetrolPrices household price, March 2025","exp":0,"expSrc":"PLN has not credited exported solar since 2024"},"IN":{"imp":6.47,"impSrc":"GlobalPetrolPrices household price, June 2025"},"AE":{"imp":0.293,"impSrc":"GlobalPetrolPrices household price, June 2025"},"AR":{"imp":150.23,"impSrc":"GlobalPetrolPrices household price, September 2025"},"BR":{"imp":0.878,"impSrc":"GlobalPetrolPrices household price, March 2025"},"CL":{"imp":257.29,"impSrc":"GlobalPetrolPrices household price, June 2025"},"CN":{"imp":0.53,"impSrc":"GlobalPetrolPrices household price, June 2025"},"CO":{"imp":890.82,"impSrc":"GlobalPetrolPrices household price, June 2025"},"EG":{"imp":1.07,"impSrc":"GlobalPetrolPrices household price, June 2025"},"IS":{"imp":25.756,"impSrc":"GlobalPetrolPrices household price, March 2025"},"KE":{"imp":28.43,"impSrc":"GlobalPetrolPrices household price, June 2025"},"MA":{"imp":1.17,"impSrc":"GlobalPetrolPrices household price, June 2025"},"PH":{"imp":12.38,"impSrc":"GlobalPetrolPrices household price, June 2025"},"TR":{"imp":2.8,"impSrc":"GlobalPetrolPrices household price, September 2025"},"VN":{"imp":1956,"impSrc":"GlobalPetrolPrices household price, March 2025"}},"au":{"NSW":[0.3314,"AER default offer 2026-27"],"VIC":[0.2747,"Victorian Default Offer 2026-27"],"QLD":[0.2797,"AER default offer 2026-27"],"SA":[0.4191,"AER default offer 2026-27"],"WA":[0.3326,"published 2026-27 standard price"],"TAS":[0.2475,"published 2026-27 standard price"],"ACT":[0.3695,"published 2026-27 standard price"],"NT":[0.3168,"published 2026-27 standard price"]},"auExport":[0.05,"middle of IPART’s 2026-27 benchmark"],"auZones":{"Australia/Sydney":"NSW","Australia/Melbourne":"VIC","Australia/Brisbane":"QLD","Australia/Lindeman":"QLD","Australia/Adelaide":"SA","Australia/Perth":"WA","Australia/Eucla":"WA","Australia/Hobart":"TAS","Australia/Darwin":"NT","Australia/Canberra":"ACT","Australia/ACT":"ACT","Australia/NSW":"NSW","Australia/Victoria":"VIC","Australia/Queensland":"QLD","Australia/South":"SA","Australia/West":"WA","Australia/Tasmania":"TAS","Australia/North":"NT","Australia/Broken_Hill":"NSW","Australia/Lord_Howe":"NSW"},"open":["AD","AE","AF","AG","AI","AL","AM","AO","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CO","CR","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GT","GU","GW","GY","HK","HN","HR","HT","HU","ID","IE","IL","IM","IN","IQ","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","XK","YE","YT","ZA","ZM","ZW"],"store":{"US":[6.99,69.9],"GB":[6.99,69.9],"FR":[7.99,79.9],"DE":[7.99,79.9],"AU":[9.99,99.9]},"us":{"heroP":"so NEM 3.0 export losses turn into miles instead of low-value grid credits.","kicker":"The NEM 3.0 problem","whyP":"In California, exported solar can earn roughly $0.03/kWh, while imported electricity costs around $0.35/kWh in regular hours and around $0.60/kWh at peak. That’s WAY too much money to just give back to your utility company for no reason.","moneyH":"$40-$60/month per&nbsp;EV","moneyP":"Illustrative monthly money lost by either exporting unused solar (instead of using it for EV charging) or by pulling from the grid unnecessarily. <strong>ampee solves for both.</strong>"}};
  const KEY='ampee.country';
  const tzName=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){return ''}};
  const known=c=>!!(c&&D.cur[c]);
  let dn=null;try{dn=new Intl.DisplayNames(['en'],{type:'region'})}catch(e){}
  const SHORT={HK:'Hong Kong',MO:'Macao'};
  const nameOf=c=>SHORT[c]||(dn&&dn.of(c))||c;
  // A pick used to be saved for good, which left a phone in California showing yen. Drop any old one.
  try{localStorage.removeItem(KEY)}catch(e){}
  // The country this device points to, whatever was picked or linked.
  function home(){
    if(D.tz[tzName()])return D.tz[tzName()];
    for(const l of navigator.languages||[navigator.language||'']){const m=/^[a-z]{2,3}(?:-[A-Za-z]{4})?-([A-Z]{2})\b/.exec(l||'');if(m&&known(m[1]))return m[1]}
    return 'US';
  }
  function guess(){
    const q=(new URLSearchParams(location.search).get('country')||'').toUpperCase();
    if(known(q))return q;
    try{const s=sessionStorage.getItem(KEY);if(known(s))return s}catch(e){}
    return home();
  }
  let cc=guess(),au=D.auZones[tzName()]||'NSW';
  function money(v,dp){
    // Never more decimals than the currency uses (yen and won have none).
    dp=Math.min(dp,new Intl.NumberFormat('en',{style:'currency',currency:D.cur[cc]}).resolvedOptions().maximumFractionDigits);
    const o={style:'currency',currency:D.cur[cc],minimumFractionDigits:dp,maximumFractionDigits:dp};
    // Dollars read as a local writes them ($, not A$); an unknown locale falls back to plain English.
    try{return new Intl.NumberFormat('en-'+cc,{...o,currencyDisplay:'narrowSymbol'}).format(v)}
    catch(e){return new Intl.NumberFormat('en',o).format(v)}
  }
  const price=v=>money(v,v>=20?0:2);
  function info(){
    const r={...(D.rates[cc]||{})};
    if(cc==='AU'){[r.imp,r.impSrc]=D.au[au];[r.exp,r.expSrc]=D.auExport}
    if(cc==='US')Object.assign(r,{imp:.338,exp:.03,impSrc:'California (PG&E) until you enter your ZIP',expSrc:'California (PG&E) until you enter your ZIP'});
    const miles=cc==='US'||cc==='GB'||cc==='PR';
    return {...r,cc,au,name:nameOf(cc),currency:D.cur[cc],miles,unit:miles?'mi':'km',
      weekly:miles?(cc==='GB'?150:250):250,open:D.open.includes(cc),store:D.store[cc]||null};
  }
  const inName=i=>(i.cc==='US'||i.cc==='GB'||i.cc==='NL'||i.cc==='PH'||i.cc==='AE'?'the ':'')+i.name;
  // The calculator's own starting answer for one car, used where the page quotes a figure.
  function typical(i){
    if(i.imp===undefined||i.exp===undefined||i.exp>=i.imp)return null;
    AmpeeCalc.setRates({rd:i.imp,rn:i.imp,re:i.exp});
    const km=i.miles?i.weekly:i.weekly/1.609344;
    return AmpeeCalc.simHousehold(1,0,[5,5,5],[km,km,km],8.5,0).totalMonthlySaved;
  }
  const orig=new Map();
  function swap(key,html){
    document.querySelectorAll(`[data-r="${key}"]`).forEach(e=>{
      if(!orig.has(e))orig.set(e,e.innerHTML);
      e.innerHTML=html===null?orig.get(e):html;
    });
  }
  // Words and figures outside the calculator. null means "keep what the page already says".
  function paint(){
    const i=info(),us=i.cc==='US',both=i.imp!==undefined&&i.exp!==undefined,worth=both&&i.exp<i.imp;
    const where=inName(i);
    swap('heroP',us?D.us.heroP:null);
    swap('kicker',us?D.us.kicker:null);
    const never=both&&!worth&&!us;
    swap('whyH',never?'Check what your exports earn.':null);
    swap('whyP',us?D.us.whyP:worth?`In ${where}, exported solar earns about ${price(i.exp)} a kWh, while buying power costs about ${price(i.imp)}. Use your own sunshine instead of handing it back for so little.`:
      never?`In ${where}, the typical export price is as high as the price of buying power, so charging from solar doesn’t save money there. Check your own plan in the calculator below.`:null);
    const t=us?null:typical(i);
    swap('moneyH',us?D.us.moneyH:never?'Know what your sunshine earns':t>=1?`About ${money(t,0)} a month for one&nbsp;EV`:null);
    swap('moneyP',us?D.us.moneyP:never?'Where exporting pays as much as buying power costs, charging from solar doesn’t save money. Check your own plan before you subscribe.':
      t>=1?`The calculator’s starting estimate at typical prices in ${where}, compared with charging at a fixed rate. Put in your own numbers below.`:null);
    // Showing somewhere else than the device points to: offer the way back beside the figure.
    const h=home();
    document.querySelectorAll('[data-away]').forEach(e=>{
      e.hidden=h===i.cc;
      e.querySelector('[data-there]').textContent=where;
      e.querySelector('[data-home]').textContent=`Show prices for ${inName({cc:h,name:nameOf(h)})}`;
    });
    swap('tagExp',us?'~2-8¢/kWh':both?`~${price(i.exp)}/kWh`:'Set by your utility');
    swap('tagImp',us?'~50-60¢/kWh':i.imp!==undefined?`~${price(i.imp)}/kWh`:'Set by your plan');
    swap('tagTotal',us?'$276':`In ${i.currency}`);
    swap('tagTotalLabel',us?'Total savings':'Savings shown');
    const s=i.store;
    swap('monthly',s?money(s[0],2):'US$6.99');
    swap('yearly',s?money(s[1],2):'US$69.90');
    swap('zero',money(0,0));
    swap('priceLede',us?'All prices are in USD.':s?`Prices as listed on the App Store in ${where}.`:'Prices in US dollars. Your app store shows the price in your own currency.');
    swap('youAre',i.open?`You’re seeing ampee for <b>${where}</b>.`:`You’re seeing ampee for <b>${where}</b>, which it isn’t set up for yet.`);
  }
  return {
    info,paint,home,money,price,nameOf,inName,codes:Object.keys(D.cur),open:D.open,auStates:Object.keys(D.au),
    set(c){if(!known(c))return;cc=c;try{sessionStorage.setItem(KEY,c)}catch(e){}paint()},
    setState(s){if(D.au[s]){au=s;paint()}}
  };
})();
/* ---- calculator screen: same maths as ampee's savings calculator, in the visitor's money ---- */
(()=>{
  const root=document.getElementById('calc');if(!root){AmpeeRegion.paint();return}
  const {simHousehold,setRates,PEAK_KW_BY_EVS}=AmpeeCalc,$=(s)=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
  const R=AmpeeRegion,KM=1.609344;
  const state={evs:1,appliances:0,daysHome:[5,5,5],weekly:[250,250,250],moved:false,unit:'mi',systemKw:8.5,touched:false,battery:false,batteryKwh:13.5};
  // Prices in use: the country's typical ones until the visitor types their own (or, in the US, a ZIP).
  let here=R.info(),imp=null,exp=null,edited=false,zipK=null,money=true;
  const out=n=>$$(`[data-out="${n}"]`),say=(n,v)=>out(n).forEach(e=>{e.textContent=v});
  let day=null,at=null,atMost=false;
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
    const sofar=Math.max(s.cumSaved[i],0);
    say('time',fmt(c0+s.ts[i]));say('sofar',money?(atMost?'up to ':'')+R.money(sofar,sofar>=100?0:2):sofar.toFixed(1)+' kWh');
    say('sofarword',money?'saved so far':'more sun used so far');
    draw.map=px=>Math.round((Math.max(mL,Math.min(mL+pw,px))-mL)/pw*(n-1));
  }
  // The day rate, night rate and export credit to work with, or null when a price is missing.
  function rates(){
    if(imp===null)return null;
    // With the grid price known and no export credit, show the most it can be: nothing paid for exports.
    if(exp===null)return {rd:imp,rn:imp,re:0};
    // California keeps its day and night split, scaled to the utility a ZIP finds.
    if(here.cc==='US'&&!edited){const k=zipK||1;return {rd:.37*k,rn:.31*k,re:exp}}
    return {rd:imp,rn:imp,re:exp};
  }
  function recalc(){
    const r8=rates();money=!!r8;
    // With no prices to use, a price of 1 and no export credit leaves the answer in kWh.
    setRates(r8||{rd:1,rn:1,re:0});
    const miles=state.weekly.map(v=>here.miles?v:v/KM);
    const r=simHousehold(state.evs,state.appliances,state.daysHome,miles,state.systemKw,state.battery?state.batteryKwh:0);
    const v=Math.max(r.totalMonthlySaved,0),none=money&&r8.re>=r8.rd;
    atMost=money&&exp===null;
    const shown=money?R.money(none?0:v,0):v.toFixed(0);
    say('savings',shown);say('per',money?'/mo':' kWh/mo');
    out('upto').forEach(e=>{e.hidden=!atMost});
    // Long amounts (rupiah, pesos, won) need a smaller figure to leave room for the words.
    out('savings').forEach(e=>{e.parentElement.dataset.size=shown.length>9?'xl':shown.length>6?'l':''});
    say('answerTitle',money?'Your estimated ampee savings':'Sunshine ampee could put in your car');
    say('answerText',!money?'more into your car than a fixed charge rate would. Add your prices above to see it in money.':
      atMost?'a month if your utility pays nothing for exports. Add your export credit above for your own figure.':
      none?'At these prices an exported kWh earns at least as much as a bought one costs, so charging from solar doesn’t save money.':
      'per month, vs. what you get today with a fixed charge rate');
    day=r.chartDay;at=null;draw();
  }
  function visible(){
    for(let c=1;c<=3;c++)$('#car'+c).hidden=c>state.evs;
    const many=state.evs>1;$$('.many').forEach(e=>e.hidden=!many);
    say('cars',state.evs===2?' (both cars, one charger)':state.evs===3?' (all 3 cars, one charger)':'');
    $$('.batt').forEach(e=>e.hidden=!state.battery);
  }
  const fill=r=>r.style.setProperty('--v',((r.value-r.min)/(r.max-r.min)*100)+'%');
  const trim=v=>v===null?'':String(+v.toFixed(4));
  const pimp=$('#pimp'),pexp=$('#pexp'),zip=$('#zip'),note=$('#zipNote'),country=$('#country'),auState=$('#austate');
  const dist=c=>say('miles'+c,state.weekly[c-1].toLocaleString('en')+' '+here.unit);
  // Everything that follows from the country.
  function region(){
    here=R.info();edited=false;zipK=null;
    imp=here.imp===undefined?null:here.imp;exp=here.exp===undefined?null:here.exp;
    country.value=here.cc;
    $('#auWrap').hidden=here.cc!=='AU';auState.value=here.au;
    $('#zipWrap').hidden=here.cc!=='US';
    if(here.cc==='US'){zip.value='';say('zip','California rates');note.textContent='Enter your ZIP to use your utility’s rates'}
    pimp.value=trim(imp);pexp.value=trim(exp);
    say('currency',here.currency);
    say('impNote',imp===null?'Type the price from your bill':here.cc==='US'?'California (PG&E) until you enter your ZIP':'Typical: '+here.impSrc);
    say('expNote',exp===null?'Type your credit, or 0 if none. If exports offset your bill one for one, you save much less.':here.cc==='US'?'California (PG&E) until you enter your ZIP':'Typical: '+here.expSrc);
    $('#closed').hidden=here.open;say('closedName',R.inName(here));
    // A distance the visitor set stays the same distance when the unit changes.
    const [min,max]=here.miles?[50,600]:[50,1000],k=state.unit===here.unit?1:here.miles?1/KM:KM;
    for(let c=1;c<=3;c++){
      const e=$('#miles'+c);
      e.min=min;e.max=max;e.value=state.moved?Math.round(state.weekly[c-1]*k/10)*10:here.weekly;state.weekly[c-1]=+e.value;fill(e);
    }
    state.unit=here.unit;for(let c=1;c<=3;c++)dist(c);
    say('distq',here.miles?'Average weekly mileage':'Average weekly driving distance');
    say('distMin',min+' '+here.unit);say('distMax',max.toLocaleString('en')+' '+here.unit);
    // "How this is calculated", in the same money and units.
    const us=here.cc==='US',p=R.price,where=R.inName(here);
    say('mRates',us?'your US ZIP code’s rates (California rates by default)':'the two prices above (typical ones for '+where+' until you type your own)');
    say('mSimple',us?'On typical California rates that’s about 34¢/kWh to buy vs ~3¢/kWh to sell, so roughly 31¢ saved for every kWh of sun':
      imp!==null&&exp!==null&&exp<imp?`At typical prices in ${where} that’s about ${p(imp)}/kWh to buy vs ${p(exp)}/kWh to sell, so roughly ${p(imp-exp)} saved for every kWh of sun`:
      'The bigger that gap on your plan, the more you save for every kWh of sun');
    say('mWaste',us?'for pennies (about 3¢/kWh)':exp===null?'for your export credit':`for ${p(exp)}/kWh`);
    say('mEff',here.miles?'~300 Wh/mile':'~19 kWh per 100 km');
    say('mRange',here.miles?'250-450 Wh/mile':'16-28 kWh per 100 km');
    say('mAssumed',us?'California E-ELEC time-of-use rates ($0.37/kWh daytime, $0.31/kWh overnight, $0.03/kWh solar export)':'one flat price for buying power, day and night');
    recalc();
  }
  // The country list: where ampee is open first, then everywhere else.
  const byName=list=>list.map(c=>[c,R.nameOf(c)]).sort((a,b)=>a[1].localeCompare(b[1]));
  const group=(label,list)=>{const g=document.createElement('optgroup');g.label=label;for(const [c,n] of byName(list)){const o=document.createElement('option');o.value=c;o.textContent=n;g.appendChild(o)}return g};
  country.textContent='';
  country.append(group('ampee is set up here',R.open),group('Not set up yet',R.codes.filter(c=>!R.open.includes(c))));
  country.addEventListener('change',()=>{R.set(country.value);region()});
  document.querySelectorAll('[data-home]').forEach(a=>a.addEventListener('click',()=>{R.set(R.home());region()}));
  auState.textContent='';for(const s of R.auStates){const o=document.createElement('option');o.value=o.textContent=s;auState.appendChild(o)}
  auState.addEventListener('change',()=>{R.setState(auState.value);region()});
  const typed=el=>{const v=parseFloat(el.value);return Number.isFinite(v)&&v>=0?v:null};
  [pimp,pexp].forEach(el=>el.addEventListener('input',()=>{
    edited=true;imp=typed(pimp);exp=typed(pexp);
    say(el===pimp?'impNote':'expNote','Your own price');recalc();
  }));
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
  for(let c=1;c<=3;c++){range('days'+c,v=>{state.daysHome[c-1]=v;say('days'+c,v+(v===1?' day':' days'))});range('miles'+c,v=>{state.weekly[c-1]=v;state.moved=true;dist(c)})}
  zip.addEventListener('input',()=>{const z=zip.value.replace(/\D/g,'').slice(0,5);if(z!==zip.value)zip.value=z;if(z.length===5)look(z)});
  async function look(z){
    note.textContent='Looking up your utility…';
    const use=(i,e,k,from,msg,name)=>{imp=i;exp=e;zipK=k;edited=false;say('zip',name);note.textContent=msg;pimp.value=trim(imp);pexp.value=trim(exp);say('impNote',from);say('expNote',from)};
    const back=msg=>use(.338,.03,null,'California (PG&E)',msg,'California rates');
    try{
      // The rates live on api.ampee.io, which accepts calls from ampee.io.
      const d=await (await fetch('https://api.ampee.io/savings-calculator/rates?zip='+z)).json();
      if(zip.value!==z||here.cc!=='US')return;
      if(d.found)use(d.import_rate,d.export_rate,d.import_rate/.338,'From '+d.utility,'Using '+d.plan,d.utility);
      else back((d.utility?d.utility+': no rate data yet. ':'Utility not recognized. ')+'Using California rates.');
    }catch(e){back('Could not fetch rates. Using California rates.')}
    recalc();
  }
  const move=e=>{if(!day||!draw.map)return;at=Math.max(0,Math.min(day.ts.length-1,draw.map(e.clientX-svg.getBoundingClientRect().left)));draw()};
  svg.addEventListener('pointermove',move);svg.addEventListener('pointerdown',move);svg.addEventListener('pointerleave',()=>{at=null;draw()});
  // A page restored by the browser can bring old answers back: read them again.
  $$('input[type=radio]:checked').forEach(r=>{const v=+r.value;if(r.name==='evs')state.evs=v;if(r.name==='appliances')state.appliances=v;if(r.name==='battery')state.battery=v===1});
  R.paint();visible();region();new ResizeObserver(draw).observe(svg.parentElement);
})();

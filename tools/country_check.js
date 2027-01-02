// Which country, and so which money, ampee.io shows a visitor. Runs story/calculator.js as a browser
// would, with a made-up device. On Jan 2, 2027 a phone in California was showing yen, because a
// country once picked by hand was saved for good. Run: node tools/country_check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'story/calculator.js'), 'utf8') + '\n;this.region=AmpeeRegion;';

const store = m => ({ getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } });
// One page load. `saved` lasts on the device, `visit` lasts as long as the tab.
function load({ zone = 'America/Los_Angeles', language = 'en-US', search = '', saved = {}, visit = {} } = {}) {
  const page = {
    localStorage: store(saved), sessionStorage: store(visit), navigator: { languages: [language], language },
    location: { search }, URLSearchParams,
    document: { getElementById: () => null, querySelectorAll: () => [] },
    Intl: { DisplayNames: Intl.DisplayNames, NumberFormat: Intl.NumberFormat,
            DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: zone }) }) },
  };
  vm.runInNewContext(code, page);
  return page.region;
}

let failed = 0;
const check = (what, got, want) => {
  const ok = got === want;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : `: got ${got}, want ${want}`}`);
};
const shown = o => load(o).info().currency;

for (const zone of ['America/Los_Angeles', 'America/New_York', 'Pacific/Honolulu'])
  for (const language of ['en-US', 'en-GB', 'ja-JP', 'he-IL'])
    check(`${zone}, device language ${language}`, shown({ zone, language }), 'USD');
check('Tokyo sees yen', shown({ zone: 'Asia/Tokyo', language: 'en-US' }), 'JPY');
check('Sydney sees Australian dollars', shown({ zone: 'Australia/Sydney' }), 'AUD');
check('an unknown time zone goes by the language', shown({ zone: 'UTC', language: 'de-DE' }), 'EUR');

const old = { 'ampee.country': 'JP' };
check('California, Japan saved by an older page', shown({ saved: old }), 'USD');
check('that old saved pick is removed', 'ampee.country' in old, false);

const saved = {}, visit = {};
load({ saved, visit }).set('JP');
check('a pick shows on the next page of the same visit', shown({ saved, visit }), 'JPY');
check('a pick is gone on the next visit', shown({ saved }), 'USD');
check('nothing about the pick is kept on the device', Object.keys(saved).length, 0);
check('a link with ?country=JP shows Japan', shown({ search: '?country=JP' }), 'JPY');

const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
check('the home page offers the way back', /data-away[\s\S]{0,200}data-home/.test(home), true);

process.exit(failed ? 1 : 0);

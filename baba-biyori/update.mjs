// 馬場日和 データ更新スクリプト
// 使い方: node update.mjs <前回データ.json | -> <出力.json> [--slots "6,0@7:55,11:55,14:55,15:27;5@16:55"]
// 天気(Open-Meteo)を1回、JRAを必要最小限だけ間隔を空けて取得し、前回データと場ごとにマージする。
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const VENUES = [
  { key: 'sapporo', name: '札幌', code: '01', lat: 43.0776, lon: 141.3350 },
  { key: 'hakodate', name: '函館', code: '02', lat: 41.7765, lon: 140.7697 },
  { key: 'fukushima', name: '福島', code: '03', lat: 37.7755, lon: 140.4740 },
  { key: 'niigata', name: '新潟', code: '04', lat: 37.9500, lon: 139.1910 },
  { key: 'tokyo', name: '東京', code: '05', lat: 35.6626, lon: 139.4846 },
  { key: 'nakayama', name: '中山', code: '06', lat: 35.7250, lon: 139.9614 },
  { key: 'chukyo', name: '中京', code: '07', lat: 35.0692, lon: 137.0275 },
  { key: 'kyoto', name: '京都', code: '08', lat: 34.9076, lon: 135.7286 },
  { key: 'hanshin', name: '阪神', code: '09', lat: 34.7798, lon: 135.3637 },
  { key: 'kokura', name: '小倉', code: '10', lat: 33.8424, lon: 130.8720 },
];
const byName = Object.fromEntries(VENUES.map(v => [v.name, v]));
const byCode = Object.fromEntries(VENUES.map(v => [v.code, v]));
const JRA = 'https://www.jra.go.jp';
const GAP_MS = 1500;            // JRAへのリクエスト間隔
const BACKOFF_MS = 20 * 60e3;   // 403時のバックオフ

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const prevPath = args[0], outPath = args[1];
const prev = prevPath && prevPath !== '-' && existsSync(prevPath) ? unwrap(JSON.parse(readFileSync(prevPath, 'utf8'))) : {};
function unwrap(o) { return o && o.data && o.data.v ? o.data : o; }

const now = new Date();
const nowISO = now.toISOString();
const jst = d => new Date(d.getTime() + 9 * 3600e3);           // JSTの壁時計(UTCメソッドで読む)
const ymdJST = d => { const j = jst(d); return `${j.getUTCFullYear()}${String(j.getUTCMonth() + 1).padStart(2, '0')}${String(j.getUTCDate()).padStart(2, '0')}`; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = [];

// ---- 取得(curl経由: プロキシ設定をそのまま使える) ----
class Blocked extends Error {}
let jraCount = 0, lastJra = 0;
async function jra(path, post) {
  const wait = lastJra + GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastJra = Date.now(); jraCount++;
  if (process.env.BABA_TEST === '403') { log.push('JRA 403 (テスト)'); throw new Blocked('403 Access Denied'); }
  const a = ['-s', '-m', '20', '-A', 'Mozilla/5.0 (personal dashboard)', '-w', '\n%{http_code}'];
  if (post) a.push('-X', 'POST', '--data', post);
  let buf;
  try { buf = execFileSync('curl', [...a, JRA + path], { maxBuffer: 20e6 }); }
  catch (e) { throw new Error('通信エラー ' + path); }
  const nl = buf.lastIndexOf(10);
  const status = Number(buf.subarray(nl + 1).toString());
  log.push(`JRA ${status} ${path}`);
  if (status === 403) throw new Blocked('403 Access Denied');
  if (status !== 200) throw new Error(`HTTP ${status} ${path}`);
  return new TextDecoder('shift_jis').decode(buf.subarray(0, nl));
}
const text = s => s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// ---- 天気 ----
function fetchWeather() {
  const q = new URLSearchParams({
    latitude: VENUES.map(v => v.lat).join(','), longitude: VENUES.map(v => v.lon).join(','),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl,precipitation',
    hourly: 'temperature_2m,weather_code,precipitation_probability',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    timezone: 'Asia/Tokyo', forecast_days: '3', wind_speed_unit: 'ms',
  });
  const out = execFileSync('curl', ['-s', '-m', '25', '-f', 'https://api.open-meteo.com/v1/forecast?' + q]).toString();
  const arr = JSON.parse(out);
  log.push('Open-Meteo 200 (1回で10場)');
  const venues = {};
  arr.forEach((r, i) => {
    const c = r.current, h = r.hourly, d = r.daily;
    const hourKey = c.time.slice(0, 13);
    const hi = h.time.findIndex(t => t.startsWith(hourKey));
    venues[VENUES[i].key] = {
      cur: { t: c.time, temp: c.temperature_2m, app: c.apparent_temperature, hum: c.relative_humidity_2m, code: c.weather_code,
        ws: c.wind_speed_10m, wd: c.wind_direction_10m, pres: c.pressure_msl, prcp: c.precipitation, pp: hi >= 0 ? h.precipitation_probability[hi] : null },
      h0: h.time[0], hc: h.weather_code, ht: h.temperature_2m, hp: h.precipitation_probability,
      daily: d.time.map((t, k) => ({ d: t, code: d.weather_code[k], max: d.temperature_2m_max[k], min: d.temperature_2m_min[k] })),
    };
  });
  return { fetchedAt: nowISO, venues };
}

// ---- JRA 馬場 ----
function parseFragmentFirst(html, rc) {
  const m = html.match(new RegExp(`<div id="${rc}"[^>]*>([\\s\\S]*?)<!-- /\\[#${rc}\\] -->`));
  if (!m) return null;
  const u = m[1].match(/<div class="unit">([\s\S]*?)(?=<div class="unit">|$)/);
  return u ? u[1] : null;
}
const mdOf = s => { const m = s && s.match(/(\d+)月(\d+)日/); return m ? `${+m[1]}/${+m[2]}` : null; };

function parseStatic(html) {
  const rc = (html.match(/data-current-course="([A-Z])"/) || [])[1];
  const name = text((html.match(/<div class="current"><a[^>]*>([^<]+)競馬場/) || [])[1] || '');
  const h2 = html.match(/<h2>(第\d+回.+?競馬第\d+日)<span class="date">（(.+?)）<\/span><\/h2>/);
  const condTime = (html.match(/馬場状態<span class="time">（(.+?)）<\/span>/) || [])[1] || '';
  const w = (html.match(/天候：<strong>([^<]*)<\/strong>/) || [])[1] || '';
  const turf = (html.match(/<div class="cell turf">[\s\S]*?<p>([^<]*)<\/p>/) || [])[1] || '';
  const dirt = (html.match(/<div class="cell dirt">[\s\S]*?<p>([^<]*)<\/p>/) || [])[1] || '';
  if (!rc || !h2) return null;
  const dm = h2[2].match(/(\d+)年(\d+)月(\d+)日/);
  const ymd = dm ? dm[1] + dm[2].padStart(2, '0') + dm[3].padStart(2, '0') : '';
  return { rc, name, heading: h2[1], date: h2[2], ymd, condTime, weather: w, turf, dirt, src: 'static' };
}

async function fetchBaba(state) {
  // 1) kaisai_info(公式画面がJSで当日値を上書きするのと同じ取得)
  const kj = JSON.parse(await jra('/JRADB/accessJ.html', 'CNAME=pw01iwtS3/CD'));
  let list = (kj.kaisai_info || []).map(k => {
    const y = k.kaisai_ymd;
    return {
      rc: k.sort, name: k.jyoname, heading: `第${k.kai}回${k.jyoname}競馬第${k.day}日`,
      date: `${+y.slice(0, 4)}年${+y.slice(4, 6)}月${+y.slice(6, 8)}日（${k.youbi}）`, ymd: y,
      condTime: `${+y.slice(4, 6)}月${+y.slice(6, 8)}日 発表`, weather: k.weather || '', turf: k.ba_s || '', dirt: k.ba_d || '',
      decided: k.decided || '', cancel: k.cancel_info || '', raceList: k.decided_link_para || '', src: 'kaisai_info',
    };
  });
  // 2) kaisai_infoが空(開催日以外)の時だけ静的ページで次回開催の見出し・馬場を読む
  if (!list.length) {
    for (const p of ['index.html', 'index2.html', 'index3.html']) {
      let html; try { html = await jra('/keiba/baba/' + p); } catch (e) { if (e instanceof Blocked) throw e; continue; }
      const s = parseStatic(html); if (s) list.push(s);
    }
  }
  if (!list.length) throw new Error('開催情報なし');
  // kaisai_infoは当日と翌日の両方を返すことがある: 場ごとに「今日以降で一番近い開催日」だけ残す
  const today = ymdJST(now);
  const pick = {};
  for (const v of list) {
    const p = pick[v.name];
    const better = !p || (v.ymd >= today && (p.ymd < today || v.ymd < p.ymd)) || (v.ymd < today && p.ymd < today && v.ymd > p.ymd);
    if (better) pick[v.name] = v;
  }
  list = Object.values(pick);
  // 3) クッション値・含水率(キャッシュバスター付き)
  const t = Date.now();
  const cush = await jra(`/keiba/baba/_data_cushion.html?_=${t}`);
  const moist = await jra(`/keiba/baba/_data_moist.html?_=${t}`);
  for (const v of list) {
    const md = `${+v.ymd.slice(4, 6)}/${+v.ymd.slice(6, 8)}`;
    const cu = parseFragmentFirst(cush, 'rc' + v.rc);
    if (cu) {
      const time = text((cu.match(/<div class="time">([\s\S]*?)<\/div>/) || [])[1] || '');
      v.cushion = { value: text((cu.match(/<div class="cushion">([\s\S]*?)<\/div>/) || [])[1] || ''), time, sameDay: mdOf(time) === md };
    }
    const mo = parseFragmentFirst(moist, 'rc' + v.rc);
    if (mo) {
      const time = text((mo.match(/<div class="time">([\s\S]*?)<\/div>/) || [])[1] || '');
      const g = (cls, k) => { const b = (mo.match(new RegExp(`<div class="${cls}">([\\s\\S]*?)</div>`)) || [])[1] || ''; return text((b.match(new RegExp(`class="${k}"[^>]*>([^<]*)<`)) || [])[1] || ''); };
      v.moist = { time, sameDay: mdOf(time) === md, turfG: g('turf', 'mg'), turf4: g('turf', 'm4c'), dirtG: g('dirt', 'mg'), dirt4: g('dirt', 'm4c') };
    }
    const ven = byName[v.name]; v.key = ven ? ven.key : v.name;
  }
  return { fetchedAt: nowISO, venues: list };
}

// ---- JRA レース一覧(場ごと1件。対象日が変わった時・未取得の時だけ) ----
function parseRaceList(html) {
  const rows = html.split('<th scope="row" class="race_num">').slice(1);
  return rows.map(r => {
    const no = +((r.match(/alt="(\d+)レース"/) || [])[1] || 0);
    const time = text((r.match(/<td class="time">([\s\S]*?)<\/td>/) || [])[1] || '');
    const nb = (r.match(/<td class="race_name">([\s\S]*?)<\/td>/) || [])[1] || '';
    const divs = [...nb.matchAll(/<div[^>]*>([^<]*)<\/div>/g)].map(m => text(m[1])).filter(Boolean);
    const course = text((r.match(/<span class="course">([\s\S]*?)<\/span>/) || [])[1] || '');
    const dist = text((r.match(/<span class="dist">([\d,]+)/) || [])[1] || '').replace(',', '');
    return { no, time, name: divs[0] || '', sub: divs[1] || '', course, dist: dist ? +dist : null };
  }).filter(r => r.no);
}

async function fetchRaces(baba, prevRaces) {
  const result = {}; let entry = null;
  for (const v of baba.venues) {
    const old = prevRaces[v.key];
    if (old && old.ymd === v.ymd && old.list && old.list.length >= 12) continue; // 同日分は再利用
    let cname = v.raceList;
    if (!cname) {
      if (!entry) { const h = await jra('/JRADB/accessD.html', 'CNAME=pw01dli00/F3'); entry = [...h.matchAll(/pw01drl00(\d\d)\d{8}(\d{8})\/[0-9A-F]{2}/g)].map(m => ({ c: m[0], code: m[1], ymd: m[2] })); }
      const ven = VENUES.find(x => x.key === v.key);
      const hit = entry.find(e => ven && e.code === ven.code && e.ymd === v.ymd);
      if (!hit) { result[v.key] = { error: '出馬表未掲載' }; continue; }
      cname = hit.c;
    }
    try {
      const list = parseRaceList(await jra('/JRADB/accessD.html', 'CNAME=' + cname));
      result[v.key] = list.length ? { ymd: v.ymd, fetchedAt: nowISO, list } : { error: 'レース一覧が空' };
    } catch (e) { if (e instanceof Blocked) throw e; result[v.key] = { error: e.message }; }
  }
  return result;
}

// ---- 次回自動更新時刻(定期実行の設定から計算) ----
function nextAuto(after) {
  // --slots "6,0@7:55,11:55,14:55,15:27;5@16:55"  (曜日はJST 0=日 … 6=土)
  const spec = opt('--slots'); if (!spec) return null;
  const slots = spec.split(';').flatMap(g => { const [d, t] = g.split('@'); const days = d.split(',').map(Number);
    return t.split(',').map(x => { const [h, m] = x.split(':').map(Number); return { days, h, m }; }); });
  let t = new Date(Math.ceil(after.getTime() / 60e3) * 60e3);
  for (let i = 0; i < 60 * 24 * 8; i++, t = new Date(t.getTime() + 60e3)) {
    const j = jst(t);
    if (slots.some(s => s.days.includes(j.getUTCDay()) && s.h === j.getUTCHours() && s.m === j.getUTCMinutes())) return t.toISOString();
  }
  return null;
}

// ---- 本体 ----
const out = {
  v: 1, updatedAt: nowISO,
  weather: prev.weather || null, baba: prev.baba || null, races: prev.races || {},
  jra: { ...(prev.jra || {}) }, status: {},
};
try { out.weather = fetchWeather(); out.status.weather = 'ok'; }
catch (e) { out.status.weather = 'fail'; log.push('天気取得失敗(前回保持)'); }

const backoff = out.jra.backoffUntil && new Date(out.jra.backoffUntil) > now;
if (backoff) {
  out.status.baba = 'backoff'; out.status.races = 'backoff';
  log.push(`JRAバックオフ中(${out.jra.backoffUntil}まで)のため取得せず`);
} else {
  out.jra.backoffUntil = null;
  try {
    const baba = await fetchBaba();
    out.baba = baba; out.status.baba = 'ok'; out.jra.lastOkAt = nowISO;
    try {
      const r = await fetchRaces(baba, out.races);
      let partial = false;
      for (const [k, val] of Object.entries(r)) { if (val.error) { partial = true; if (out.races[k]) out.races[k].lastError = { at: nowISO, msg: val.error }; else out.races[k] = { lastError: { at: nowISO, msg: val.error } }; } else out.races[k] = val; }
      out.status.races = partial ? 'partial' : 'ok';
    } catch (e) {
      out.status.races = 'fail';
      if (e instanceof Blocked) throw e;
    }
  } catch (e) {
    if (e instanceof Blocked) { out.jra.backoffUntil = new Date(now.getTime() + BACKOFF_MS).toISOString(); log.push('403検出: JRA取得を即時停止し20分バックオフ'); }
    if (out.status.baba !== 'ok') out.status.baba = 'fail';
    if (!out.status.races) out.status.races = 'fail';
    out.jra.lastError = { at: nowISO, msg: e.message };
  }
}
out.jra.lastAttemptAt = backoff ? out.jra.lastAttemptAt || null : nowISO;
out.jra.requests = jraCount;
const after = out.jra.backoffUntil ? new Date(out.jra.backoffUntil) : now;
out.nextAuto = nextAuto(new Date(after.getTime() + 60e3));
out.log = log;
writeFileSync(outPath, JSON.stringify(out));
console.log(log.join('\n'));
console.log(`JRAリクエスト ${jraCount}件 / 状態`, out.status, '/ 次回自動', out.nextAuto);

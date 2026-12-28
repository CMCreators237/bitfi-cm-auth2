const DURATION_MS = Number(process.env.DURATION_MS || 1500000);
const CONCURRENCY = Number(process.env.CONCURRENCY || 250);
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS || 15000);
const SHARD = Number((process.argv.includes('--shard') ? process.argv[process.argv.indexOf('--shard') + 1] : 0));
const APEX = 'https://bitfifinance.com';
const RENDER = 'https://bitfi-web.onrender.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BIG = JSON.stringify({ d: 'A'.repeat(1047900) });
const TINY = JSON.stringify({ a: 1 });
const stats = { sent: 0, s200: 0, s404: 0, s301: 0, s429: 0, s5xx: 0, s4xx: 0, err: 0, to: 0, cache: {}, bodyTo: 0, bodySent: 0, big: 0, tiny: 0, uniqGet: 0, vis: {}, visLat: [], big429: 0, tiny429: 0, get429: 0, uniq429: 0 };
const visSamples = []; const errSamples = []; const cf429ByHost = {};
let stop = false; const t0 = Date.now();
const rnd = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
async function one() {
  const r = Math.random();
  let host, url, method = 'GET', body, kind = 'other', vis = false;
  if (r < 0.20) { host = 'render'; url = RENDER + '/signup'; method = 'POST'; body = BIG; kind = 'big'; }
  else if (r < 0.35) { host = 'render'; url = RENDER + '/'; method = 'POST'; body = BIG; kind = 'big'; }
  else if (r < 0.50) { host = 'apex'; url = APEX + '/signup'; method = 'POST'; body = BIG; kind = 'big'; }
  else if (r < 0.58) { host = 'apex'; url = APEX + '/'; method = 'POST'; body = BIG; kind = 'big'; }
  else if (r < 0.65) { const h = Math.random() < 0.6 ? RENDER : APEX; host = h === RENDER ? 'render' : 'apex'; url = h + '/__body_' + SHARD + '_' + rnd(); method = 'POST'; body = BIG; kind = 'big'; }
  else if (r < 0.75) { host = 'render'; url = RENDER + '/signup'; method = 'POST'; body = TINY; kind = 'tiny'; }
  else if (r < 0.80) { host = 'render'; url = RENDER + '/'; method = 'POST'; body = TINY; kind = 'tiny'; }
  else if (r < 0.85) { const h = Math.random() < 0.6 ? RENDER : APEX; host = h === RENDER ? 'render' : 'apex'; url = h + '/__pe_' + SHARD + '_' + rnd(); method = 'POST'; body = TINY; kind = 'tiny'; }
  else if (r < 0.91) { host = 'render'; url = RENDER + '/__miss_' + SHARD + '_' + rnd(); kind = 'uniqGet'; }
  else if (r < 0.95) { host = Math.random() < 0.5 ? 'render' : 'apex'; url = (host === 'render' ? RENDER : APEX) + '/__js_' + SHARD + '_' + rnd() + '.js'; kind = 'uniqGet'; }
  else if (r < 0.97) { host = 'apex'; url = APEX + '/signup'; vis = true; kind = 'vis'; }
  else if (r < 0.985) { host = 'apex'; url = APEX + (Math.random() < 0.5 ? '/' : '/login'); vis = true; kind = 'vis'; }
  else if (r < 0.995) { host = 'render'; url = RENDER + '/signup'; vis = true; kind = 'vis'; }
  else { host = 'apex'; url = 'https://www.bitfifinance.com/signup'; vis = true; kind = 'vis'; }
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), TIMEOUT_MS);
  const st = performance.now();
  try {
    const headers = {
      'user-agent': UA,
      'accept': vis ? 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7' : '*/*',
      'accept-language': 'en-US,en;q=0.9',
      'accept-encoding': 'gzip, deflate, br, zstd',
      'sec-ch-ua': '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Windows"',
      'sec-fetch-site': vis ? 'none' : (Math.random() < 0.5 ? 'same-origin' : 'same-site'),
      'sec-fetch-mode': vis ? 'navigate' : 'cors',
      'sec-fetch-dest': vis ? 'document' : 'empty',
    };
    if (vis) headers['upgrade-insecure-requests'] = '1';
    if (body !== undefined) { headers['content-type'] = 'application/json'; headers['origin'] = APEX; headers['referer'] = APEX + '/signup'; }
    const res = await fetch(url, { method, headers, body, redirect: 'manual', signal: ac.signal });
    const dt = performance.now() - st; clearTimeout(tm);
    const cs = res.headers.get('cf-cache-status') || '-'; const mit = res.headers.get('cf-mitigated') || '';
    try { await res.arrayBuffer(); } catch {}
    stats.sent++; stats.cache[cs] = (stats.cache[cs] || 0) + 1;
    if (kind === 'big') { stats.big++; stats.bodySent++; }
    else if (kind === 'tiny') stats.tiny++;
    else if (kind === 'uniqGet') stats.uniqGet++;
    if (res.status === 200) stats.s200++; else if (res.status === 404) stats.s404++; else if (res.status === 301) stats.s301++;
    else if (res.status === 429) { stats.s429++; if (kind === 'big') stats.big429++; else if (kind === 'tiny') stats.tiny429++; else if (kind === 'uniqGet') stats.uniq429++; else stats.get429++; cf429ByHost[host + ':' + kind] = (cf429ByHost[host + ':' + kind] || 0) + 1; }
    else if (res.status >= 500) { stats.s5xx++; if (errSamples.length < 80) errSamples.push({ t: new Date().toISOString(), shard: SHARD, url, method, kind, status: res.status, cs, mit, ms: Math.round(dt) }); }
    else stats.s4xx++;
    if (vis) { const k = url.replace(APEX, '').replace(RENDER, 'render'); stats.vis[k] = stats.vis[k] || { n: 0, ok: 0, s5xx: 0, s429: 0, exp: 0, miss: 0, maxMs: 0 }; const v = stats.vis[k]; v.n++; if (res.status === 200) v.ok++; if (res.status >= 500) v.s5xx++; if (res.status === 429) v.s429++; if (cs === 'EXPIRED') v.exp++; if (cs === 'MISS') v.miss++; if (dt > v.maxMs) v.maxMs = Math.round(dt); stats.visLat.push(Math.round(dt)); if (visSamples.length < 400 && (res.status !== 200 || dt > 3000 || cs === 'EXPIRED')) visSamples.push({ t: new Date().toISOString(), shard: SHARD, path: k, status: res.status, cs, mit, ms: Math.round(dt) }); }
  } catch (e) { clearTimeout(tm); stats.sent++; if (kind === 'big') { stats.big++; stats.bodySent++; stats.bodyTo++; } else if (kind === 'tiny') stats.tiny++; else if (kind === 'uniqGet') stats.uniqGet++; if (e && (e.name === 'AbortError' || /abort|timeout/i.test(String(e)))) stats.to++; else stats.err++; }
}
async function worker() { while (!stop) await one(); }
async function main() {
  const iv = setInterval(() => {
    const lat = stats.visLat.slice(-500).sort((a, b) => a - b);
    console.log(JSON.stringify({ t: new Date().toISOString(), shard: SHARD, sec: Math.round((Date.now() - t0) / 1000), sent: stats.sent, s200: stats.s200, s404: stats.s404, s301: stats.s301, s429: stats.s429, s5xx: stats.s5xx, s4xx: stats.s4xx, err: stats.err, to: stats.to, big: stats.big, tiny: stats.tiny, uniqGet: stats.uniqGet, big429: stats.big429, tiny429: stats.tiny429, uniq429: stats.uniq429, get429: stats.get429, cf429ByHost, bodySent: stats.bodySent, bodyTo: stats.bodyTo, cache: stats.cache, vis: stats.vis, visP50: lat[Math.floor(lat.length * 0.5)] || 0, visP95: lat[Math.floor(lat.length * 0.95)] || 0, rps: Math.round(stats.sent / ((Date.now() - t0) / 1000)) }));
    const e = errSamples.splice(0, errSamples.length); if (e.length) for (const x of e) console.log('ERR5XX ' + JSON.stringify(x));
    const v = visSamples.splice(0, 40); for (const x of v) console.log('VIS ' + JSON.stringify(x));
  }, 15000);
  setTimeout(() => { stop = true; }, DURATION_MS);
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  clearInterval(iv);
  console.log('FINAL ' + JSON.stringify(stats));
}
main();

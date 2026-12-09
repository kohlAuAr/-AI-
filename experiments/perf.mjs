/**
 * 性能测试：主要读接口的响应时间分布 + 向量编码耗时。
 * 推荐接口依赖账号填写兴趣，故直接测其瓶颈环节（Ollama 编码）。
 */
const CAMPUS = 'http://127.0.0.1:8090';
const OLLAMA = 'http://127.0.0.1:11434';

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; };

let cookies = '';
const pre = await fetch(`${CAMPUS}/api/auth/session`);
cookies = pre.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const sess = await pre.json();
const login = await fetch(`${CAMPUS}/api/auth/login`, {
  method: 'POST', redirect: 'manual',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookies, [sess.csrfHeader]: sess.csrfToken },
  body: 'username=123&password=123',
});
const sc = login.headers.getSetCookie();
if (sc.length) cookies = sc.map((c) => c.split(';')[0]).join('; ');

async function bench(label, n, fn) {
  const times = [];
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    const res = await fn();
    const dt = performance.now() - t0;
    if (res.ok) times.push(dt);
  }
  return { label, n: times.length, p50: times.length ? pct(times, 50) : NaN, p95: times.length ? pct(times, 95) : NaN, max: times.length ? Math.max(...times) : NaN };
}

const rows = [];
const get = (p) => () => fetch(`${CAMPUS}${p}`, { headers: { Cookie: cookies } });

rows.push(await bench('GET /api/clubs（社团列表，20 个候选）', 100, get('/api/clubs')));
rows.push(await bench('GET /api/clubs/{id}（社团详情）', 100, get('/api/clubs/2')));
rows.push(await bench('GET /api/activities（活动列表）', 100, get('/api/activities')));
rows.push(await bench('GET /api/banners（首页海报）', 100, get('/api/banners')));
rows.push(await bench('GET /api/ai/status（智能服务健康）', 100, get('/api/ai/status')));
rows.push(await bench('向量编码（Ollama qwen3-embedding，单条）', 20, () => fetch(`${OLLAMA}/api/embed`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ model: 'qwen3-embedding:0.6b', input: ['想学摄影和构图'] }),
})));
rows.push(await bench('向量编码（Ollama bge-m3，单条）', 20, () => fetch(`${OLLAMA}/api/embed`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ model: 'bge-m3', input: ['想学摄影和构图'] }),
})));

console.log('| 接口 | 成功次数 | P50 | P95 | 最大 |');
console.log('|---|---|---|---|---|');
for (const r of rows) {
  console.log(`| ${r.label} | ${r.n} | ${r.p50.toFixed(1)} ms | ${r.p95.toFixed(1)} ms | ${r.max.toFixed(1)} ms |`);
}

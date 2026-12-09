/**
 * 资料问答检索评测：15 个问题，检查引用是否命中应命中文档。
 * 指标：引用命中率（expected 出现在前 3 条引用）、成功响应率、平均引用数。
 */
const CAMPUS = 'http://127.0.0.1:8090';

const CASES = [
  ['社团年审需要提交哪些材料？', ['社团年审通知.pdf']],
  ['社团换届要走什么程序？', ['社团换届通知.pdf']],
  ['十佳学生社团是怎么评选的？', ['十佳社团评选.pdf']],
  ['学生社团在什么情况下会被调整或撤销？', ['社团调整通告.pdf']],
  ['摄影社怎么加入？有什么条件？', ['摄影社-社团介绍.md']],
  ['程序设计社平时什么时候活动？', ['程序设计社-社团介绍.md']],
  ['电影社是做什么的？', ['电影社-社团介绍.md']],
  ['回声音乐社对新手友好吗？', ['回声音乐社-社团介绍.md']],
  ['山野户外社的活动安排在哪里？', ['山野户外社-社团介绍.md']],
  ['怎么申请加入社团？', ['平台使用说明-入社与报名.md']],
  ['活动报名成功后还能取消吗？', ['平台使用说明-入社与报名.md']],
  ['签到码什么时候可以开启？', ['平台使用说明-入社与报名.md']],
  ['为什么推荐结果里没有某个社团？', ['平台使用说明-常见问题.md']],
  ['社团负责人怎么修改招新条件？', ['平台使用说明-社团管理.md']],
  ['经费记错了怎么更正？', ['平台使用说明-社团管理.md']],
];

async function login() {
  let cookies = '';
  const pre = await fetch(`${CAMPUS}/api/auth/session`);
  cookies = pre.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const s = await pre.json();
  const res = await fetch(`${CAMPUS}/api/auth/login`, {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookies, [s.csrfHeader]: s.csrfToken },
    body: 'username=123&password=123',
  });
  const sc = res.headers.getSetCookie();
  if (sc.length) cookies = sc.map((c) => c.split(';')[0]).join('; ');
  const after = await (await fetch(`${CAMPUS}/api/auth/session`, { headers: { Cookie: cookies } })).json();
  return { cookies, csrf: after.csrfToken, header: after.csrfHeader };
}

const auth = await login();
let hit = 0, ok = 0, failed = 0, refsTotal = 0;
const rows = [];

for (const [question, expected] of CASES) {
  try {
    const res = await fetch(`${CAMPUS}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: auth.cookies, [auth.header]: auth.csrf },
      body: JSON.stringify({ question }),
    });
    if (!res.ok) { failed++; rows.push([question, 'HTTP ' + res.status, '-', '✗']); continue; }
    const body = await res.json();
    ok++;
    const names = (body.references ?? []).map((r) => r.documentName);
    refsTotal += names.length;
    const top3 = names.slice(0, 3);
    const isHit = expected.some((e) => top3.includes(e));
    if (isHit) hit++;
    rows.push([question, names.slice(0, 2).join(' / ') || '无引用', expected[0], isHit ? '✓' : '✗']);
  } catch (e) {
    failed++;
    rows.push([question, '异常 ' + e.message, '-', '✗']);
  }
}

console.log('| 问题 | 命中引用（前 2） | 应命中 | 结果 |');
console.log('|---|---|---|---|');
for (const r of rows) console.log(`| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} |`);
console.log('');
console.log(`成功响应 ${ok}/${CASES.length}，失败 ${failed}`);
console.log(`引用命中率 ${(hit / CASES.length * 100).toFixed(1)}%（${hit}/${CASES.length}）`);
console.log(`平均引用数 ${(refsTotal / Math.max(1, ok)).toFixed(1)}`);

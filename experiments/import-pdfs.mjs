import { writeFileSync } from 'node:fs';

const CAMPUS = 'http://127.0.0.1:8090';
const PAGES = [
  ['社团调整通告', 'https://www.qztc.edu.cn/twh/2021/1014/c1897a254061/pagem.htm'],
  ['社团年审通知', 'https://www.qztc.edu.cn/twh/2020/0526/c1890a242004/pagem.htm'],
  ['社团换届通知', 'https://www.qztc.edu.cn/twh/2023/0904/c1897a268374/page.htm'],
  ['十佳社团评选', 'https://www.qztc.edu.cn/twh/2026/0518/c1890a293298/pagem.htm'],
  ['大型活动审批', 'https://www.qztc.edu.cn/bwc/2019/0521/c950a235192/pagem.htm'],
];

async function login() {
  let cookies = '';
  const pre = await fetch(`${CAMPUS}/api/auth/session`);
  cookies = pre.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const s = await pre.json();
  const res = await fetch(`${CAMPUS}/api/auth/login`, {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookies, [s.csrfHeader]: s.csrfToken },
    body: 'username=789&password=789',
  });
  const sc = res.headers.getSetCookie();
  if (sc.length) cookies = sc.map((c) => c.split(';')[0]).join('; ');
  const after = await (await fetch(`${CAMPUS}/api/auth/session`, { headers: { Cookie: cookies } })).json();
  return { cookies, csrf: after.csrfToken, header: after.csrfHeader };
}

const auth = await login();
let ok = 0;
for (const [name, url] of PAGES) {
  try {
    const html = await (await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })).text();
    const pdfs = [...html.matchAll(/(?:file=|\/)([^"'&\s]+?\.pdf)/gi)]
      .map((m) => (m[1].startsWith('http') ? m[1] : `https://www.qztc.edu.cn${m[1].startsWith('/') ? '' : '/'}${m[1]}`))
      .filter((u) => u.includes('_upload'));
    if (!pdfs.length) { console.log(`- ${name}: 页面无 PDF 链接（${html.length} 字节）`); continue; }
    const pdfUrl = decodeURIComponent(pdfs[0]);
    const pdf = await fetch(pdfUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!pdf.ok) { console.log(`- ${name}: PDF 下载失败 ${pdf.status}`); continue; }
    const buf = Buffer.from(await pdf.arrayBuffer());
    if (buf.length > 5 * 1024 * 1024) { console.log(`- ${name}: PDF 超过 5MB（${buf.length}）`); continue; }
    const form = new FormData();
    form.append('file', new Blob([buf], { type: 'application/pdf' }), `${name}.pdf`);
    form.append('visibility', 'PUBLIC');
    const up = await fetch(`${CAMPUS}/api/ai/knowledge`, {
      method: 'POST', headers: { Cookie: auth.cookies, [auth.header]: auth.csrf }, body: form,
    });
    if (up.ok) { ok++; console.log(`✓ ${name}  ${(buf.length / 1024).toFixed(0)} KB`); }
    else console.log(`- ${name}: 导入失败 ${up.status} ${(await up.text()).slice(0, 120)}`);
  } catch (e) { console.log(`- ${name}: ${e.message}`); }
}
console.log(`\nPDF 导入成功 ${ok} 份`);

/**
 * 抓取泉州师范学院公开的社团管理相关文件，转成 markdown，
 * 再通过平台管理员账号导入到知识库（PUBLIC 可见性）。
 *
 * 只处理公开页面；每份文档保留来源 URL 与抓取日期，供论文引用。
 */
import { writeFileSync, mkdirSync } from 'node:fs';

const CAMPUS = 'http://127.0.0.1:8090';
const OUT = new URL('./knowledge-src/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const PAGES = [
  ['社团调整通告', 'https://www.qztc.edu.cn/twh/2021/1014/c1897a254061/pagem.htm'],
  ['社团年审通知', 'https://www.qztc.edu.cn/twh/2020/0526/c1890a242004/pagem.htm'],
  ['社团换届通知', 'https://www.qztc.edu.cn/twh/2023/0904/c1897a268374/page.htm'],
  ['十佳社团评选通知', 'https://www.qztc.edu.cn/twh/2026/0518/c1890a293298/page.htm'],
  ['大型活动审批', 'https://www.qztc.edu.cn/bwc/2019/0521/c950a235192/pagem.htm'],
  ['缤纷社团活动展示', 'https://www.qztc.edu.cn/2026/0122/c2099a291233/page.htm'],
  ['校园文化栏目', 'https://www.qztc.edu.cn/2099/list.htm'],
  ['学校简介', 'https://www.qztc.edu.cn/2134/list.htm'],
  ['校标校训', 'https://www.qztc.edu.cn/2135/list.htm'],
  ['校园风景', 'https://www.qztc.edu.cn/2137/list.htm'],
  ['通知公告', 'https://www.qztc.edu.cn/2094/list.htm'],
  ['信息公开', 'https://www.qztc.edu.cn/xxgk'],
];

function htmlToText(html) {
  let s = html;
  s = s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<\/(p|div|li|tr|h[1-6]|br)>/gi, '\n');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<[^>]+>/g, ' ');
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
       .replace(/&quot;/g, '"').replace(/&#\d+;/g, ' ');
  s = s.replace(/[ \t\u3000]+/g, ' ');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.split('\n').map((l) => l.trim()).filter((l) => l.length > 0).join('\n');
}

function pickTitle(html, fallback) {
  const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
  if (og) return og[1].trim();
  const t = html.match(/<title>([\s\S]*?)<\/title>/i);
  if (t) return t[1].replace(/\s+/g, ' ').trim().replace(/[-—|].*$/, '').trim() || fallback;
  return fallback;
}

/** 博达 CMS 正文常见容器；找不到就取最长的文本块 */
function pickBody(html) {
  const candidates = [
    /<div[^>]+class=["'][^"']*wp_articlecontent[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
    /<div[^>]+id=["']vsb_content["'][^>]*>([\s\S]*?)<\/div>/i,
    /<div[^>]+class=["'][^"']*article[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
  ];
  for (const re of candidates) {
    const m = html.match(re);
    if (m && htmlToText(m[1]).length > 200) return htmlToText(m[1]);
  }
  const body = html.match(/<body[\s\S]*?<\/body>/i);
  return htmlToText(body ? body[0] : html);
}

const saved = [];
for (const [name, url] of PAGES) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (thesis-research)' } });
    if (!res.ok) { console.log(`跳过 ${name}：HTTP ${res.status}`); continue; }
    const html = await res.text();
    const title = pickTitle(html, name);
    const body = pickBody(html);
    if (body.length < 300) { console.log(`跳过 ${name}：正文过短（${body.length} 字）`); continue; }
    const md = [
      `# ${title}`,
      '',
      `- 来源：${url}`,
      `- 抓取日期：${new Date().toISOString().slice(0, 10)}`,
      '- 说明：泉州师范学院官方网站公开内容，用于本地演示与测试。',
      '',
      '---',
      '',
      body.slice(0, 60000),
      '',
    ].join('\n');
    const file = new URL(`${String(saved.length + 1).padStart(2, '0')}-${name}.md`, OUT);
    writeFileSync(file, md, 'utf8');
    saved.push({ name, title, url, chars: body.length, file });
    console.log(`✓ ${name}  ${body.length} 字  ${title.slice(0, 30)}`);
  } catch (error) {
    console.log(`失败 ${name}: ${error.message}`);
  }
}
console.log(`\n抓取完成：${saved.length} 份`);

// ---------------------------------------------------------------- 导入
async function login() {
  let cookies = '';
  const pre = await fetch(`${CAMPUS}/api/auth/session`);
  cookies = pre.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const session = await pre.json();
  const res = await fetch(`${CAMPUS}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookies, [session.csrfHeader]: session.csrfToken },
    body: 'username=789&password=789',
    redirect: 'manual',
  });
  const setCookie = res.headers.getSetCookie();
  if (setCookie.length) cookies = setCookie.map((c) => c.split(';')[0]).join('; ');
  const after = await fetch(`${CAMPUS}/api/auth/session`, { headers: { Cookie: cookies } });
  const now = await after.json();
  return { cookies, csrf: now.csrfToken, header: now.csrfHeader, role: now.user?.role };
}

const auth = await login();
console.log(`\n登录：${auth.role ?? '失败'}`);

let ok = 0, failed = 0;
for (const item of saved) {
  try {
    const { readFileSync } = await import('node:fs');
    const content = readFileSync(item.file);
    const form = new FormData();
    form.append('file', new Blob([content], { type: 'text/markdown' }), `${item.name}.md`);
    form.append('visibility', 'PUBLIC');
    const res = await fetch(`${CAMPUS}/api/ai/knowledge`, {
      method: 'POST',
      headers: { Cookie: auth.cookies, [auth.header]: auth.csrf },
      body: form,
    });
    if (res.ok) { ok++; } else { failed++; console.log(`导入失败 ${item.name}: ${res.status} ${await res.text()}`); }
  } catch (error) {
    failed++;
    console.log(`导入异常 ${item.name}: ${error.message}`);
  }
}
console.log(`导入完成：成功 ${ok}，失败 ${failed}`);

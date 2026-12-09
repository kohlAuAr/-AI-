/**
 * 推荐排序方案对比实验
 * ----------------------------------------------------------------------------
 * 三种方案：纯关键词（BM25）、纯语义（余弦）、混合（RRF k=60）
 * 两个向量编码器：qwen3-embedding:0.6b（生产）、bge-m3（对照）
 * 32 条查询，8 类，人工标注相关社团
 *
 * 输出：experiments/report.md（可直接改写进论文 4.5 节）与 report.json
 */
import { writeFileSync } from 'node:fs';

const API = 'http://127.0.0.1:8090';
const OLLAMA = 'http://127.0.0.1:11434';
const K1 = 1.2, B = 0.75, RRF_K = 60;

// ---------------------------------------------------------------- 查询集
// relevant 用社团名标注；脚本会在运行时核对名称是否存在
const QUERIES = [
  // 1 单一兴趣
  ['q01', '单一兴趣', '想学摄影和构图', ['摄影社']],
  ['q02', '单一兴趣', '我想学编程，零基础', ['程序设计社']],
  ['q03', '单一兴趣', '想参加户外徒步', ['山野户外社']],
  ['q04', '单一兴趣', '喜欢唱歌和乐器', ['回声音乐社']],
  // 2 多兴趣
  ['q05', '多兴趣', '喜欢摄影也喜欢户外徒步', ['摄影社', '山野户外社']],
  ['q06', '多兴趣', '想学编程，也想做公益服务', ['程序设计社', '志愿服务社']],
  ['q07', '多兴趣', '喜欢音乐和志愿活动', ['回声音乐社', '志愿服务社']],
  ['q08', '多兴趣', '对摄影和电影都感兴趣', ['摄影社', '电影社']],
  // 3 泛化表达
  ['q09', '泛化表达', '周末想找点事做，别太累', ['山野户外社', '电影社']],
  ['q10', '泛化表达', '想认识一些有共同爱好的同学', ['摄影社', '回声音乐社']],
  ['q11', '泛化表达', '有没有能提升自己的社团', ['程序设计社', '志愿服务社']],
  ['q12', '泛化表达', '想学会一项能记录生活的技能', ['摄影社', '电影社']],
  // 4 否定 / 排除
  ['q13', '否定排除', '不想太运动，安静一点的社团', ['回声音乐社', '电影社']],
  ['q14', '否定排除', '不想写代码，想参与服务类活动', ['志愿服务社', '回声音乐社']],
  ['q15', '否定排除', '不喜欢户外，想在室内学点东西', ['程序设计社', '电影社']],
  ['q16', '否定排除', '不想只是坐着看，想动手实践', ['程序设计社', '摄影社']],
  // 5 同义改写（字面不命中）
  ['q17', '同义改写', '拍照的社团', ['摄影社']],
  ['q18', '同义改写', '写代码的地方', ['程序设计社']],
  ['q19', '同义改写', '听歌唱歌的组织', ['回声音乐社']],
  ['q20', '同义改写', '看片讨论电影的小组', ['电影社']],
  // 6 短查询
  ['q21', '短查询', '摄影', ['摄影社']],
  ['q22', '短查询', '编程', ['程序设计社']],
  ['q23', '短查询', '公益', ['志愿服务社']],
  ['q24', '短查询', '徒步', ['山野户外社']],
  // 7 长描述
  ['q25', '长描述', '我平时喜欢用手机拍校园里的小事，想学构图和后期，也愿意参加户外活动，周末时间比较多', ['摄影社', '山野户外社']],
  ['q26', '长描述', '我是计算机专业的新生，想找个能写代码做项目的地方，最好有学长带，也希望认识做公益的朋友', ['程序设计社', '志愿服务社']],
  ['q27', '长描述', '我喜欢音乐，唱歌一般但很想上台表演，也喜欢看电影聊剧情，希望周末有活动', ['回声音乐社', '电影社']],
  ['q28', '长描述', '想找个安静一点的社团，能读书看电影，不想太消耗体力', ['电影社', '回声音乐社']],
  // 8 跨类别组合
  ['q29', '跨类别', '技术加公益结合的社团', ['程序设计社', '志愿服务社']],
  ['q30', '跨类别', '艺术与运动都想参与', ['回声音乐社', '山野户外社']],
  ['q31', '跨类别', '既能学摄影又能锻炼身体', ['摄影社', '山野户外社']],
  ['q32', '跨类别', '创意与技术结合的社团', ['程序设计社', '摄影社']],
];

// 候选池里存在同主题社团，标注时一并计入（避免把正确结果误判为错误）
const SYNONYMS = {
  '摄影社': ['摄影社', '摄影协会'],
  '程序设计社': ['程序设计社', '程序设计协会'],
  '志愿服务社': ['志愿服务社', '支教服务队', '环保志愿队', '图书馆志愿者'],
  '山野户外社': ['山野户外社', '跑步团'],
  '回声音乐社': ['回声音乐社'],
  '电影社': ['电影社', '话剧社'],
};
function expand(rel) {
  const set = new Set();
  for (const name of rel) for (const alt of (SYNONYMS[name] ?? [name])) set.add(alt);
  return [...set];
}
// ---------------------------------------------------------------- 工具
const isCjk = (ch) => /[\u4e00-\u9fff]/.test(ch);

/** 中文按二元切分，英文按词；与 Java 侧 Bm25 的思路一致 */
function tokenize(text) {
  const s = String(text || '').toLowerCase();
  const out = [];
  let buf = '';
  const flush = () => { if (buf) { out.push(buf); buf = ''; } };
  for (const ch of s) {
    if (isCjk(ch)) { flush(); buf += ch; }
    else if (/[a-z0-9]/.test(ch)) { if (/[a-z0-9]/.test(buf.at(-1) ?? ' ')) buf += ch; else { flush(); buf = ch; } }
    else flush();
  }
  flush();
  const grams = [];
  for (const run of out) {
    if (isCjk(run[0])) {
      if (run.length === 1) grams.push(run);
      else for (let i = 0; i < run.length - 1; i++) grams.push(run.slice(i, i + 2));
    } else grams.push(run);
  }
  return grams;
}

function bm25Model(docs) {
  const toks = docs.map((d) => tokenize(d.text));
  const df = new Map();
  for (const t of toks) for (const term of new Set(t)) df.set(term, (df.get(term) || 0) + 1);
  const N = docs.length;
  const avgdl = toks.reduce((a, t) => a + t.length, 0) / Math.max(1, N);
  return {
    score(query) {
      const terms = tokenize(query);
      return docs.map((_, i) => {
        const t = toks[i], dl = t.length;
        const tf = new Map();
        for (const term of t) tf.set(term, (tf.get(term) || 0) + 1);
        let s = 0;
        for (const term of terms) {
          const f = tf.get(term) || 0;
          if (!f) continue;
          const n = df.get(term) || 0;
          const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
          s += idf * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * dl) / avgdl)));
        }
        return s;
      });
    },
  };
}

function cosineRanking(qv, mvs) {
  const norm = (v) => Math.sqrt(v.reduce((a, x) => a + x * x, 0));
  const qn = norm(qv) || 1;
  return mvs.map((v) => {
    const vn = norm(v) || 1;
    let dot = 0;
    for (let i = 0; i < qv.length; i++) dot += qv[i] * v[i];
    return dot / (qn * vn);
  });
}

function order(scores) {
  return scores.map((s, i) => [i, s]).sort((a, b) => b[1] - a[1]).map(([i]) => i);
}

function rrf(semanticScores, bm25Scores) {
  const sem = order(semanticScores), bm = order(bm25Scores);
  const acc = new Map();
  sem.forEach((doc, rank) => acc.set(doc, (acc.get(doc) || 0) + 1 / (RRF_K + rank + 1)));
  bm.forEach((doc, rank) => acc.set(doc, (acc.get(doc) || 0) + 1 / (RRF_K + rank + 1)));
  return [...acc.entries()].sort((a, b) => b[1] - a[1]).map(([i]) => i);
}

function metrics(rankingIdx, relevantSet, k) {
  let hits = 0;
  for (let i = 0; i < Math.min(k, rankingIdx.length); i++) if (relevantSet.has(rankingIdx[i])) hits++;
  const precision = hits / k;
  const recall = relevantSet.size ? hits / relevantSet.size : 0;
  let rr = 0;
  for (let i = 0; i < rankingIdx.length; i++) if (relevantSet.has(rankingIdx[i])) { rr = 1 / (i + 1); break; }
  return { precision, recall, rr };
}

async function embed(model, inputs) {
  const res = await fetch(`${OLLAMA}/api/embed`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, input: inputs }),
  });
  if (!res.ok) throw new Error(`embed ${model} -> ${res.status}`);
  return (await res.json()).embeddings;
}

// ---------------------------------------------------------------- 主流程
const clubs = (await (await fetch(`${API}/api/clubs`)).json()).filter((c) => c.recruiting);
const docs = clubs.map((c) => ({
  name: c.name,
  text: [c.name, c.category, c.description, c.tags].filter(Boolean).join('\n'),
}));
const nameIndex = new Map(docs.map((d, i) => [d.name, i]));

console.log(`候选社团 ${docs.length} 个：${docs.map((d) => d.name).join('、')}`);
for (const [, , , rel] of QUERIES) {
  for (const name of expand(rel)) if (!nameIndex.has(name)) console.log(`  ⚠ 标注里的社团不在候选集中：${name}`);
}

const bm25 = bm25Model(docs);
const ENCODERS = ['qwen3-embedding:0.6b', 'bge-m3'];
const METHODS = [['纯关键词', 'bm25'], ['纯语义', 'semantic'], ['混合（本文）', 'hybrid']];

const report = { generatedAt: new Date().toISOString(), candidates: docs.map((d) => d.name), encoders: {}, queries: QUERIES.map((q) => ({ id: q[0], type: q[1], text: q[2], relevant: q[3] })) };

for (const encoder of ENCODERS) {
  const docVecs = await embed(encoder, docs.map((d) => d.text));
  const queryVecs = await embed(encoder, QUERIES.map((q) => q[2]));
  const perMethod = {};
  for (const [, key] of METHODS) perMethod[key] = { p3: [], p5: [], r3: [], r5: [], rr: [], hr: [], byType: {} };

  QUERIES.forEach((q, qi) => {
    const [id, type, text, rel] = q;
    const relevantSet = new Set(expand(rel).map((n) => nameIndex.get(n)).filter((v) => v !== undefined));
    const bmScores = bm25.score(text);
    const semScores = cosineRanking(queryVecs[qi], docVecs);
    const rankings = { bm25: order(bmScores), semantic: order(semScores), hybrid: rrf(semScores, bmScores) };
    for (const [, key] of METHODS) {
      const r = rankings[key];
      const p3 = metrics(r, relevantSet, 3), p5 = metrics(r, relevantSet, 5);
      perMethod[key].p3.push(p3.precision);
      perMethod[key].p5.push(p5.precision);
      perMethod[key].r3.push(p3.recall);
      perMethod[key].r5.push(p5.recall);
      perMethod[key].rr.push(p5.rr);
      perMethod[key].hr.push(p3.precision > 0 ? 1 : 0);
      const t = (perMethod[key].byType[type] ??= { p3: 0, p5: 0, rr: 0, n: 0 });
      t.p3 += p3.precision; t.p5 += p5.precision; t.rr += p5.rr; t.n += 1;
      (perMethod[key].detail ??= []).push({ id, type, text, top3: r.slice(0, 3).map((i) => docs[i].name), hit: [...r.slice(0, 3)].some((i) => relevantSet.has(i)) });
    }
  });

  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const summary = {};
  for (const [label, key] of METHODS) {
    const m = perMethod[key];
    summary[label] = { p3: avg(m.p3), p5: avg(m.p5), recall3: avg(m.r3), recall5: avg(m.r5), mrr: avg(m.rr), hit3: avg(m.hr), byType: m.byType, detail: m.detail };
  }
  report.encoders[encoder] = summary;
  console.log(`\n=== ${encoder} ===`);
  for (const [label] of METHODS) {
    const s = summary[label];
    console.log(`${label.padEnd(12)} R@3=${s.recall3.toFixed(3)}  R@5=${s.recall5.toFixed(3)}  MRR=${s.mrr.toFixed(3)}  命中@3=${s.hit3.toFixed(3)}`);
  }
}

writeFileSync(new URL('./report.json', import.meta.url), JSON.stringify(report, null, 2));

// ---------------------------------------------------------------- Markdown
const md = [];
md.push('# 推荐排序方案对比实验', '');
md.push(`生成时间：${report.generatedAt}`);
md.push(`候选社团 ${docs.length} 个（均在招新）：${docs.map((d) => d.name).join('、')}`, '');
md.push(`参数：BM25 k1=${K1}, b=${B}；RRF k=${RRF_K}；查询 ${QUERIES.length} 条，8 类`, '');
md.push('## 总体结果', '');
md.push('| 编码器 | 方案 | Recall@3 | Recall@5 | MRR | 命中@3 |', '|---|---|---|---|---|---|');
for (const encoder of ENCODERS) {
  for (const [label] of METHODS) {
    const s = report.encoders[encoder][label];
    md.push(`| ${encoder} | ${label} | ${s.recall3.toFixed(3)} | ${s.recall5.toFixed(3)} | ${s.mrr.toFixed(3)} | ${s.hit3.toFixed(3)} |`);
  }
}
md.push('', '## 分类别结果（混合方案）', '');
md.push('| 查询类型 | 条数 | P@3 | P@5 | MRR |', '|---|---|---|---|---|');
const types = [...new Set(QUERIES.map((q) => q[1]))];
for (const encoder of ENCODERS) {
  md.push(`| **${encoder}** | | | | |`);
  const byType = report.encoders[encoder]['混合（本文）'].byType;
  for (const t of types) {
    const v = byType[t];
    if (!v) continue;
    md.push(`| ${t} | ${v.n} | ${(v.p3 / v.n).toFixed(3)} | ${(v.p5 / v.n).toFixed(3)} | ${(v.rr / v.n).toFixed(3)} |`);
  }
}
md.push('', '## 逐条明细（混合方案，top3）', '');
md.push('| 编号 | 类型 | 查询 | top3 | 命中 |', '|---|---|---|---|---|');
for (const d of report.encoders[ENCODERS[0]]['混合（本文）'].detail) {
  md.push(`| ${d.id} | ${d.type} | ${d.text} | ${d.top3.join(' / ')} | ${d.hit ? '✓' : '✗'} |`);
}
writeFileSync(new URL('./report.md', import.meta.url), md.join('\n'));
console.log('\n已写出 experiments/report.md 与 report.json');

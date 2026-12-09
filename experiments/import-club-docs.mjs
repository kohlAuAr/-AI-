/**
 * 用平台内真实社团数据生成社团自述文档，并补充平台使用说明，
 * 一起导入知识库（PUBLIC），让资料库覆盖"社团介绍"这一主题。
 */
const CAMPUS = 'http://127.0.0.1:8090';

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
const clubs = await (await fetch(`${CAMPUS}/api/clubs`)).json();
const target = clubs.filter((c) => ['程序设计社', '摄影社', '志愿服务社', '回声音乐社', '山野户外社', '电影社'].includes(c.name));
console.log(`取到 ${target.length} 个社团用于生成自述`);

const docs = [];
for (const c of target) {
  docs.push([`${c.name}-社团介绍.md`, [
    `# ${c.name}`,
    '',
    `- 类别：${c.category}`,
    `- 校区：${c.campus}`,
    `- 招新状态：${c.recruiting ? '正在招新' : '暂不招新'}`,
    `- 成员人数：${c.members ?? '以平台显示为准'}`,
    c.tagline ? `- 一句话介绍：${c.tagline}` : '',
    '',
    '## 社团介绍',
    c.description || '暂无介绍。',
    '',
    '## 招新条件',
    c.requirements || '暂无特殊要求。',
    '',
    '## 常规活动',
    `- 时间：${c.schedule || '待安排'}`,
    `- 地点：${c.place || '待安排'}`,
    '',
    '## 兴趣标签',
    c.tags || '无',
    '',
    '> 本页内容来自校园社团平台中该社团的公开资料。',
    '',
  ].filter((l) => l !== undefined).join('\n')]);
}

docs.push(['平台使用说明-入社与报名.md', `# 平台使用说明：入社申请与活动报名

## 如何申请加入社团
1. 登录后进入「社团」，选择目标社团。
2. 在社团页点击申请按钮，填写申请理由（说明兴趣与可投入时间）。
3. 提交后申请进入该社团负责人的审核列表，等待审核结果。
4. 审核通过后成为正式成员；审核意见会通过站内消息通知。

## 如何报名活动
1. 进入「活动」，选择状态为报名中的活动。
2. 点击报名；人数达到上限时不再接受报名，提示名额已满。
3. 报名成功后可在「我的」的报名记录中查看时间与地点。
4. 无法参加时请及时取消报名，名额会释放给其他同学。

## 签到规则
- 签到码由社团负责人开启，活动开始前 30 分钟内方可开启。
- 负责人手动关闭签到后不再接受签到。
- 已报名但未签到会记录为缺席。

## 账号与权限
- 学生自助注册的账号固定为学生权限。
- 社团负责人账号由平台管理员开通，负责本社团的招新、活动与经费。
- 平台管理员负责新建社团、指定负责人、首页内容与模型配置。
`, ]);

docs.push(['平台使用说明-社团管理.md', `# 平台使用说明：社团负责人操作

## 维护社团资料
在「社团设置」中可修改社团名称、类别、介绍、招新条件、时间地点，以及页面外观（主题色、封面、一句话简介、公告）。
保存后学生端立即生效；关闭招新会保留已有申请与成员记录。

## 审核入社申请
「招新审核」中逐条处理申请：通过后在同一事务内写入成员并发送通知；
驳回需填写理由，申请人会收到通知。

## 发布活动
「活动管理」中新建草稿，补齐真实时间、地点与人数后发布。
已发布活动在学生端可见；已有人报名时不能修改时间与地点，人数上限不能少于已报名人数。

## 经费记账
「经费台账」记录活动预算与支出。金额使用十进制，更正采用冲销（void）方式，保留原始记录而不是删除。
`, ]);

docs.push(['平台使用说明-常见问题.md', `# 常见问题

## 我可以同时加入几个社团？
没有数量限制，但请注意活动时间冲突需要自行协调。

## 申请多久能审核？
由社团负责人处理，平台不做自动审核。审核结果通过站内消息通知。

## 为什么推荐里没有某个社团？
推荐只从"正在招新"的社团中选择。已停止招新的社团不会出现在推荐结果中。

## 推荐结果是怎么排序的？
综合社团名称、类别、介绍与标签做语义匹配与关键词匹配，两路结果融合排序；
分数表示相关性，不是录取概率。招新条件与时间仍需本人确认。

## 忘记密码怎么办？
当前版本未提供线上找回，请联系平台管理员重置。

## 我的兴趣描述会被别人看到吗？
兴趣描述仅用于生成你自己的推荐，不展示给其他学生。
`, ]);

let ok = 0;
for (const [name, content] of docs) {
  const form = new FormData();
  form.append('file', new Blob([content], { type: 'text/markdown' }), name);
  form.append('visibility', 'PUBLIC');
  const res = await fetch(`${CAMPUS}/api/ai/knowledge`, {
    method: 'POST', headers: { Cookie: auth.cookies, [auth.header]: auth.csrf }, body: form,
  });
  if (res.ok) { ok++; console.log(`✓ ${name}`); }
  else console.log(`✗ ${name}: ${res.status} ${(await res.text()).slice(0, 100)}`);
}
console.log(`\n导入 ${ok}/${docs.length} 份`);

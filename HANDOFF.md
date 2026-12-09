# 校园社团活动管理与招新平台 · 交接说明

> 本文件供接手的开发者（人类或 AI 编码助手）快速理解现状。配套目录见文末。

## 1. 项目是什么

一个可运行的毕业设计项目，面向高校学生社团的招新、活动、报名、签到与经费管理，并带一个只读的智能辅助模块。

- 论文题目：基于微服务与人工智能的校园社团活动管理与招新平台的设计与实现
- 答辩时间：2027-01-07；论文定稿约 2027-01-03
- 当前状态：功能闭环，前后端与两个服务均可本地运行；论文正文仍在撰写

## 2. 技术栈与结构

```
campus-club-platform/
  campus-service/   Spring Boot 3.4.2，业务服务，端口 8090，默认 H2 文件库
  ai-service/       Spring Boot 3.4.2，智能服务，端口 8091，独立 H2 库
  frontend/         Vue 3 + Vite 6 + Naive UI，开发端口 5178
  deploy/           生产部署（MySQL + Nginx + HTTPS，端口 8448），需要 Docker
  scripts/          启动、停止、验收脚本
  docs/             设计文档与工作流说明
  experiments/      论文实验脚本与结果
```

两个后端必须同时运行，前端只调 campus-service（8090），由它反向代理到 ai-service（8091，内部令牌）。

## 3. 本地启动

```powershell
scripts\init-local.ps1        # 首次：生成本地配置（含内部令牌），只运行一次
scripts\start-dev.ps1         # 启动三个进程，日志写入 .run\
scripts\stop-dev.ps1
```

- 前端 http://127.0.0.1:5178
- 业务服务 http://127.0.0.1:8090
- 智能服务 http://127.0.0.1:8091
- 模型服务 Ollama 需要单独运行在 11434（本项目不管启停）

`restart-ai.ps1` / `restart-campus.ps1` 可只重启单个服务。**在 Windows 上重新打包 campus-service 前必须先停掉进程**，否则 jar 被占用。

## 4. 演示账号

| 账号 | 密码 | 角色 | 说明 |
|---|---|---|---|
| 123 | 123 | 学生 | 主演示账号 |
| student2 | 123 | 学生 | 次要学生 |
| 456 | 456 | 社团负责人 | 负责摄影社 |
| 000 | 123 | 社团负责人 | 负责电影社 |
| 789 | 789 | 平台管理员 | 建社团、开负责人账号、海报、模型配置 |

首次启动时 `DemoData` 会自动生成上述账号与演示社团。密码均为演示用途，不得用于任何对外环境。

## 5. 已完成的功能

- 身份与权限：注册固定为学生；会话 + CSRF；改密后旧会话立即失效；平台管理员不继承社团负责人权限
- 社团：列表、详情、主题（封面/主题色/一句话简介/公告）、招新开关
- 招新：申请、审核（同事务写成员并发通知）、成员名单
- 活动：草稿 → 发布 → 取消；报名（行锁防超卖）、取消报名、签到码（开始前 30 分钟可开启）
- 经费：预算、支出、冲销（void 保留原记录）、按社团汇总
- 通知：站内消息，报名与审核触发
- 平台管理：新建社团并指定已有负责人账号、开通负责人账号、首页海报、模型配置（保存→测试→启用三步）
- 智能辅助：兴趣推荐（BM25 + 向量余弦 + RRF 融合）、资料问答（检索 + 引用校验，无法核实即拒答）、只读工具调用的策划助手

## 6. 尚未完成 / 明确不做

未完成：
- 论文正文（第 3–7 章），这是当前主要工作
- 答辩 PPT

明确不做（已写入论文"未来工作"）：
- 负责人转让流程（仅支持平台管理员建社团时指定）
- 社团内部头衔（社长/副社长）
- 时间冲突自动检测（需排课数据）
- 密码找回、支付、多级审批
- 外部 MCP、多智能体

## 7. 关键设计约束（改动时必须保持）

1. **不要引入 Elasticsearch**。关键词检索是 `ai-service/.../recommendation/Bm25.java` 里的内存实现，这是刻意的取舍。
2. **对话模型切换必须走 `/platform/models` 的保存→测试→启用三步**。只改环境变量无效：生效配置来自数据库 `platform_models` 的启用记录，且优先级高于环境变量，重启不丢。
3. **AI 只读**。工具白名单在 AgentService，最多 3 次调用、4 轮模型；不得加入写操作。
4. **回答必须带引用编号**，解析不出引用就拒答（502），这是有意设计，不要改成"宽松放行"。
5. **报名与审核必须使用行锁 + 事务**，不要改成先查后写。
6. 前端样式集中在 `frontend/src/community/design-system.css`，所有规则加 `.community-app` 前缀；表单宽度统一 640px。
7. 不要提交 `.env.local`、数据库文件、模型密钥。

## 8. 验证命令

```powershell
mvn -DskipTests=false test          # 后端：campus 84 项 + ai 62 项
cd frontend; npm run build          # 前端构建
npm run test:prototype              # 234 断言 / 30 个路由
npm run test:business; test:club-settings; test:ai-workflows; test:finance; test:check-in
node scripts/smoke.mjs              # 三进程联通
```

当前基线：后端 146 项全绿；前端 9 套回归全绿；构建通过。

## 9. 论文实验（experiments/）

```powershell
node experiments/eval-recommendation.mjs   # 3 方案 × 2 编码器，32 条查询
node experiments/perf.mjs                  # 接口 P50/P95
node experiments/eval-rag.mjs              # 15 问资料问答评测
node experiments/import-knowledge.mjs      # 抓取学校公开文件入库
```

结果见 `experiments/report.md`、`report.json`。核心结论：
- 20 个候选社团下，混合排序在 R@3/R@5/MRR 上均最优（0.599 / 0.724 / 0.828）
- 换 bge-m3 后纯语义即超过原混合方案 → 编码器质量的影响大于融合策略
- 资料问答检索命中率 100%，生成成功率本地 3B 为 66.7%、云端 deepseek-chat 为 100%

## 10. 已知坑

- H2 `RunScript` 读取 SQL 文件按系统编码解析，写中文 SQL 必须存成 GBK（PowerShell `-Encoding Default`），否则中文变乱码。
- 会话登录后 CSRF 令牌会轮换，脚本必须重新 GET `/api/auth/session` 取新令牌，否则写操作 403。
- 启动脚本会检查端口占用并拒绝启动，需先停旧进程。
- 前端 SSR 测试必须使用 `frontend/scripts/render.mjs` 安装真实 css-render 适配器，不要用测试桩替换 Naive UI 组件。
- 消息中心表名是 `station_notification`，不是 `notification`。

## 11. 论文材料在哪

论文文档（开题报告、文献综述、写作大纲、三线表、7 张插图、答辩分镜）不在本仓库内，
存放在 `C:\Users\15165\OneDrive\Desktop\毕业设计\`。它们是二进制文档、会频繁修改，
放进 git 只污染历史，因此单独存放。

本仓库内与论文相关的只有：
- `experiments/` 实验脚本与结果（report.md / report.json）
- `docs/` 设计与工作流文档


接手开发时，先读 `项目源码/AGENTS.md` 与 `项目源码/docs/` 下的工作流文档，那里记录了更细的约定与验收方式。

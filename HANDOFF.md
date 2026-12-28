# HANDOFF · VOTUM 匿名问卷（网页版）

> 给接手这个仓库的下一位 AI / 开发者。读完这一页就能上手。
> 最后更新：2026-12-27

## 0. 三十秒了解

- **它是什么**：一个匿名问卷工具。任何人创建问卷 → 拿到 10 位编号 → 把编号发给别人 → 别人匿名作答 → 创建者凭恢复密钥看统计。
- **代码来历**：早期在 Replit 里搭的，后来导出为当前目录，部署在腾讯云 CloudBase Run。
- **线上地址**：https://anon-survey-294194-7-1465459294.sh.run.tcloudbase.com/
- **一句话技术栈**：React 19 + Vite 7 前端，Express 4 后端，数据存 CloudBase PostgreSQL（走 PostgREST HTTP API）。
- **当前状态**：线上可用，无 git 历史、无测试、无 CI。

## 1. 先读这五个文件（按顺序）

| 顺序 | 文件 | 为什么读它 |
|---|---|---|
| 1 | `server/storage.ts` | 数据层 + 匿名身份的全部约定（hash 规则、接口签名、CloudBase 客户端） |
| 2 | `server/routes.ts` | 全部 API、Zod 校验、鉴权判定、限流桶 |
| 3 | `shared/schema.ts` | 四张表的字段定义 |
| 4 | `client/src/lib/survey-api.ts` | 前端怎么带 `x-participant-secret` / `x-owner-recovery-key` |
| 5 | `client/src/App.tsx` | 5 条路由，页面入口 |

## 2. 本地跑起来

```bash
npm install

# 方式 A：内存模式（零配置，数据重启即丢，适合调 UI）
npm run dev            # http://localhost:5000

# 方式 B：连真实 CloudBase 数据库（需要服务端 API Key，运行时隐藏输入）
./script/dev-cloudbase.sh

# 类型检查
npm run check

# 构建 + 生产运行（必须提供 CloudBase 环境变量，否则直接抛错）
npm run build && npm start
```

## 3. 现状清单

**已完成**

- 创建 / 编辑 / 删除问卷，题目增删改（带 `version` 乐观锁，冲突返回 409）
- 匿名作答，同一浏览器（`participantHash` 维度）只保留一份回答，可覆盖更新
- 聚合统计 `GET /api/surveys/:code/results`，原始数据导出 `GET /api/surveys/:code/export`
- 中英双语（`client/src/lib/i18n.ts`），5 套主题配色（`client/src/lib/themes.ts`）
- 请求限流（内存桶：创建 5/分、写题 30/分、作答 20/分）
- 生产启动前 `healthCheck()`，连不上 CloudBase 就拒绝服务
- 日志脱敏：只记 method/path/状态码/耗时

**未完成 / 已知缺口（按优先级）**

1. **没有内容安全检测**。`routes.ts` 只有 Zod 的长度与格式校验，创建问卷、题干、文字回答均可写入任意内容。小程序版已接 `security.msgSecCheck`，网页版没有 —— 如果要做公开推广或上架，这是首要补齐项。
2. **无测试、无 CI、无 lint**。`package.json` 只有 `tsc` 检查。
3. **限流桶在内存里**（`rateBuckets` Map）。多实例部署或重启后失效，仅作兜底。
4. **题型与小程序版不一致**：网页版 `single | multiple | text`；小程序版 `single | multiple | open | scale`（多了量表题）。两边目前是两套独立实现。
5. **`users` 表是模板遗留**，业务未使用（`shared/schema.ts` 里有，可删）。
6. **`build.ts` 的 allowlist 有大量未使用依赖**（`openai`、`stripe`、`xlsx` 等），Replit 模板残留，可清理。
7. **依赖 Replit 插件**：`vite.config.ts` 里直接 import `@replit/vite-plugin-runtime-error-modal`，`package.json` 还有两个 `@replit/*` devDeps；离开 Replit 后保留也能跑，但属于可清理的技术债。
8. **`.replit` 文件仍在仓库里**，是 Replit 平台配置，不影响 GitHub / Docker 部署，可留可删。

## 4. 不能破的约束（改代码前先看）

- **匿名是产品承诺**：不得新增登录、不得收集微信/手机号/邮箱/设备指纹来替代现有匿名标识。
- **`ownerSecretHash` 与恢复密钥**：服务端只存 `sha256("owner", key)`，明文只在创建响应里返回一次，不得落库、不得写日志。
- **`participantHash`**：`sha256("participant:" + surveyId, x-participant-secret)`，前端 secret 存 `localStorage`，不关联任何身份。
- **生产禁止 `DATABASE_URL` 直连**，统一走 CloudBase PostgREST HTTP API（`storage.ts` 里有显式拦截）。
- **生产缺 CloudBase 变量必须启动失败**，不能静默退回内存存储。
- 日志里不得出现回答内容、恢复密钥。

## 5. 踩过的坑

- `npm run dev` 是内存模式：**不配环境变量不算故障**，是设计如此（`NODE_ENV=development` 才允许 memory storage）。
- `CLOUDBASE_APIKEY` 在代码里接受两个别名：`CLOUDBASE_API_KEY`、`CLOUDBASE_PG_ACCESS_TOKEN`，三选一即可。
- CloudBase 环境 ID 写在 `script/dev-cloudbase.sh` 第 11 行（明文，非密钥）；API Key 靠交互式输入，**不在仓库里**。
- 生产入口是 `dist/index.cjs`（esbuild 打出的单文件），不是 `server/index.ts`。
- Docker 镜像是 `node:20-alpine`，两阶段构建；`EXPOSE 5000`。
- `vite.config.ts` 的 `root` 指向 `client/`，静态产物输出到 `dist/public`。
- `client/src/lib/survey-api.ts` 里 `surveyRequest` 会自动从 `localStorage` 取恢复密钥塞进请求头；排查 403 时先看这个 key 有没有存上。

## 6. 账号与资源（交接用）

| 项 | 值 |
|---|---|
| 线上站点 | https://anon-survey-294194-7-1465459294.sh.run.tcloudbase.com/ |
| CloudBase 环境 ID | `votum-web1-d6ghris451f9faab6`（见 `script/dev-cloudbase.sh`） |
| CloudBase 服务端 API Key | **不在仓库内**，找项目所有者索取；本地用 `./script/dev-cloudbase.sh` 隐藏输入 |
| GitHub 账号 | `share53880`（本机 `gh` 已登录，含 `repo` scope） |
| 数据库 | CloudBase PostgreSQL，表结构见 `migrations/` |

> 仓库若设为 public：`CLOUDBASE_ENV_ID` 会暴露（本身不是密钥，但没有 API Key 无法访问数据）。
> 建议先 private，确认没有真实用户数据再考虑公开。

## 7. 姊妹项目：微信小程序版

不在本仓库内，独立目录：

```
/Users/hanzhen/WorkBuddy/2026-10-22-17-25-23/votum-miniprogram
```

- **状态**：原生小程序工程骨架，4 个页面（index / design / take / result）+ 单入口云函数 `cloudfunctions/api`。已通过静态自检（JSON 合法、页面文件齐全、事件处理函数全部有定义、标签配对正确），**未在真机跑过**，因为还没有 AppID 和云开发环境 ID。
- **它和本项目的区别**：不是同一套前端，是按业务重写的。后端也不同 —— 小程序用**微信云开发的云函数 + 云数据库**（单入口 action 路由：`createSurvey` / `getSurvey` / `submitResponse` / `getResult` / `listMine`），不依赖 CloudBase PostgreSQL。
- **它比网页版多做了的**：`msgSecCheck` 内容安全、题型含 `scale` 量表、创建/作答时校验更严。
- **它缺的**：没有问卷编辑（创建后不可改）、统计最多扫 3000 份。
- **共享的设计**：10 位编号（去掉易混字符 `0 O 1 I`）、恢复密钥只返回一次且只存哈希、openid 只参与哈希不落库。
- 详细操作见 `votum-miniprogram/README-上手手册.md`。

如果要统一：推荐方向是**把网页版接到云开发云函数**（或反之），只留一套后端。上表中「小程序多做的内容安全」是网页版该借鉴的第一项。

## 8. 建议的下一步

1. 补内容安全检测（网页版目前完全缺，参考小程序 `cloudfunctions/api/index.js` 的 `secCheck` 做法，改用微信 `msgSecCheck` 或接第三方审核）
2. 补最基本的接口测试（创建 → 加题 → 作答 → 统计 一条主链路即可）
3. 把限流从内存桶换成持久化方案（如 CloudBase 存储或 Redis）
4. 对齐两端的题型定义（`scale`）
5. 清理 Replit 遗留依赖与无用表
6. 再考虑两端后端合并

## 9. 本地文件速查

文件都在，不是待办：

- `README.md` —— 仓库门面（人看）
- `HANDOFF.md` —— 本文（AI / 维护者看）
- `.env.example` —— 环境变量模板
- `LICENSE` —— MIT
- `.gitignore` —— 已忽略 `node_modules`、`dist`、`.env*`（保留 `.env.example`）

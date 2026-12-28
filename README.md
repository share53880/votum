# VOTUM · 匿名问卷

> 创建匿名问卷，用一串 10 位编号邀请任何人作答。无需登录，不记名。

线上地址：https://anon-survey-294194-7-1465459294.sh.run.tcloudbase.com/

---

## 它做什么

- **创建**：填标题、说明，逐题添加（单选 / 多选 / 填空），选主题配色
- **分发**：创建后得到一个 10 位编号（如 `VCNJN3T862`），分享链接或二维码即可邀请
- **作答**：拿到编号就能答题，不需要账号；同一浏览器只能提交一份，可修改自己的回答
- **统计**：发起人凭恢复密钥查看聚合结果，或导出原始数据
- **匿名**：不存姓名、邮箱、手机号，也不存任何可以直接识别个人身份的信息

界面支持中文 / 英文切换。

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | React 19 · Vite 7 · TypeScript · Tailwind CSS 4 · wouter · TanStack Query · Radix UI · Zustand |
| 后端 | Node 20 · Express 4 · Zod 校验 |
| 数据 | CloudBase PostgreSQL（经 PostgREST HTTP API，服务端调用，无直连连接串）；开发态可退化为内存存储 |
| 构建 | Vite（前端）+ esbuild（服务端打包成单文件 `dist/index.cjs`） |
| 部署 | Docker → 腾讯云 CloudBase Run |

## 仓库结构

```
.
├── client/                 前端（Vite root）
│   ├── index.html
│   ├── public/             favicon、opengraph 图
│   └── src/
│       ├── App.tsx         路由
│       ├── pages/          home / survey-hub / survey-design / survey-take / survey-results
│       ├── components/     share-panel 与 ui/（Radix 封装）
│       └── lib/            survey-api（请求封装）、store、themes、i18n、queryClient
├── server/                 后端
│   ├── index.ts            Express 入口，启动前强制 healthCheck
│   ├── routes.ts           全部 /api 路由与 Zod schema
│   ├── storage.ts          SurveyStorage 接口 + CloudBase Postgres 实现 + 内存实现
│   ├── static.ts           生产态静态文件服务
│   └── vite.ts             开发态挂 Vite 中间件
├── shared/schema.ts        Drizzle 表定义（surveys / questions / responses / users）
├── migrations/             SQL 迁移（0000 建表、0001 安全策略）
├── script/
│   ├── build.ts            构建脚本
│   └── dev-cloudbase.sh    本地连 CloudBase 启动（交互式读入 API Key）
├── Dockerfile              多阶段构建，产物镜像
├── drizzle.config.ts
└── vite.config.ts
```

## 本地运行

前置：Node 20+。

```bash
npm install
```

### 方式 A：内存模式（最快，数据不落盘）

```bash
npm run dev
```

打开 http://localhost:5000 。数据存在进程内 `MemorySurveyStorage`，**重启即清空**。
适合调试界面与交互，不需要任何环境变量。

### 方式 B：连 CloudBase（验证真实链路）

需要 CloudBase 环境的服务端 API Key：

```bash
./script/dev-cloudbase.sh
```

脚本会隐藏输入 Key，注入 `CLOUDBASE_ENV_ID` / `CLOUDBASE_APIKEY` 后执行 `npm run dev`。
**Key 不会被写入文件，也不会打印。**

### 构建与生产运行

```bash
npm run build   # 产出 dist/public（前端）+ dist/index.cjs（服务端）
npm start       # 生产模式启动，必须提供 CloudBase 环境变量
npm run check   # TypeScript 类型检查
```

## 环境变量

复制 `.env.example` 为 `.env` 使用。**真实值绝不进仓库。**

| 变量 | 必填 | 说明 |
|---|---|---|
| `CLOUDBASE_ENV_ID` | 生产必填 | CloudBase 环境 ID |
| `CLOUDBASE_APIKEY` | 生产必填 | CloudBase 服务端 API Key（别名 `CLOUDBASE_API_KEY` / `CLOUDBASE_PG_ACCESS_TOKEN`） |
| `CLOUDBASE_REGION` | 否 | 默认 `mainland` |
| `PORT` | 否 | 默认 `5000` |

生产模式下如果缺少 CloudBase 变量，服务会**直接启动失败**（故意 fail-closed，不允许带着空数据库接匿名问卷流量）；同时禁止 `DATABASE_URL` 直连。

## API 一览

所有接口在 `/api` 下，JSON 进出。

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| POST | `/api/surveys` | 公开（限流 5/分钟） | 创建问卷，返回 `recoveryKey`（只此一次） |
| GET | `/api/surveys/:code` | 公开 | 问卷 + 题目 + 我的回答 + 是否 owner |
| PATCH | `/api/surveys/:code` | 发起人 | 改标题、说明、主题 |
| DELETE | `/api/surveys/:code` | 发起人 | 删除问卷及其题目、回答 |
| POST | `/api/surveys/:code/questions` | 持有该浏览器匿名标识 | 新增题目 |
| PATCH | `/api/surveys/:code/questions/:questionId` | 题目创建者或发起人 | 修改题目，需带 `version` 做乐观锁 |
| DELETE | `/api/surveys/:code/questions/:questionId` | 题目创建者或发起人 | 删除题目 |
| PUT | `/api/surveys/:code/my-response` | 持有匿名标识 | 提交或覆盖我的回答 |
| GET | `/api/surveys/:code/results` | 公开 | 聚合统计（选项计数 / 文字题回答数） |
| GET | `/api/surveys/:code/export` | 发起人 | 导出原始数据 |

身份靠两个请求头，都来自浏览器：

- `x-participant-secret`：浏览器首次访问生成的 32 字节随机值，存 `localStorage`
- `x-owner-recovery-key`：创建问卷时服务端返回，存 `localStorage`

## 数据模型

- `surveys`（`code` 唯一、`owner_secret_hash`）
- `questions`（外键 `survey_id`，`options` 为 jsonb，`version` 乐观锁）
- `responses`（`survey_id` + `participant_hash` 唯一索引，`answers` 为 jsonb）
- `users` 表为历史残留，当前业务未使用

## 部署

CloudBase Run，使用仓库内 `Dockerfile`：

```bash
docker build -t votum .
docker run -p 5000:5000 -e CLOUDBASE_ENV_ID=... -e CLOUDBASE_APIKEY=... votum
```

运行时必须注入 `CLOUDBASE_ENV_ID` 与 `CLOUDBASE_APIKEY`。

## 匿名与安全设计

- 不保存任何 PII；`participantHash` 是 `sha256(scope + 随机 secret)`，无法反推个人
- 恢复密钥只在创建响应中出现一次，服务端只存哈希；丢失无法找回
- 提交答案、写题目、创建问卷分别有限流桶
- 生产启动前 `healthCheck()` 失败即拒绝服务
- 日志只记 method / path / 状态码 / 耗时，不记回答内容与恢复密钥

## 许可

MIT，见 [LICENSE](./LICENSE)。

交接给下一位维护者请先读 [HANDOFF.md](./HANDOFF.md)。

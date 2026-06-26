# Sub Hub

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A520-339933)](https://nodejs.org)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
[![CI](https://img.shields.io/badge/CI-passing-brightgreen)](#)

> 将多个机场订阅整合为一个可订阅地址的 Cloudflare Workers 应用。

Sub Hub 是一个轻量的订阅聚合服务。它会拉取你配置的多个上游订阅（Clash YAML 或 v2ray URI 列表），合并其中的代理节点，再以标准 Clash 配置的形式暴露在 Cloudflare Workers 上。访问者只需要配置一个订阅地址，就能拿到所有节点。

适合个人 / 小团队自用：搭建简单、零服务器成本、可随时下线。

---

## 目录

- [功能特性](#功能特性)
- [快速开始](#快速开始)
- [API](#api)
- [项目结构](#项目结构)
- [配置说明](#配置说明)
- [开发](#开发)
- [部署](#部署)
- [安全](#安全)
- [路线图 / FAQ](#路线图--faq)
- [贡献](#贡献)
- [许可证](#许可证)

---

## 功能特性

- **多格式解析**：自动识别 Clash YAML、vmess / trojan / ss (Shadowsocks) URI 列表，混合订阅也能解析。
- **多源合并**：把若干上游订阅合并到一份 Clash 配置中，并在节点名前保留来源标识。
- **Token 鉴权**：URL path 中的 token 是唯一的访问凭证，配置简单、零额外依赖。
- **5 分钟缓存**：响应携带 `Cache-Control: public, max-age=300`，可叠加 Cloudflare 边缘缓存。
- **零运行时依赖**：除了 Cloudflare Workers 提供的 `fetch`，没有任何三方包，启动快、体积小。
- **可观测**：内置 `/{token}/list` 与 `/{token}/info` 端点，便于排查订阅状态。

> 当前**不做节点去重**，会按上游原样保留所有节点，方便跨机场做高可用。

---

## 快速开始

### 0. 准备

- 一个 Cloudflare 账号（[注册地址](https://dash.cloudflare.com/sign-up)）。
- Node.js **>= 20**。
- 一个 shell。

### 1. 安装并启动本地开发

```bash
git clone https://github.com/ac227/sub-hub.git
cd sub-hub
npm install
```

复制一份本地环境变量模板：

```bash
cp .dev.vars.example .dev.vars
```

编辑 `.dev.vars`：

```ini
TOKEN=change-me-locally
SUBSCRIPTIONS=[{"name":"示例","url":"https://example.com/sub"}]
```

> `.dev.vars` 已在 `.gitignore` 中，请勿提交。

启动：

```bash
npm run dev
# → http://localhost:8787/{TOKEN}/sub
```

### 2. 部署到 Cloudflare

```bash
# 登录（首次需要）
npx wrangler login

# 在 Cloudflare 上设置 token（secret，**不要**写进 wrangler.toml）
npx wrangler secret put TOKEN
# 按提示输入，例如：openssl rand -hex 32 生成的字符串

# 设置订阅列表（非敏感配置，可放进 wrangler.toml 或 Dashboard）
# 方式 A：编辑 wrangler.toml 的 [vars] 区块
# 方式 B：Dashboard → Workers → Settings → Variables

# 部署
npm run deploy
```

部署完成后，控制台会输出形如：

```
Published sub-hub (x.xx sec)
  https://sub-hub.<your-subdomain>.workers.dev
```

通过 `https://sub-hub.<your-subdomain>.workers.dev/{TOKEN}/sub` 即可拿到合并后的订阅。

---

## API

所有响应均使用 `Cache-Control: public, max-age=300`。所有端点都要求路径第一段是有效 token，否则返回 `403 Forbidden`。

| 方法  | 路径                         | 说明                                                 |
| ----- | ---------------------------- | ---------------------------------------------------- |
| `GET` | `/{token}/sub`               | 返回合并后的 Clash YAML（默认全量）。                |
| `GET` | `/{token}/sub?name=<订阅名>` | 只返回指定名称的订阅。                               |
| `GET` | `/{token}/list`              | 列出已配置的订阅源（JSON）。                         |
| `GET` | `/{token}/info`              | 触发一次拉取并返回每个订阅源的节点数与错误（JSON）。 |

错误码：

| 状态码 | 含义                                                  |
| ------ | ----------------------------------------------------- |
| `200`  | 成功。                                                |
| `403`  | Token 缺失或错误。                                    |
| `404`  | 订阅为空、未找到对应名称的订阅，或没有节点。          |
| `500`  | 合并过程中出现未预期错误。响应中包含 `details` 字段。 |

### 调用示例

```bash
# 拿到合并后的订阅（保存为 yaml 文件即可拖入 Clash）
curl -sSL https://sub-hub.example.workers.dev/$TOKEN/sub -o clash.yaml

# 查看订阅源
curl https://sub-hub.example.workers.dev/$TOKEN/list | jq

# 查看实时统计
curl https://sub-hub.example.workers.dev/$TOKEN/info | jq
```

---

## 项目结构

```
.
├── src/
│   ├── index.ts          # Worker 入口，路由 / 响应 / 缓存
│   ├── config.ts         # 解析 SUBSCRIPTIONS 与 Token 校验
│   ├── merger.ts         # 拉取上游、解析、合并、生成 Clash YAML
│   └── parser/
│       ├── clash.ts      # Clash YAML 解析（最小实现，覆盖常用字段）
│       └── v2ray.ts      # vmess / trojan / ss URI 解析
├── .github/
│   ├── workflows/ci.yml  # Lint + Typecheck
│   ├── ISSUE_TEMPLATE/   # Bug / Feature / Question 模板
│   └── dependabot.yml
├── wrangler.toml         # Cloudflare Workers 部署配置
├── wrangler.example.toml # 部署配置示例（可复制为 wrangler.toml）
├── tsconfig.json
├── package.json
├── .eslintrc.cjs
├── .prettierrc
├── .editorconfig
├── .nvmrc
├── .dev.vars.example     # 本地环境变量模板
├── LICENSE               # MIT
├── README.md
├── CHANGELOG.md
├── CONTRIBUTING.md
└── SECURITY.md
```

---

## 配置说明

### 环境变量

| 名称            | 类型            | 必填 | 说明                                             |
| --------------- | --------------- | ---- | ------------------------------------------------ |
| `TOKEN`         | Secret (string) | ✅   | 访问凭证，建议使用 `openssl rand -hex 32` 生成。 |
| `SUBSCRIPTIONS` | JSON 字符串     | ✅   | 订阅源数组，格式见下。                           |

`SUBSCRIPTIONS` 结构：

```json
[
  { "name": "机场A", "url": "https://airport-a.example.com/api/v1/client/subscribe?token=xxx" },
  { "name": "机场B", "url": "https://airport-b.example.com/link/xxx?clash=1" }
]
```

- `name`：在该 Worker 内唯一，会作为节点名前缀之一，方便在 Clash 中识别来源。
- `url`：上游订阅地址，会以 `User-Agent: ClashForAndroid/2.5.12` 拉取。

### 缓存

- 应用层：`Cache-Control: public, max-age=300`。
- 边缘层：Cloudflare 默认对 Workers 响应进行边缘缓存，命中后会显著减少上游订阅请求。

如果你需要强制刷新，可以临时修改 token，或在 URL 中追加随机查询参数绕开浏览器缓存。

---

## 开发

```bash
npm run dev          # 启动 wrangler dev，监听 :8787
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run lint:fix     # eslint --fix
npm run format       # prettier --write
npm run format:check # prettier --check
```

CI 会跑 `typecheck` + `lint` + `format:check`，PR 合并前必须全部通过。

---

## 部署

支持的部署方式：

1. **Wrangler CLI（推荐）**

   ```bash
   npx wrangler deploy
   ```

2. **GitHub Actions / CI**：当前仓库未提供部署 workflow，避免把 Cloudflare 凭据暴露在公共仓库。如需自行接入，可参考 [`wrangler deploy` 官方文档](https://developers.cloudflare.com/workers/wrangler/commands/#deploy)。

部署前请确保：

- `TOKEN` 已经通过 `wrangler secret put` 设置好。
- `SUBSCRIPTIONS` 已经在 `wrangler.toml` 或 Dashboard 配置好。
- 已在 Cloudflare Dashboard 中确认 Workers 子域名。

---

## 安全

- **不要把真实 Token / 订阅地址提交到仓库**。请使用 `wrangler secret put` 与 Cloudflare Dashboard 注入。
- 上游订阅来源请使用你信任的提供方；本项目会原样内联它们的内容。
- 如果怀疑 Token 泄露，参见 [`SECURITY.md`](./SECURITY.md) 中的应急流程。

---

## 路线图 / FAQ

**Q：会去掉重吗？**
A：当前不做去重，方便跨机场做高可用。如果你需要去重，可以在 `src/merger.ts` 中自行添加。

**Q：支持哪些订阅格式？**
A：Clash YAML（仅代理列表）、v2ray 纯文本 URI（vmess / trojan / ss，Base64 编码或明文均可）。

**Q：为什么不支持 SS2022 / Hysteria / VLESS？**
A：欢迎 PR。`src/parser/v2ray.ts` 是入口，新增解析器后在 `merger.ts` 的 `detectFormat` 中接入即可。

**Q：可以加自定义 proxy-groups / rules 吗？**
A：可以。修改 `src/merger.ts` 的 `generateClashConfig` 函数。

---

## 贡献

参见 [`CONTRIBUTING.md`](./CONTRIBUTING.md)。提交 Bug / 功能请求时请使用对应的 Issue 模板。

---

## 许可证

本项目使用 [MIT 许可证](./LICENSE)。

# Contributing to Sub Hub

感谢你愿意为 Sub Hub 贡献代码或反馈。本文档说明本地开发流程、提交规范与 PR 流程。

## 开发环境

- Node.js `>= 20`（仓库根目录的 `.nvmrc` 固定到 20）。
- 包管理器：npm（推荐）。如果你使用 pnpm / yarn，请自行替换 `npm` 命令。
- 一个 Cloudflare 账号（仅在需要本地联调远程订阅或部署时）。

## 本地启动

```bash
# 1. 克隆并安装依赖
git clone https://github.com/ac227/sub-hub.git
cd sub-hub
npm install

# 2. 配置环境变量（用于本地 dev）
cp .dev.vars.example .dev.vars
# 编辑 .dev.vars，至少填入 TOKEN；SUBSCRIPTIONS 可保持为空数组

# 3. 启动本地 Worker
npm run dev
# 默认监听 http://localhost:8787
```

`.dev.vars` 文件已在 `.gitignore` 中，请勿提交任何包含真实订阅地址或个人 token 的文件。

## 代码风格

- 使用 [Prettier](https://prettier.io/) 统一格式，使用 [ESLint](https://eslint.org/) 检查常见问题。
- 提交前会自动通过 GitHub Actions 跑 `npm run lint` 与 `npm run typecheck`，请确保本地通过：

```bash
npm run lint
npm run typecheck
```

## 项目结构

```
.
├── src/
│   ├── index.ts        # Worker 入口，路由与响应
│   ├── config.ts       # 解析 SUBSCRIPTIONS、Token 校验
│   ├── merger.ts       # 订阅拉取、解析、合并、Clash 输出
│   └── parser/
│       ├── clash.ts    # Clash YAML 解析
│       └── v2ray.ts    # vmess / trojan / ss URI 解析
├── wrangler.toml       # Cloudflare Workers 部署配置
├── tsconfig.json
├── package.json
└── README.md
```

## 提交流程

1. Fork 仓库，从 `main` 切出特性分支：`git checkout -b feat/your-feature`。
2. 编写代码与必要的测试（如果有）。
3. 运行 `npm run lint && npm run typecheck`，确保全部通过。
4. 提交信息推荐使用 [Conventional Commits](https://www.conventionalcommits.org/)：
   - `feat: 支持 hysteria 协议解析`
   - `fix(merger): 修复空订阅返回 500 的问题`
   - `docs: 更新 API 文档`
5. 推送分支并发起 Pull Request，填写 PR 模板并关联相关 Issue。

## Issue 反馈

- 提交 Bug：请使用 Bug Report 模板，包含复现步骤、期望/实际行为、环境信息。
- 提出新功能：请使用 Feature Request 模板，说明动机、目标用户、备选方案。
- 提问：请优先在 Discussions 中发起，避免占用 Issue 资源。

## 安全问题

请勿在公开 Issue 中披露安全问题，参考 [`SECURITY.md`](./SECURITY.md) 中的流程。

## 行为准则

参与本项目即表示你同意遵守 [Contributor Covenant](https://www.contributor-covenant.org/) 的精神：开放、尊重、协作。

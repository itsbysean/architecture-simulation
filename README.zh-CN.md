# Architecture Simulation

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

根据架构描述或指定的代码仓库创建模型，在浏览器中回放请求流程。只需生成的 HTML 文件即可离线运行。

## 示例提示词

在首页选择“示例提示词”，点击“复制提示词”。安装技能后，将提示词粘贴到新对话中。

```text
请使用 architecture-simulation，模拟客户端调用 GET /orders/{id}。Order API 先处理 5ms，再同步查询 PostgreSQL 5ms，等待时保持占用槽位。两者各有 1 个槽位，最多排队 100 个请求。每秒 80 次，持续 1 秒，收尾 1 秒，采样间隔 108ms，种子 42。发布前先展示模型草稿和结果。
```

## 选择语言

在网站和 Studio 顶部可选择英语、韩语、日语或简体中文。示例链接会保留所选语言。系统依次检查网址参数（如 `?lang=zh-CN`）、已保存的设置和浏览器语言。打开本地文件时，浏览器可能无法保存设置。请重新生成旧版 HTML。模型名称、假设、来源和 JSON 保留原文。

## 一个应用，两种角色

每个部署单元都有一个文件夹，单个客户端或队列也一样。点击标题可隐藏或显示计数。折叠后仍可沿连线查看回放。

[订单应用](website/models/order-app.json)在同一面板中显示 API 和消费者。回放时点击标题或按 Enter 或空格键即可折叠或展开。副本数相同时，标题会显示该数量。槽位独立计算。只将确认属于同一应用的角色分组。

```json
{"view":{"positions":[],"applications":[{"label":"Order App","componentIds":["api","worker"]}]}}
```

## 安装和审核

需要 Node.js 24 或更高版本。请将下方路径替换为本地仓库的实际路径。

```sh
npx skills@1.8.1 add '/physical/path/to/architecture-simulation' --skill architecture-simulation --agent codex
```

在 AI 工具中指定[技能](skills/architecture-simulation/SKILL.md)，例如：

> 请用 architecture-simulation 为 GET /orders/{id} 建模。Order API 是一个应用，内部处理耗时 5 毫秒，同步调用 PostgreSQL 耗时 5 毫秒。等待响应时继续占用 API 槽位。设置一个槽位，每秒 80 个请求。

分析仓库时，请明确允许读取的目录。核对来源和假设，批准模型后再生成 HTML。

## 运行和结果

运行[同步订单查询](website/models/synchronous-api.json)，按客户端 → Order API → PostgreSQL 的顺序跟踪请求。控制器、服务层和数据访问层都包含在 API 应用中。PostgreSQL 是独立的数据库。选择组件，修改配置后可再次运行。

- 已用槽位包括正在处理和等待响应的任务。排队中的任务不占槽位。这个指标与 CPU 使用率不同。
- HTTP 统计到同步调用结束并收到消息发布确认为止。全流程（Root E2E）还会等待已接受的异步任务完成。截止时仍在处理的任务计为未完成。
- 队列容量按等待中的消息计算。消费者正在处理的消息单独统计。

## 范围和开发

支持 12 种组件，以及恒定、线性增长和短时突增三种负载。模拟不会发送真实请求。处理时间和失败率取决于模型假设。模型未涵盖重试、超时、CPU 和内存争用。

使用 Node.js 24 或更高版本和 pnpm 12.18.0。

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
pnpm dev
```

构建后运行 `node dist/cli/architecture-simulation.mjs --help` 查看命令。请参阅[模型规则](docs/contracts/model-v1.md)和 [JSON 架构](packages/contract/schema/architecture.schema.json)。

# 🧠 Deep Research Agent

![CI](https://github.com/yimingdicengmanong/deep-research-agent/actions/workflows/ci.yml/badge.svg)

一个基于 **多智能体 + MCP + RAG + 多模型路由** 的深度研究系统，TypeScript 实现。

输入一个研究主题，它会自动完成：**拆解问题 → 并行检索 → 汇总撰写**，产出一份结构化的深度研究报告。

## ✨ 特性

- **🤖 多智能体编排**：规划者（Planner）→ 研究员（Researcher）× N → 撰写者（Writer）
- **🔌 MCP 集成**：内置 MCP Server（`web_search` 工具），Agent 通过 MCP 协议调用工具
- **📚 RAG**：本地知识库 BM25 检索，与 web 搜索互补，结果可溯源
- **🔀 多模型路由**：DeepSeek / GPT-4o / 通义千问任意 OpenAI 兼容模型，自动故障降级
- **🛡️ 防幻觉**：研究员严格基于检索结果作答，报告明确标注信息缺口
- **🌐 双入口**：CLI + 内置 Web 界面，零前端构建工具链

## 🏗️ 架构

```mermaid
flowchart TB
    User[用户/Web/CLI] --> Orch[Orchestrator 编排器]
    Orch --> Planner[🧭 Planner 规划者]
    Planner --> R1[🔍 Researcher 1]
    Planner --> R2[🔍 Researcher 2]
    Planner --> R3[🔍 Researcher N]
    R1 & R2 & R3 --> Writer[✍️ Writer 撰写者]
    Writer --> Report[📄 研究报告]

    R1 --> Tools[🔧 工具层]
    Tools --> MCP[MCP Client]
    MCP -->|stdio| MCPServer[MCP Server]
    MCPServer --> Bing[Bing 搜索]
    Tools --> RAG[RAG 本地知识库]

    Orch --> LLM[🔀 多模型路由]
    LLM --> DS[DeepSeek]
    LLM --> GPT[GPT-4o]
    LLM --> QW[通义千问]
```

## 🧠 多智能体工作流

1. **Planner（规划者）**：把研究主题拆解为 3~5 个可并行研究的子问题
2. **Researcher（研究员）**：并行检索每个子问题（web 搜索 + 本地知识库），严格基于结果总结
3. **Writer（撰写者）**：汇总所有研究结果，生成含「研究结论 / 详细分析 / 信息缺口与局限」的报告

## 🔧 技术栈

| 分类 | 技术 |
|------|------|
| 语言 | TypeScript（Node ≥ 20） |
| 多智能体 | 自研轻量编排（规划-研究-撰写模式） |
| 协议 | MCP（Model Context Protocol，@modelcontextprotocol/sdk） |
| 检索 | Bing 搜索（可插拔）+ RAG（BM25） |
| 大模型 | OpenAI 兼容协议（DeepSeek / GPT-4o / 通义千问） |
| Web | Node http + 原生 HTML/CSS/JS（零框架） |

## 🚀 快速开始

```bash
# 1. 安装依赖（需 Node ≥ 20 + pnpm）
pnpm install

# 2. 配置模型（至少一个）
cp .env.example .env
# 编辑 .env，填入 DEEPSEEK_API_KEY 或 OPENAI_API_KEY

# 3. 运行
pnpm cli "2026 年大模型 Agent 技术趋势"     # CLI 研究
pnpm cli --mcp "什么是 RAG"                 # 通过 MCP 协议调用工具
pnpm web                                   # Web 界面 → http://127.0.0.1:3000
```

> 国内网络默认使用 Bing 搜索（无需额外 Key）；如需更强检索，可在 `src/tools.ts` 替换为 Tavily/Brave。

## 🧪 使用示例

**CLI：**
```bash
$ pnpm cli --mcp "什么是 MCP 协议"

使用模型：DeepSeek(deepseek-chat)
🔌 已通过 MCP 协议连接工具：web_search

🧭 规划者：拆解研究主题…
   拆解为 5 个子问题：…
🔍 研究员：并行检索各子问题…
   ✓ [1/5] …
✍️ 撰写者：汇总生成报告…
```

**Web：** 打开 `http://127.0.0.1:3000`，输入主题，实时查看研究报告。

## 🎬 演示

运行 `pnpm cli --mcp "什么是 MCP 协议，它为什么重要"` 的实际输出：

![运行演示](assets/demo.png)

## 📁 目录结构

```
deep-research-agent/
├── src/
│   ├── config.ts          # 配置（多模型、.env 加载）
│   ├── llm.ts             # 多模型客户端（路由 + 降级）
│   ├── agents.ts          # Planner / Researcher / Writer
│   ├── orchestrator.ts    # 编排器（并行研究）
│   ├── tools.ts           # 搜索工具（可插拔）
│   ├── rag.ts             # RAG（BM25 检索）
│   ├── mcp/
│   │   ├── server.ts      # 内置 MCP Server
│   │   └── client.ts      # MCP Client
│   ├── server.ts          # Web 服务
│   └── cli.ts             # 命令行
├── web/index.html         # Web 界面
├── data/knowledge.json    # 本地知识库（RAG）
└── docs/ARCHITECTURE.md   # 架构详解
```

## 📖 文档

- [架构详解](docs/ARCHITECTURE.md)

## 📄 License

[MIT](LICENSE)

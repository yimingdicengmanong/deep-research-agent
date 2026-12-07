# 架构详解

## 1. 设计目标

- **可演示**：CLI + Web 双入口，零前端构建工具链，一键跑通
- **可扩展**：多模型、搜索 provider、MCP 工具均可插拔
- **可信**：防幻觉设计（严格基于检索结果 + 信息缺口标注）

## 2. 核心抽象

### 多模型路由（`src/llm.ts`）

```ts
class LLMClient {
  complete(messages, opts): Promise<{ content; model }>
}
```

- 所有模型走 **OpenAI 兼容协议**（DeepSeek / GPT / 通义千问）
- `orderedModels()` 按「默认模型优先」排序，顺序尝试，失败自动降级
- 支持 `json` 模式（`response_format: json_object`）

### 多智能体（`src/agents.ts`）

三个角色化的智能体，本质是「系统提示词 + LLM 调用」：

| 智能体 | 输入 | 输出 |
|--------|------|------|
| Planner | 研究主题 | JSON 子问题列表 |
| Researcher | 子问题 + 检索结果 | Markdown 研究摘要 |
| Writer | 主题 + 各子问题摘要 | 完整研究报告 |

### 编排器（`src/orchestrator.ts`）

```
Planner → 并行 Researchers（Promise.all）→ Writer
```

- 研究员通过 `Promise.all` 并行执行，降低总延迟
- 支持进度回调，供 CLI / Web 实时展示

### 工具层（`src/tools.ts`）

- `SearchProvider` 接口：`(query, maxResults) => Promise<SearchResult[]>`
- 默认 `bingSearch`（国内可用，无需 Key）
- 可插拔：Tavily / Brave / Serper 等

### MCP 集成（`src/mcp/`）

```
Agent ──callTool──> MCP Client ──stdio──> MCP Server ──> web_search
```

- **Server**：内置 MCP Server，通过 stdio 暴露 `web_search` 工具
- **Client**：`MCPToolClient` 通过 `StdioClientTransport` 连接 Server
- **作用**：演示「Agent 通过标准 MCP 协议调用工具」，工具实现与 Agent 解耦

### RAG（`src/rag.ts`）

- `KeywordRetriever`：BM25 关键词检索（纯 TS 实现，零依赖）
- 本地知识库 `data/knowledge.json`
- 与 web 搜索互补：web 获取最新信息，RAG 在可控语料上精准检索

## 3. 数据流

```
用户主题
  → Planner（拆解子问题）
  → Researcher × N（web_search / RAG → 检索 → 总结）
  → Writer（汇总 → 研究报告）
  → 输出（CLI 打印 / Web 渲染）
```

## 4. 防幻觉设计

1. Researcher 系统提示词强制「只依据检索结果，不足则明确说明」
2. Writer 要求标注「信息缺口与局限」章节
3. 每个子问题都有引用来源（sources）

## 5. 扩展点

- **新模型**：`.env` 增加 `XXX_API_KEY / XXX_BASE_URL / XXX_MODEL` 即可
- **新搜索 provider**：实现 `SearchProvider` 接口，替换 `src/tools.ts` 默认导出
- **新 MCP 工具**：在 `src/mcp/server.ts` 的 `ListToolsRequestSchema` 与 `CallToolRequestSchema` 中注册
- **新知识库**：追加 `data/knowledge.json` 条目

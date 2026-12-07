/**
 * MCP Server（内置示例）：通过 stdio 对外暴露工具。
 * 演示 Model Context Protocol —— 让任意 MCP 客户端（Claude/Cursor/本项目的 Client）
 * 都能调用这里注册的「web_search」工具。
 *
 * 注意：stdio 模式下 stdout 是协议通道，禁止 console.log，调试请用 console.error。
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { bingSearch } from "../tools.js";

const server = new Server(
  { name: "deep-research-tools", version: "1.0.0" },
  { capabilities: { tools: {} } },
);

// 1. 声明可用工具列表
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "web_search",
      description: "搜索互联网，返回相关网页的标题、链接与摘要",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "搜索关键词" },
        },
        required: ["query"],
      },
    },
  ],
}));

// 2. 处理工具调用
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  if (name === "web_search") {
    const query = String((args as { query?: unknown } | undefined)?.query ?? "");
    if (!query) {
      return { content: [{ type: "text" as const, text: "缺少 query 参数" }], isError: true };
    }
    const results = await bingSearch(query);
    return {
      content: [{ type: "text" as const, text: JSON.stringify(results, null, 2) }],
    };
  }
  return { content: [{ type: "text" as const, text: `未知工具: ${name}` }], isError: true };
});

const transport = new StdioServerTransport();
await server.connect(transport);

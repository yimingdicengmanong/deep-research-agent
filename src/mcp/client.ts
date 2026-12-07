/**
 * MCP Client：通过 stdio 连接到内置 MCP Server，把 MCP 工具暴露给智能体。
 * 演示「Agent 通过 MCP 协议调用工具」的完整链路。
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import type { SearchProvider, SearchResult } from "../tools.js";

export class MCPToolClient {
  private client: Client;
  private transport: StdioClientTransport;

  constructor(serverEntry: string) {
    this.client = new Client({ name: "deep-research-agent", version: "1.0.0" });
    this.transport = new StdioClientTransport({
      command: process.execPath, // node
      args: ["--import", "tsx", serverEntry],
    });
  }

  async connect(): Promise<void> {
    await this.client.connect(this.transport);
  }

  async listTools(): Promise<string[]> {
    const { tools } = await this.client.listTools();
    return tools.map((t) => t.name);
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<string> {
    const result = await this.client.callTool({ name, arguments: args });
    const content = result.content as Array<{ type: string; text?: string }>;
    return content
      .map((c) => (c.type === "text" && c.text ? c.text : JSON.stringify(c)))
      .join("\n");
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}

/**
 * 返回一个由 MCP 支持的搜索函数（实现 SearchProvider 接口），
 * 从而让研究员智能体通过 MCP 调用 web_search 工具。
 */
export function mcpSearchFactory(client: MCPToolClient): SearchProvider {
  return async (query: string): Promise<SearchResult[]> => {
    const text = await client.callTool("web_search", { query });
    try {
      return JSON.parse(text) as SearchResult[];
    } catch {
      return [{ title: query, url: "", snippet: text }];
    }
  };
}

/** 默认 server 入口路径 */
export const MCP_SERVER_ENTRY = fileURLToPath(new URL("./server.ts", import.meta.url));

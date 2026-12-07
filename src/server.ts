/**
 * Web 服务：内置 HTTP 服务 + 静态页面，提供 /api/research 接口。
 * 用法：tsx src/server.ts [--mcp]
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./config.js";
import { LLMClient } from "./llm.js";
import { runResearch } from "./orchestrator.js";
import { webSearch, type SearchProvider } from "./tools.js";
import { MCPToolClient, mcpSearchFactory, MCP_SERVER_ENTRY } from "./mcp/client.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export async function startServer(port: number, useMcp = false): Promise<void> {
  const cfg = loadConfig();
  const llm = new LLMClient(cfg);

  let searchFn: SearchProvider = webSearch;
  let mcpClient: MCPToolClient | null = null;
  if (useMcp) {
    mcpClient = new MCPToolClient(MCP_SERVER_ENTRY);
    await mcpClient.connect();
    searchFn = mcpSearchFactory(mcpClient);
    console.log("🔌 已通过 MCP 协议连接工具");
  }

  const webDir = join(__dirname, "..", "web");
  const json = (res: ServerResponse, code: number, obj: unknown) => {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(obj));
  };

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    try {
      if (req.url === "/" || req.url === "/index.html") {
        const html = await readFile(join(webDir, "index.html"), "utf-8");
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      if (req.url === "/api/research" && req.method === "POST") {
        let body = "";
        for await (const chunk of req) body += chunk;
        const { question } = JSON.parse(body || "{}") as { question?: string };
        if (!question) return json(res, 400, { error: "缺少 question" });
        const result = await runResearch(llm, question, undefined, { search: searchFn });
        return json(res, 200, result);
      }

      res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Not Found" }));
    } catch (e) {
      json(res, 500, { error: e instanceof Error ? e.message : String(e) });
    }
  });

  server.listen(port, () => {
    console.log(`🌐 Deep Research Agent 已启动: http://127.0.0.1:${port}`);
  });
}

const args = process.argv.slice(2);
const useMcp = args.includes("--mcp");
const port = Number(process.env.PORT || 3000);
startServer(port, useMcp);

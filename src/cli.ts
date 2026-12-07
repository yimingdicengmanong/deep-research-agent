/**
 * 命令行入口。
 * 用法：
 *   tsx src/cli.ts "研究主题"          # 直接调用 web_search
 *   tsx src/cli.ts --mcp "研究主题"    # 通过 MCP 协议调用工具
 */
import { loadConfig } from "./config.js";
import { LLMClient } from "./llm.js";
import { runResearch } from "./orchestrator.js";
import { webSearch, type SearchProvider } from "./tools.js";
import { MCPToolClient, mcpSearchFactory, MCP_SERVER_ENTRY } from "./mcp/client.js";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const useMcp = args.includes("--mcp");
  const question = args.filter((a) => a !== "--mcp").join(" ").trim();

  if (!question) {
    console.error('用法: tsx src/cli.ts [--mcp] "研究主题"');
    process.exit(1);
  }

  const cfg = loadConfig();
  if (cfg.models.length === 0) {
    console.error("未配置任何模型。请复制 .env.example 为 .env 并填入 API Key。");
    process.exit(1);
  }

  const llm = new LLMClient(cfg);
  console.log(`使用模型：${cfg.models.map((m) => `${m.label}(${m.model})`).join("、")}`);

  // 工具后端：默认直接调用；--mcp 时通过 MCP 协议
  let searchFn: SearchProvider = webSearch;
  let mcpClient: MCPToolClient | null = null;
  if (useMcp) {
    mcpClient = new MCPToolClient(MCP_SERVER_ENTRY);
    await mcpClient.connect();
    const tools = await mcpClient.listTools();
    console.log(`🔌 已通过 MCP 协议连接工具：${tools.join("、")}`);
    searchFn = mcpSearchFactory(mcpClient);
  }
  console.log("");

  try {
    const result = await runResearch(llm, question, (msg) => console.log(msg), { search: searchFn });
    console.log("\n\n" + "=".repeat(60));
    console.log(result.report);
  } catch (e) {
    console.error("\n❌ 研究失败:", e instanceof Error ? e.message : e);
    process.exit(1);
  } finally {
    if (mcpClient) await mcpClient.close();
  }
}

main();

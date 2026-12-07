/**
 * 生成演示截图素材：运行真实 CLI（--mcp），把输出渲染成终端风格 HTML。
 * 用法：node scripts/make-demo.mjs "研究主题"
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const topic = process.argv[2] || "什么是 MCP 协议，它为什么重要";

function runCli() {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["--import", "tsx", "src/cli.ts", "--mcp", topic],
      { cwd: root, env: process.env },
    );
    let out = "";
    child.stdout.on("data", (d) => (out += d.toString()));
    child.stderr.on("data", () => {});
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve(out) : reject(new Error("CLI 退出码 " + code)),
    );
  });
}

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const output = await runCli();
// 截取前 46 行，保证截图高度合适
const lines = output.split("\n");
const shown = lines.slice(0, 46).join("\n") + (lines.length > 46 ? "\n…（完整报告见运行输出）" : "");

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#11111b;color:#cdd6f4;font-family:"Cascadia Code","Consolas","Courier New",monospace;font-size:13px;line-height:1.55;padding:0;width:900px}
.bar{display:flex;align-items:center;gap:8px;background:#181825;padding:10px 14px;border-bottom:1px solid #313244}
.dot{width:12px;height:12px;border-radius:50%}
.title{margin-left:10px;color:#6c7086;font-size:12px}
.term{padding:16px 18px}
.cmd-line{margin-bottom:12px}
.prompt{color:#a6e3a1;font-weight:700}
.cmd{color:#f9e2af}
pre{white-space:pre-wrap;word-break:break-word;font-family:inherit;font-size:inherit}
.emoji{color:#f9e2af}
</style>
</head>
<body>
<div class="bar">
  <span class="dot" style="background:#f38ba8"></span>
  <span class="dot" style="background:#fab387"></span>
  <span class="dot" style="background:#a6e3a1"></span>
  <span class="title">Deep Research Agent · 多智能体 + MCP + RAG</span>
</div>
<div class="term">
  <div class="cmd-line"><span class="prompt">$</span> <span class="cmd">pnpm cli --mcp "${esc(topic)}"</span></div>
  <pre>${esc(shown)}</pre>
</div>
</body>
</html>`;

mkdirSync(join(root, "assets"), { recursive: true });
writeFileSync(join(root, "assets", "demo.html"), html, "utf-8");
console.log("已生成 assets/demo.html");

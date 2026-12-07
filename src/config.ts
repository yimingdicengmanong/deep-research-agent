/**
 * 配置加载：读取环境变量（含 .env 文件）与模型定义。
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface ModelConfig {
  /** 逻辑名：deepseek / openai */
  name: string;
  label: string;
  model: string;
  baseURL: string;
  apiKey: string;
}

export interface Config {
  models: ModelConfig[];
  /** 默认优先使用的模型名 */
  defaultModel: string;
  port: number;
  /** 每个子问题最多检索条数 */
  maxResults: number;
}

/** 极简 .env 加载（不依赖 dotenv） */
function loadEnvFile(): void {
  const path = join(process.cwd(), ".env");
  if (!existsSync(path)) return;
  const content = readFileSync(path, "utf-8");
  for (const line of content.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    let value = t.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

export function loadConfig(): Config {
  loadEnvFile();
  const models: ModelConfig[] = [];

  const dsKey = process.env.DEEPSEEK_API_KEY;
  if (dsKey) {
    models.push({
      name: "deepseek",
      label: "DeepSeek",
      model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
      baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
      apiKey: dsKey,
    });
  }

  const oaKey = process.env.OPENAI_API_KEY;
  if (oaKey) {
    models.push({
      name: "openai",
      label: "OpenAI",
      model: process.env.OPENAI_MODEL || "gpt-4o",
      baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      apiKey: oaKey,
    });
  }

  return {
    models,
    defaultModel: process.env.DEFAULT_MODEL || "deepseek",
    port: Number(process.env.PORT || 3000),
    maxResults: 6,
  };
}

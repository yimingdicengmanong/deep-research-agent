/**
 * 多模型 LLM 客户端：OpenAI 兼容协议，支持多模型路由与故障降级。
 * 可对接 DeepSeek / OpenAI / 通义千问等任意 OpenAI 兼容端点。
 */
import OpenAI from "openai";
import type { Config, ModelConfig } from "./config.js";

export interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionResult {
  content: string;
  model: string;
}

export class LLMClient {
  private clients = new Map<string, OpenAI>();

  constructor(private cfg: Config) {
    for (const m of cfg.models) {
      this.clients.set(m.name, new OpenAI({ apiKey: m.apiKey, baseURL: m.baseURL }));
    }
  }

  get available(): boolean {
    return this.cfg.models.length > 0;
  }

  /** 按「默认模型优先」排序的模型池 */
  private orderedModels(): ModelConfig[] {
    const def = this.cfg.models.find((m) => m.name === this.cfg.defaultModel);
    const rest = this.cfg.models.filter((m) => m.name !== this.cfg.defaultModel);
    return [...(def ? [def] : []), ...rest];
  }

  /**
   * 顺序尝试各模型，失败自动降级到下一个。
   * @param json 要求模型返回 JSON（使用 json_object 模式）
   */
  async complete(
    messages: Message[],
    opts: { temperature?: number; json?: boolean } = {},
  ): Promise<CompletionResult> {
    const errors: string[] = [];
    for (const m of this.orderedModels()) {
      const client = this.clients.get(m.name)!;
      try {
        const resp = await client.chat.completions.create({
          model: m.model,
          messages,
          temperature: opts.temperature ?? 0.3,
          ...(opts.json ? { response_format: { type: "json_object" as const } } : {}),
        });
        const content = resp.choices[0]?.message?.content ?? "";
        if (!content) throw new Error("空响应");
        return { content, model: m.name };
      } catch (e) {
        errors.push(`${m.label}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    throw new Error("所有模型调用失败 | " + errors.join(" | "));
  }
}

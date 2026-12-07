/**
 * 多智能体：规划者(Planner) / 研究员(Researcher) / 撰写者(Writer)。
 * 每个智能体 = 角色化的系统提示词 + LLM 调用。
 */
import type { LLMClient } from "./llm.js";
import { webSearch, type SearchProvider } from "./tools.js";

/** 从模型输出中稳健地提取 JSON 对象 */
export function parseJson<T>(content: string): T {
  let text = content.trim();
  // 去掉 ```json ... ``` 代码围栏
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1) text = text.slice(start, end + 1);
  return JSON.parse(text) as T;
}

// ---------------------------------------------------------------
// Planner：把研究主题拆解成若干子问题
// ---------------------------------------------------------------
export interface Plan {
  subQuestions: string[];
}

export async function plan(llm: LLMClient, question: string): Promise<Plan> {
  const system = `你是一个研究规划专家。把用户的研究主题拆解成 3~5 个相互独立、可并行研究的子问题。
要求：覆盖主题的关键维度，子问题表述清晰、适合搜索引擎检索。
只输出 JSON，格式：{"subQuestions": ["子问题1", "子问题2", ...]}`;

  const { content } = await llm.complete(
    [
      { role: "system", content: system },
      { role: "user", content: `研究主题：${question}` },
    ],
    { json: true },
  );
  return parseJson<Plan>(content);
}

// ---------------------------------------------------------------
// Researcher：针对单个子问题检索并总结
// ---------------------------------------------------------------
export async function research(
  llm: LLMClient,
  subQuestion: string,
  searchFn: SearchProvider = webSearch,
  maxResults = 6,
): Promise<{ subQuestion: string; findings: string; sources: string[] }> {
  const results = await searchFn(subQuestion, maxResults);
  const snippets = results
    .map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet}\n来源: ${r.url}`)
    .join("\n\n") || "（无检索结果）";

  const system = `你是一个严谨的研究员。基于提供的检索结果回答问题，只依据给定内容，不要编造。
如果信息不足，明确说明"检索结果不足"。
输出 Markdown 格式的研究摘要（200~400 字），包含关键事实与结论。`;

  const { content } = await llm.complete([
    { role: "system", content: system },
    { role: "user", content: `子问题：${subQuestion}\n\n检索结果：\n${snippets}` },
  ]);

  return {
    subQuestion,
    findings: content,
    sources: results.map((r) => r.url).filter(Boolean),
  };
}

// ---------------------------------------------------------------
// Writer：汇总所有研究结果，撰写最终报告
// ---------------------------------------------------------------
export async function writeReport(
  llm: LLMClient,
  question: string,
  findings: { subQuestion: string; findings: string }[],
): Promise<string> {
  const sections = findings
    .map((f, i) => `### ${i + 1}. ${f.subQuestion}\n${f.findings}`)
    .join("\n\n");

  const system = `你是一个专业的研究报告撰写者。基于提供的各子问题研究结果，撰写一篇结构清晰、客观准确的深度研究报告。
要求：
- 使用 Markdown 格式，包含「研究结论」「详细分析」「信息缺口与局限」等小节
- 严格基于给定内容，不编造、不夸大
- 语言专业、客观，中文输出`;

  const { content } = await llm.complete(
    [
      { role: "system", content: system },
      { role: "user", content: `研究主题：${question}\n\n各子问题研究结果：\n${sections}` },
    ],
    { temperature: 0.4 },
  );
  return content;
}

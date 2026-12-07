/**
 * 编排器：Planner → 并行 Researchers → Writer。
 * 支持进度回调，用于 CLI / Web 的流式展示。
 */
import type { LLMClient } from "./llm.js";
import { plan, research, writeReport } from "./agents.js";
import { webSearch, type SearchProvider } from "./tools.js";

export interface Report {
  question: string;
  plan: string[];
  findings: { subQuestion: string; findings: string; sources: string[] }[];
  report: string;
  models: string[];
}

export async function runResearch(
  llm: LLMClient,
  question: string,
  onProgress?: (msg: string) => void,
  opts: { search?: SearchProvider } = {},
): Promise<Report> {
  const searchFn = opts.search ?? webSearch;
  const models = new Set<string>();
  const emit = (msg: string) => onProgress?.(msg);

  // 1. 规划
  emit("🧭 规划者：拆解研究主题…");
  const { subQuestions } = await plan(llm, question);
  emit(`   拆解为 ${subQuestions.length} 个子问题：` + subQuestions.map((q) => `\n   · ${q}`).join(""));

  // 2. 并行研究
  emit("\n🔍 研究员：并行检索各子问题…");
  const results = await Promise.all(
    subQuestions.map(async (q, i) => {
      const r = await research(llm, q, searchFn);
      emit(`   ✓ [${i + 1}/${subQuestions.length}] ${q}`);
      return r;
    }),
  );

  // 3. 撰写
  emit("\n✍️ 撰写者：汇总生成报告…");
  const report = await writeReport(
    llm,
    question,
    results.map((r) => ({ subQuestion: r.subQuestion, findings: r.findings })),
  );

  return {
    question,
    plan: subQuestions,
    findings: results,
    report,
    models: Array.from(models),
  };
}

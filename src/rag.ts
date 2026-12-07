/**
 * RAG 模块：轻量级关键词检索（BM25），零依赖。
 * 用于在本地知识库上做检索增强生成（RAG），与 web 搜索互补：
 * - web_search：获取互联网最新信息
 * - 本地 RAG：在自有知识库上精准检索，结果可控、可溯源
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface RagDoc {
  id: string;
  title: string;
  content: string;
}

const STOP = new Set([
  "的", "了", "是", "在", "和", "与", "或", "及", "有", "我", "你", "他", "她", "它",
  "这", "那", "个", "吗", "呢", "吧", "怎么", "什么", "为什么",
]);

function tokenize(text: string): string[] {
  const t = (text || "").toLowerCase().replace(/[，。、；：？！,.;:!?\s()（）"']/g, " ");
  const tokens: string[] = [];
  for (const part of t.split(" ")) {
    const p = part.trim();
    if (!p) continue;
    if (p.length <= 2) tokens.push(p);
    else for (let i = 0; i < p.length - 1; i++) tokens.push(p.slice(i, i + 2));
  }
  return tokens.filter((x) => x && !STOP.has(x));
}

/** BM25 关键词检索器 */
export class KeywordRetriever {
  private docTokens: string[][];
  private df = new Map<string, number>();
  private avgdl: number;

  constructor(private docs: RagDoc[]) {
    this.docTokens = docs.map((d) => tokenize(d.content + d.title));
    this.avgdl = this.docTokens.reduce((s, t) => s + t.length, 0) / Math.max(1, docs.length);
    for (const toks of this.docTokens) {
      for (const t of new Set(toks)) this.df.set(t, (this.df.get(t) ?? 0) + 1);
    }
  }

  search(query: string, topK = 3): RagDoc[] {
    const q = tokenize(query);
    if (!q.length || !this.docTokens.length) return [];
    const n = this.docTokens.length;
    const k1 = 1.5;
    const b = 0.75;
    const scored = this.docTokens.map((toks, i) => {
      const tf = new Map<string, number>();
      for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
      let s = 0;
      for (const t of q) {
        const f = tf.get(t);
        if (!f) continue;
        const idf = Math.log(1 + (n - (this.df.get(t) ?? 0) + 0.5) / ((this.df.get(t) ?? 0) + 0.5));
        s += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * toks.length) / this.avgdl));
      }
      return { doc: this.docs[i], s };
    });
    return scored
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, topK)
      .map((x) => x.doc);
  }
}

/** 从 JSON 文件加载知识库 */
export function loadKnowledgeBase(path?: string): RagDoc[] {
  const p = path ?? join(process.cwd(), "data", "knowledge.json");
  if (!existsSync(p)) return [];
  const data = JSON.parse(readFileSync(p, "utf-8")) as RagDoc[] | { items: RagDoc[] };
  return Array.isArray(data) ? data : data.items;
}

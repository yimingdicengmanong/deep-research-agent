/**
 * 工具层：web_search，多 provider 可插拔。
 * 默认使用 Bing（国内网络可用，无需 API Key）；
 * 可扩展 Tavily / Brave / Serper 等更强检索（见 README）。
 */

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export type SearchProvider = (query: string, maxResults: number) => Promise<SearchResult[]>;

/** 去除 HTML 标签与实体 */
function stripHtml(s: string): string {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Bing 搜索结果抓取（无需 API Key） */
export async function bingSearch(query: string, maxResults = 6): Promise<SearchResult[]> {
  const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=zh-hans`;
  const resp = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
    },
  });
  if (!resp.ok) throw new Error(`Bing 搜索失败: HTTP ${resp.status}`);
  const html = await resp.text();

  const results: SearchResult[] = [];
  const blocks = html.split('<li class="b_algo"').slice(1);
  for (const block of blocks) {
    const end = block.indexOf("</li>");
    const li = end === -1 ? block : block.slice(0, end);
    const a = li.match(/<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!a) continue;
    const title = stripHtml(a[2]);
    if (!title) continue;
    const p = li.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const snippet = p ? stripHtml(p[1]) : "";
    results.push({ title, url: a[1], snippet });
    if (results.length >= maxResults) break;
  }
  return results;
}

/** 默认搜索 provider（可在此替换） */
export const webSearch: SearchProvider = bingSearch;

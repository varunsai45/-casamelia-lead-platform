import { NextRequest, NextResponse } from "next/server";
import { storePageContent } from "@/lib/knowledge";

interface ScrapeResult {
  url: string;
  title: string;
  success: boolean;
  error?: string;
}

function extractTitle(html: string, url: string): string {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  if (match) return match[1].trim();
  const ogMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i);
  if (ogMatch) return ogMatch[1].trim();
  return url.split("/").filter(Boolean).pop() || url;
}

function extractText(html: string): string {
  let text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "")
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[^;]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const lines = text.split(/(?<=[.!?])\s+/);
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const line of lines) {
    const normalized = line.toLowerCase().trim();
    if (normalized.length > 15 && !seen.has(normalized)) {
      seen.add(normalized);
      unique.push(line.trim());
    }
  }

  return unique.join("\n");
}

export async function POST(request: NextRequest) {
  try {
    const { urls } = await request.json();

    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return NextResponse.json({ error: "URLs array is required" }, { status: 400 });
    }

    const results: ScrapeResult[] = [];

    for (const url of urls) {
      try {
        const response = await fetch(url, {
          headers: { "User-Agent": "Casamelia-Knowledge-Bot/1.0" },
          signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
          results.push({ url, title: url, success: false, error: `HTTP ${response.status}` });
          continue;
        }

        const html = await response.text();
        const title = extractTitle(html, url);
        const text = extractText(html);

        if (text.length < 50) {
          results.push({ url, title, success: false, error: "Insufficient content extracted" });
          continue;
        }

        const { error } = await storePageContent(url, title, text);

        results.push({
          url,
          title,
          success: !error,
          error: error || undefined,
        });
      } catch (err) {
        results.push({
          url,
          title: url,
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Knowledge scrape error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

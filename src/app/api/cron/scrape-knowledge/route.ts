import { NextResponse } from "next/server";
import { storePageContent } from "@/lib/knowledge";

const CASAMELIA_URLS = [
  "https://www.casameliainternational.com/",
  "https://www.casameliainternational.com/about",
  "https://www.casameliainternational.com/services",
  "https://www.casameliainternational.com/gallery",
  "https://www.casameliainternational.com/contact",
];

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  if (match) return match[1].trim();
  const ogMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i);
  if (ogMatch) return ogMatch[1].trim();
  return "Untitled";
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

export async function GET() {

  const results: { url: string; success: boolean; error?: string }[] = [];

  for (const url of CASAMELIA_URLS) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "Casamelia-Knowledge-Bot/1.0" },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        results.push({ url, success: false, error: `HTTP ${response.status}` });
        continue;
      }

      const html = await response.text();
      const title = extractTitle(html);
      const text = extractText(html);

      if (text.length < 50) {
        results.push({ url, success: false, error: "Insufficient content" });
        continue;
      }

      const { error } = await storePageContent(url, title, text, undefined, "website");
      results.push({ url, success: !error, error: error || undefined });
    } catch (err) {
      results.push({
        url,
        success: false,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return NextResponse.json({
    scraped: new Date().toISOString(),
    results,
    successCount: results.filter((r) => r.success).length,
    failCount: results.filter((r) => !r.success).length,
  });
}

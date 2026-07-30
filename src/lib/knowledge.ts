import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export interface KnowledgeChunk {
  id: string;
  page_id: string;
  heading: string | null;
  content: string;
  chunk_order: number;
  created_at: string;
}

export interface KnowledgePage {
  id: string;
  url: string;
  title: string;
  content: string;
  summary: string | null;
  category: string;
  last_scraped_at: string;
  created_at: string;
  updated_at: string;
}

export async function searchKnowledge(
  query: string,
  limit = 5
): Promise<{ chunks: KnowledgeChunk[]; pages: KnowledgePage[] }> {
  const { data: chunks } = await supabase.rpc("search_knowledge", {
    query_text: query,
    result_limit: limit,
  });

  const pageIds = [...new Set((chunks || []).map((c: KnowledgeChunk) => c.page_id))];

  const { data: pages } = pageIds.length
    ? await supabase.from("knowledge_pages").select("*").in("id", pageIds)
    : { data: [] };

  return {
    chunks: (chunks || []) as KnowledgeChunk[],
    pages: (pages || []) as KnowledgePage[],
  };
}

export async function storePageContent(
  url: string,
  title: string,
  content: string,
  summary?: string,
  category?: string
): Promise<{ page: KnowledgePage | null; error: string | null }> {
  const { data: existing } = await supabase
    .from("knowledge_pages")
    .select("id")
    .eq("url", url)
    .single();

  let pageId: string;

  if (existing) {
    await supabase
      .from("knowledge_pages")
      .update({
        title,
        content,
        summary: summary || null,
        category: category || "general",
        last_scraped_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);

    await supabase.from("knowledge_chunks").delete().eq("page_id", existing.id);
    pageId = existing.id;
  } else {
    const { data: newPage } = await supabase
      .from("knowledge_pages")
      .insert({
        url,
        title,
        content,
        summary: summary || null,
        category: category || "general",
        last_scraped_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (!newPage) return { page: null, error: "Failed to create page" };
    pageId = newPage.id;
  }

  const chunks = splitContentIntoChunks(content, url);

  if (chunks.length > 0) {
    const { error } = await supabase.from("knowledge_chunks").insert(
      chunks.map((chunk, i) => ({
        page_id: pageId,
        heading: chunk.heading,
        content: chunk.content,
        chunk_order: i,
      }))
    );
    if (error) return { page: null, error: error.message };
  }

  const { data: page } = await supabase
    .from("knowledge_pages")
    .select("*")
    .eq("id", pageId)
    .single();

  return { page: page as KnowledgePage | null, error: null };
}

function splitContentIntoChunks(
  content: string,
  _url: string
): { heading: string | null; content: string }[] {
  const maxChunkSize = 1000;
  const lines = content.split("\n").filter((l) => l.trim());
  const chunks: { heading: string | null; content: string }[] = [];
  let currentHeading: string | null = null;
  let currentChunk = "";

  for (const line of lines) {
    const trimmed = line.trim();

    if (
      trimmed.length < 100 &&
      !trimmed.endsWith(".") &&
      !trimmed.endsWith(":") &&
      trimmed === trimmed.toUpperCase()
    ) {
      if (currentChunk) {
        chunks.push({
          heading: currentHeading,
          content: currentChunk.trim(),
        });
      }
      currentHeading = trimmed;
      currentChunk = "";
      continue;
    }

    if (currentChunk.length + trimmed.length > maxChunkSize && currentChunk) {
      chunks.push({
        heading: currentHeading,
        content: currentChunk.trim(),
      });
      currentChunk = trimmed;
    } else {
      currentChunk += (currentChunk ? "\n" : "") + trimmed;
    }
  }

  if (currentChunk) {
    chunks.push({
      heading: currentHeading,
      content: currentChunk.trim(),
    });
  }

  return chunks;
}

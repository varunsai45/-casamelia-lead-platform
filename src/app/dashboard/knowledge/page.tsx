"use client";

import { useEffect, useState, useCallback } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { BookOpen, RefreshCw, Search, Globe, Trash2, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface KnowledgePage {
  id: string;
  url: string;
  title: string;
  summary: string | null;
  category: string;
  last_scraped_at: string;
  created_at: string;
  updated_at: string;
}

export default function KnowledgePage() {
  const [pages, setPages] = useState<KnowledgePage[]>([]);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ heading: string | null; content: string; rank: number }[]>([]);
  const [searching, setSearching] = useState(false);
  const supabase = createSupabaseClient();

  const fetchPages = useCallback(async () => {
    const { data } = await supabase
      .from("knowledge_pages")
      .select("id, url, title, summary, category, last_scraped_at, created_at, updated_at")
      .order("updated_at", { ascending: false });

    setPages(data || []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchPages();
  }, [fetchPages]);

  const handleScrape = async () => {
    setScraping(true);
    try {
      const res = await fetch("/api/knowledge/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          urls: [
            "https://www.casameliainternational.com/",
            "https://www.casameliainternational.com/about",
            "https://www.casameliainternational.com/services",
          ],
        }),
      });
      const data = await res.json();
      const successCount = data.results?.filter((r: { success: boolean }) => r.success).length || 0;
      toast.success(`Scraped ${successCount} pages`);
      fetchPages();
    } catch {
      toast.error("Scrape failed");
    }
    setScraping(false);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch("/api/knowledge/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery, limit: 10 }),
      });
      const data = await res.json();
      setSearchResults((data.chunks || []).map((c: { heading: string | null; content: string; rank: number }) => ({
        heading: c.heading,
        content: c.content,
        rank: c.rank,
      })));
    } catch {
      toast.error("Search failed");
    }
    setSearching(false);
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch("/api/knowledge/list", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        toast.success("Deleted");
        fetchPages();
      }
    } catch {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Knowledge Base</h1>
          <p className="text-muted-foreground mt-1">
            Scraped website content used by AI for lead qualification
          </p>
        </div>
        <Button
          onClick={handleScrape}
          disabled={scraping}
          className="bg-[#C5A572] hover:bg-[#A88B5A] text-white"
        >
          {scraping ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          {scraping ? "Scraping..." : "Scrape Website"}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="h-4 w-4 text-[#C5A572]" />
              Stored Pages
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
                Loading...
              </div>
            ) : pages.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No pages scraped yet</p>
                <p className="text-sm mt-1">Click "Scrape Website" to start</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {pages.map((page) => (
                  <div
                    key={page.id}
                    className="flex items-start justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{page.title}</p>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {page.url}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Updated: {new Date(page.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 ml-2">
                      <Badge variant="secondary" className="text-[10px]">
                        {page.category}
                      </Badge>
                      <button
                        onClick={() => handleDelete(page.id)}
                        className="text-muted-foreground hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Search className="h-4 w-4 text-[#C5A572]" />
              Test Search
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2 mb-4">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search knowledge base..."
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              />
              <Button
                onClick={handleSearch}
                disabled={searching || !searchQuery.trim()}
                variant="outline"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            </div>

            {searchResults.length > 0 ? (
              <div className="space-y-3 max-h-[350px] overflow-y-auto">
                {searchResults.map((result, i) => (
                  <div key={i} className="p-3 rounded-lg bg-muted/50">
                    {result.heading && (
                      <p className="text-xs font-semibold text-[#C5A572] mb-1">
                        {result.heading}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground line-clamp-3">
                      {result.content}
                    </p>
                    <p className="text-[10px] text-muted-foreground/60 mt-1">
                      Relevance: {Math.round(result.rank * 100) / 100}
                    </p>
                  </div>
                ))}
              </div>
            ) : searchQuery && !searching ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No results found
              </p>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                Search the knowledge base to test retrieval
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState, useRef } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { FileText, Upload, Trash2, Image, Link, Loader2, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Brochure {
  id: string;
  title: string;
  description: string;
  file_url: string;
  file_type: string;
  file_size: number;
  category: string;
  is_active: boolean;
  project_name: string | null;
  created_at: string;
}

export default function BrochuresPage() {
  const [brochures, setBrochures] = useState<Brochure[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("general");
  const [projectName, setProjectName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const supabase = createSupabaseClient();

  const fetchBrochures = async () => {
    const res = await fetch("/api/brochures");
    const data = await res.json();
    setBrochures(data.brochures || []);
    setLoading(false);
  };

  useEffect(() => { fetchBrochures(); }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) { toast.error("Title is required"); return; }
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("category", category);
      formData.append("project_name", projectName);
      if (file) formData.append("file", file);

      const res = await fetch("/api/brochures", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        toast.success("Brochure uploaded");
        setTitle(""); setDescription(""); setProjectName(""); setFile(null);
        if (fileRef.current) fileRef.current.value = "";
        fetchBrochures();
      } else {
        const err = await res.json();
        toast.error(err.error || "Upload failed");
      }
    } catch { toast.error("Upload failed"); }
    setUploading(false);
  };

  const handleDelete = async (id: string) => {
    const res = await fetch("/api/brochures", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) { toast.success("Deleted"); fetchBrochures(); }
    else toast.error("Delete failed");
  };

  const formatSize = (bytes: number) => {
    if (!bytes) return "";
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Brochures & Projects</h1>
        <p className="text-muted-foreground mt-1">
          Upload brochures, portfolios, price lists — AI will auto-send them via WhatsApp when leads ask
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle className="text-base">Upload Brochure</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="space-y-4">
              <div>
                <label className="text-sm font-medium">Title *</label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Villa Portfolio 2026" />
              </div>
              <div>
                <label className="text-sm font-medium">Description</label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief description" />
              </div>
              <div>
                <label className="text-sm font-medium">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm">
                  <option value="general">General</option>
                  <option value="villa">Villa</option>
                  <option value="apartment">Apartment</option>
                  <option value="commercial">Commercial</option>
                  <option value="kitchen">Kitchen</option>
                  <option value="portfolio">Portfolio</option>
                  <option value="price_list">Price List</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Project Name (optional)</label>
                <Input value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="e.g. Prestige Lakeside" />
              </div>
              <div>
                <label className="text-sm font-medium">File (PDF, image, or video)</label>
                <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.mp4" onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="w-full text-sm file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-muted file:text-sm file:font-medium" />
              </div>
              <Button type="submit" disabled={uploading || !title} className="w-full bg-[#C5A572] hover:bg-[#A88B5A] text-white">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
                {uploading ? "Uploading..." : "Upload"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : brochures.length === 0 ? (
            <Card><CardContent className="text-center py-12 text-muted-foreground">
              <FileText className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p>No brochures uploaded yet</p>
              <p className="text-sm mt-1">Upload your first brochure to get started</p>
            </CardContent></Card>
          ) : brochures.map((b) => (
            <Card key={b.id}>
              <CardContent className="flex items-center gap-4 p-4">
                <div className="p-3 rounded-lg bg-[#C5A572]/10">
                  {b.file_type === "image" ? <Image className="h-5 w-5 text-[#C5A572]" /> :
                   <FileText className="h-5 w-5 text-[#C5A572]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{b.title}</p>
                    <Badge variant="secondary" className="text-[10px]">{b.category}</Badge>
                  </div>
                  {b.description && <p className="text-xs text-muted-foreground truncate">{b.description}</p>}
                  <p className="text-[10px] text-muted-foreground">
                    {b.project_name && `${b.project_name} · `}{formatSize(b.file_size)}{b.file_size ? " · " : ""}{new Date(b.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {b.file_url && (
                    <a href={b.file_url} target="_blank" rel="noopener noreferrer"
                      className="p-2 text-muted-foreground hover:text-foreground transition-colors">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <button onClick={() => handleDelete(b.id)} className="p-2 text-muted-foreground hover:text-red-500 transition-colors">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

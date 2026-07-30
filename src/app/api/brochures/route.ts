import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");

  let query = supabase.from("brochures").select("*");
  if (category) query = query.eq("category", category);
  query = query.order("created_at", { ascending: false });

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ brochures: data || [] });
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const title = formData.get("title") as string;
    const description = formData.get("description") as string;
    const category = formData.get("category") as string || "general";
    const projectName = formData.get("project_name") as string;
    const file = formData.get("file") as File | null;

    if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });

    let fileUrl = "";
    let fileType = "link";
    let fileSize = 0;

    if (file) {
      fileType = file.type.startsWith("image") ? "image" :
                 file.type.startsWith("video") ? "video" : "pdf";
      fileSize = file.size;

      const ext = file.name.split(".").pop();
      const fileName = `brochures/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

      const { data: upload, error: uploadError } = await supabase.storage
        .from("brochures")
        .upload(fileName, file, { upsert: false });

      if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 });

      const { data: { publicUrl } } = supabase.storage.from("brochures").getPublicUrl(fileName);
      fileUrl = publicUrl;
    }

    const { data: brochure, error } = await supabase
      .from("brochures")
      .insert({
        title,
        description: description || "",
        file_url: fileUrl,
        file_type: fileType,
        file_size: fileSize,
        category,
        project_name: projectName || null,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ brochure });
  } catch (err) {
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const { id } = await request.json();
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const { data: brochure } = await supabase.from("brochures").select("file_url").eq("id", id).single();
  if (brochure?.file_url) {
    const path = brochure.file_url.split("/").pop();
    if (path) await supabase.storage.from("brochures").remove([`brochures/${path}`]);
  }

  const { error } = await supabase.from("brochures").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

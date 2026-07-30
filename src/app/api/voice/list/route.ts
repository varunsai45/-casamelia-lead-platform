import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = (page - 1) * limit;

    let query = supabase
      .from("voice_calls")
      .select("*, leads!left(name, city)", { count: "exact" });

    if (status) {
      query = query.eq("status", status);
    }

    const { data: calls, count, error } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    return NextResponse.json({
      calls: (calls || []).map((c: Record<string, unknown>) => ({
        ...c,
        lead_name: (c.leads as Record<string, unknown>)?.name || null,
        lead_city: (c.leads as Record<string, unknown>)?.city || null,
      })),
      total: count || 0,
      page,
      limit,
    });
  } catch (error) {
    console.error("Voice list error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { searchKnowledge } from "@/lib/knowledge";

export async function POST(request: NextRequest) {
  try {
    const { query, limit } = await request.json();

    if (!query || typeof query !== "string") {
      return NextResponse.json({ error: "Query is required" }, { status: 400 });
    }

    const results = await searchKnowledge(query, limit || 5);
    return NextResponse.json(results);
  } catch (error) {
    console.error("Knowledge search error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

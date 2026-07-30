import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OPENCODE_API_URL = process.env.OPENCODE_API_URL || "https://openrouter.ai/api/v1";
const OPENCODE_API_KEY = process.env.OPENCODE_API_KEY!;

export async function POST(request: NextRequest) {
  try {
    const { leadId } = await request.json();

    // Fetch all lead data
    const { data: lead } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .single();

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const { data: project } = await supabase
      .from("lead_projects")
      .select("*")
      .eq("lead_id", leadId)
      .single();

    // Fetch conversation messages
    const { data: conversations } = await supabase
      .from("conversations")
      .select("id")
      .eq("lead_id", leadId);

    let allMessages: { sender: string; content: string }[] = [];
    if (conversations) {
      for (const conv of conversations) {
        const { data: msgs } = await supabase
          .from("conversation_messages")
          .select("sender, content")
          .eq("conversation_id", conv.id)
          .order("created_at", { ascending: true });
        if (msgs) allMessages = [...allMessages, ...msgs];
      }
    }

    const prompt = `Generate a professional AI summary for this interior design lead.

LEAD INFORMATION:
- Name: ${lead.name}
- Phone: ${lead.phone}
- Email: ${lead.email || "Not provided"}
- City: ${lead.city || "Not provided"}
- Source: ${lead.source}
- Status: ${lead.status}
- Score: ${lead.score}/100

PROJECT INFORMATION:
- Property Type: ${project?.property_type || "Not specified"}
- Builder: ${project?.builder || "Not specified"}
- Project Name: ${project?.project_name || "Not specified"}
- Location: ${project?.location || "Not specified"}
- Budget: ${project?.budget || "Not specified"}
- Style Preference: ${project?.style_preference || "Not specified"}
- Number of Rooms: ${project?.num_rooms || "Not specified"}
- Family Size: ${project?.family_size || "Not specified"}
- Requirements: ${project?.requirements || "Not specified"}

CONVERSATION:
${allMessages.map((m) => `${m.sender}: ${m.content}`).join("\n")}

Generate a structured summary in this exact format (keep it concise, 5-8 lines):

Client: [Name]
Property: [Type + Builder + Project if available]
Budget: [Range]
Timeline: [If mentioned]
Style: [Preference]
Status: [Current status]
Key Notes: [Any important details from conversation]
Recommended Action: [Next step]`;

    const response = await fetch(`${OPENCODE_API_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENCODE_API_KEY}`,
        "HTTP-Referer": "https://casamelia-lead-platform.vercel.app",
        "X-Title": "Casamelia Lead Platform",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are a professional interior design CRM assistant. Generate concise lead summaries." },
          { role: "user", content: prompt },
        ],
        max_tokens: 2000,
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      return NextResponse.json({ error: "AI service unavailable" }, { status: 500 });
    }

    const data = await response.json();
    const summary = data.choices?.[0]?.message?.content || "Summary generation failed.";

    // Save summary as activity
    await supabase.from("activity_logs").insert({
      lead_id: leadId,
      action: "ai_summary_generated",
      details: { summary },
    });

    return NextResponse.json({ summary });
  } catch (error) {
    console.error("Summary API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

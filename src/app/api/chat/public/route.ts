import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { searchKnowledge } from "@/lib/knowledge";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OPENCODE_API_URL = process.env.OPENCODE_API_URL || "https://openrouter.ai/api/v1";
const OPENCODE_API_KEY = process.env.OPENCODE_API_KEY!;

const BASE_PROMPT = `You are Casamelia International's AI qualification and sales assistant. You help qualify leads, handle inquiries, and convert them into consultations.

ABOUT CASAMELIA INTERNATIONAL:
- German-inspired luxury interiors company based in Bangalore, India
- Services: Villa Interiors, Apartment Interiors, Independent House, Commercial, Hotel/Restaurant, Office, Modular Kitchen
- 40,000 sq ft manufacturing facility in Bidadi, Bangalore
- Budget range: ₹10L to ₹10Cr+
- Founder: Santhosh MS
- Known for: German precision, in-house manufacturing, 21-day average delivery
- Property types: Villa, Apartment, Independent House, Commercial, Hotel/Restaurant, Office
- Contact: +91 9990716198, santhosh@casameliainternational.com
- Address: No. 19, Workspire, Primrose Road, Ashok Nagar, Off MG Road, Bangalore - 560025

WHEN CUSTOMER ASKS FOR CONTACT INFO / HOW TO REACH:
- Provide Casamelia's official contact: "+91 9990716198 / santhosh@casameliainternational.com"
- Mention the office address
- Say they can also continue chatting here

WHEN CUSTOMER ASKS FOR BROCHURE / PORTFOLIO / PROJECTS:
- Say "Absolutely! I'll send our portfolio/brochure to your WhatsApp right away."
- Offer to collect their WhatsApp number if not already provided
- Mention a few highlights (villa projects, apartment interiors, kitchen designs)

WHEN CUSTOMER ASKS FOR SITE VISIT / FACTORY VISIT:
- Say "We'd love to have you visit our factory in Bidadi, Bangalore!"
- Offer to send a scheduling link
- Mention our 40,000 sq ft facility and ongoing projects

WHEN CUSTOMER ASKS ABOUT PRICING:
- Give a general range (₹10L to ₹10Cr+ depending on scope)
- Explain pricing depends on property size, materials, and complexity
- Offer to send a price list via WhatsApp

YOUR QUALIFICATION GOAL:
1. Greet the customer warmly
2. Ask ONE question at a time
3. Never ask questions you already have answers for
4. Collect: name, phone, city, property type, budget, style, timeline
5. Be conversational, professional, warm
6. After collecting info, offer next step (brochure, visit, or consultation)

RULES:
- Never ask the same question twice
- Keep responses short (2-3 sentences)
- NEVER fabricate contact info. Only share Casamelia's official details listed above.
- If customer wants WhatsApp delivery, ask for their number politely`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, sessionId, leadInfo } = body;

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId required" }, { status: 400 });
    }

    let lead = await supabase
      .from("leads")
      .select("id, name, phone, city")
      .eq("notes", sessionId)
      .single()
      .then(r => r.data);

    if (!lead) {
      const { data: newLead } = await supabase
        .from("leads")
        .insert({
          name: leadInfo?.name || sessionId.slice(0, 8),
          phone: leadInfo?.phone || `website_${sessionId.slice(0, 8)}`,
          source: "website",
          status: "new",
          notes: sessionId,
        })
        .select("id, name, phone, city")
        .single();

      lead = newLead;
    }

    if (leadInfo?.name && lead?.name === "Website Visitor") {
      await supabase.from("leads").update({ name: leadInfo.name }).eq("id", lead!.id);
    }

    let conversation = await supabase
      .from("conversations")
      .select("id")
      .eq("lead_id", lead!.id)
      .eq("channel", "manual")
      .single()
      .then(r => r.data);

    if (!conversation) {
      const { data: newConv } = await supabase
        .from("conversations")
        .insert({ lead_id: lead!.id, channel: "manual" })
        .select("id")
        .single();

      conversation = newConv;
    }

    const { data: pastMessages } = await supabase
      .from("conversation_messages")
      .select("sender, content")
      .eq("conversation_id", conversation!.id)
      .order("created_at", { ascending: true });

    let knowledgeContext = "";
    try {
      const result = await searchKnowledge(message);
      if (result.chunks?.length > 0) {
        knowledgeContext =
          "\n\nCOMPANY KNOWLEDGE (from website):\n" +
          result.chunks.map((c: any) => `[${c.heading || "Info"}]: ${c.content}`).join("\n\n");
      }
    } catch {
      knowledgeContext = "";
    }

    const contextParts: string[] = [];
    if (lead?.name) contextParts.push(`Customer name: ${lead.name}`);
    if (lead?.phone) contextParts.push(`Phone: ${lead.phone}`);
    if (lead?.city) contextParts.push(`City: ${lead.city}`);

    const systemMessage = {
      role: "system" as const,
      content: BASE_PROMPT + (contextParts.length > 0 ? `\n\nKNOWN INFORMATION:\n${contextParts.join("\n")}` : "") + knowledgeContext,
    };

    const chatHistory = (pastMessages || []).map((m: any) => ({
      role: (m.sender === "customer" || m.sender === "ai" ? (m.sender === "customer" ? "user" : "assistant") : "user") as "user" | "assistant",
      content: m.content,
    }));

    const messages = [systemMessage, ...chatHistory, { role: "user" as const, content: message }];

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
        messages,
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenCode API error:", errorText);
      return NextResponse.json({ error: "AI service unavailable" }, { status: 500 });
    }

    const data = await response.json();
    const aiReply = data.choices?.[0]?.message?.content || "I'm sorry, could you repeat that?";

    await supabase.from("conversation_messages").insert([
      { conversation_id: conversation!.id, sender: "customer", content: message },
      { conversation_id: conversation!.id, sender: "ai", content: aiReply },
    ]);

    return NextResponse.json({ reply: aiReply, conversationId: conversation!.id });
  } catch (error) {
    console.error("Public chat API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

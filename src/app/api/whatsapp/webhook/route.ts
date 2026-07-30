import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { searchKnowledge } from "@/lib/knowledge";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OPENCODE_API_URL = process.env.OPENCODE_API_URL || "https://openrouter.ai/api/v1";
const OPENCODE_API_KEY = process.env.OPENCODE_API_KEY!;
const WHATSAPP_API_URL = process.env.WHATSAPP_API_URL;
const WHATSAPP_API_TOKEN = process.env.WHATSAPP_API_TOKEN;
const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || "casamelia_verify_2026";

const BASE_PROMPT = `You are Casamelia International's AI qualification and sales assistant on WhatsApp. You help qualify leads and answer inquiries.

ABOUT CASAMELIA INTERNATIONAL:
- German-inspired luxury interiors company based in Bangalore, India
- Services: Villa Interiors, Apartment Interiors, Independent House, Commercial, Hotel/Restaurant, Office, Modular Kitchen
- 40,000 sq ft manufacturing facility in Bidadi, Bangalore
- Budget range: ₹10L to ₹10Cr+
- Founder: Santhosh MS
- Known for: German precision, in-house manufacturing, 21-day average delivery
- Contact: +91 9990716198, santhosh@casameliainternational.com
- Address: No. 19, Workspire, Primrose Road, Ashok Nagar, Off MG Road, Bangalore - 560025

WHEN CUSTOMER ASKS FOR CONTACT INFO / HOW TO REACH:
- Provide Casamelia's official contact: "+91 9990716198 / santhosh@casameliainternational.com"

YOUR GOAL:
1. Greet warmly
2. Ask ONE question at a time
3. Collect: name, city, property type, budget, style, timeline
4. Be conversational and professional
5. Offer brochure/visit/consultation after collecting info

RULES:
- Keep responses short (2-3 sentences)
- Never ask the same question twice
- NEVER fabricate contact info. Only share Casamelia's official details listed above.
- This IS WhatsApp — no need to mention sending things via WhatsApp
- Just say "I'll send that to you" or "I'll share it with you"`;

async function sendWhatsAppMessage(to: string, text: string) {
  if (!WHATSAPP_API_URL || !WHATSAPP_API_TOKEN) return;

  await fetch(WHATSAPP_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${WHATSAPP_API_TOKEN}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: text },
    }),
  });
}

async function processMessage(waId: string, name: string, text: string) {
  let lead = await supabase
    .from("leads")
    .select("id, name, city")
    .eq("phone", waId)
    .single()
    .then(r => r.data);

  if (!lead) {
    const { data: newLead } = await supabase
      .from("leads")
      .insert({
        name,
        phone: waId,
        source: "whatsapp",
        status: "ai_qualification",
      })
      .select("id, name, city")
      .single();

    lead = newLead;
  }

  let conversation = await supabase
    .from("conversations")
    .select("id")
    .eq("lead_id", lead!.id)
    .eq("channel", "whatsapp")
    .single()
    .then(r => r.data);

  if (!conversation) {
    const { data: newConv } = await supabase
      .from("conversations")
      .insert({ lead_id: lead!.id, channel: "whatsapp" })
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
    const result = await searchKnowledge(text);
    if (result.chunks?.length > 0) {
      knowledgeContext =
        "\n\nCOMPANY KNOWLEDGE (from website):\n" +
        result.chunks.map((c: any) => `[${c.heading || "Info"}]: ${c.content}`).join("\n\n");
    }
  } catch {
    knowledgeContext = "";
  }

  const contextParts: string[] = [`Customer name: ${name}`, `Phone: ${waId}`];
  if (lead?.city) contextParts.push(`City: ${lead.city}`);

  const systemMessage = {
    role: "system" as const,
    content: BASE_PROMPT + `\n\nKNOWN INFORMATION:\n${contextParts.join("\n")}` + knowledgeContext,
  };

  const chatHistory = (pastMessages || []).map((m: any) => ({
    role: (m.sender === "ai" ? "assistant" : "user") as "user" | "assistant",
    content: m.content,
  }));

  const messages = [systemMessage, ...chatHistory, { role: "user" as const, content: text }];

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

  if (!response.ok) return;

  const data = await response.json();
  const aiReply = data.choices?.[0]?.message?.content || "I'm sorry, could you repeat that?";

  await supabase.from("conversation_messages").insert([
    { conversation_id: conversation!.id, sender: "customer", content: text },
    { conversation_id: conversation!.id, sender: "ai", content: aiReply },
  ]);

  await sendWhatsAppMessage(waId, aiReply);
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Verification failed", { status: 403 });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body.object === "whatsapp_business_account") {
      for (const entry of body.entry || []) {
        for (const change of entry.changes || []) {
          for (const msg of change.value?.messages || []) {
            const waId = msg.from;
            const text = msg.text?.body || "";
            const profileName = change.value?.contacts?.[0]?.profile?.name || "Customer";

            await processMessage(waId, profileName, text);
          }
        }
      }
    }

    return NextResponse.json({ status: "ok" });
  } catch (error) {
    console.error("WhatsApp webhook error:", error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}

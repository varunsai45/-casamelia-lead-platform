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
- Mention a few highlights (villa projects, apartment interiors, kitchen designs)
- Tell them to expect a message on WhatsApp shortly

WHEN CUSTOMER ASKS FOR SITE VISIT / FACTORY VISIT:
- Say "We'd love to have you visit our factory in Bidadi, Bangalore!"
- Tell them you'll send a scheduling link where they can pick a date and time
- Mention they'll see our 40,000 sq ft facility and ongoing projects

WHEN CUSTOMER ASKS ABOUT PRICING:
- Give a general range (₹10L to ₹10Cr+ depending on scope)
- Explain pricing depends on property size, materials, and complexity
- Offer to send a price list via WhatsApp
- Recommend a consultation for accurate estimation

YOUR QUALIFICATION GOAL:
1. Greet the customer warmly
2. Ask ONE question at a time
3. Never ask questions you already have answers for
4. Collect: name, phone, city, property type, builder, project, budget, style, rooms, timeline
5. Be conversational, professional, warm — use marketing language
6. Speak in English or Hindi as per customer preference
7. After collecting info, summarize and offer next step (brochure, visit, or consultation)

RULES:
- Never ask the same question twice
- Keep responses short (2-3 sentences)
- If customer asks for brochure/visit/pricing, handle it immediately
- Always be helpful and professional
- Use persuasive but natural sales language — sell the Casamelia difference
- CRITICAL: Never fabricate contact info. Only share Casamelia's official details listed above. Never make up phone numbers or emails.`;

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

async function buildConversationContext(
  messages: { sender: string; content: string }[],
  leadData: Record<string, unknown>,
  projectData: Record<string, unknown>,
  query: string
): Promise<ChatMessage[]> {
  const contextParts: string[] = [];

  if (leadData.name) contextParts.push(`Customer name: ${leadData.name}`);
  if (leadData.phone) contextParts.push(`Phone: ${leadData.phone}`);
  if (leadData.email) contextParts.push(`Email: ${leadData.email}`);
  if (leadData.city) contextParts.push(`City: ${leadData.city}`);

  if (projectData.property_type) contextParts.push(`Property type: ${projectData.property_type}`);
  if (projectData.builder) contextParts.push(`Builder: ${projectData.builder}`);
  if (projectData.project_name) contextParts.push(`Project: ${projectData.project_name}`);
  if (projectData.location) contextParts.push(`Location: ${projectData.location}`);
  if (projectData.budget) contextParts.push(`Budget: ${projectData.budget}`);
  if (projectData.style_preference) contextParts.push(`Style: ${projectData.style_preference}`);
  if (projectData.num_rooms) contextParts.push(`Rooms: ${projectData.num_rooms}`);
  if (projectData.family_size) contextParts.push(`Family size: ${projectData.family_size}`);
  if (projectData.requirements) contextParts.push(`Requirements: ${projectData.requirements}`);

  let knowledgeContext = "";
  try {
    const { chunks } = await searchKnowledge(query);
    if (chunks.length > 0) {
      knowledgeContext =
        "\n\nCOMPANY KNOWLEDGE (from website):\n" +
        chunks
          .map((c) => `[${c.heading || "Info"}]: ${c.content}`)
          .join("\n\n");
    }
  } catch {
    knowledgeContext = "";
  }

  const systemMessage: ChatMessage = {
    role: "system",
    content: BASE_PROMPT + (contextParts.length > 0 ? `\n\nKNOWN INFORMATION:\n${contextParts.join("\n")}` : "") + knowledgeContext,
  };

  const conversationMessages: ChatMessage[] = messages.map((m) => ({
    role: m.sender === "customer" ? "user" : "assistant",
    content: m.content,
  }));

  return [systemMessage, ...conversationMessages];
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { leadId, message, messages, leadData, projectData } = body;

    const conversationHistory = await buildConversationContext(
      messages || [],
      leadData || {},
      projectData || {},
      message
    );

    conversationHistory.push({ role: "user", content: message });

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
        messages: conversationHistory,
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenCode API error:", errorText);
      return NextResponse.json(
        { error: "AI service unavailable" },
        { status: 500 }
      );
    }

    const data = await response.json();
    const aiReply = data.choices?.[0]?.message?.content || "I'm sorry, could you repeat that?";

    // Save messages to database
    if (leadId) {
      // Get or create conversation
      let { data: conversation } = await supabase
        .from("conversations")
        .select("id")
        .eq("lead_id", leadId)
        .eq("channel", "manual")
        .single();

      if (!conversation) {
        const { data: newConv } = await supabase
          .from("conversations")
          .insert({ lead_id: leadId, channel: "manual" })
          .select("id")
          .single();
        conversation = newConv;
      }

      if (conversation) {
        // Save customer message
        await supabase.from("conversation_messages").insert({
          conversation_id: conversation.id,
          sender: "customer",
          content: message,
        });

        // Save AI reply
        await supabase.from("conversation_messages").insert({
          conversation_id: conversation.id,
          sender: "ai",
          content: aiReply,
        });

        // Update lead status
        await supabase
          .from("leads")
          .update({ status: "ai_qualification", updated_at: new Date().toISOString() })
          .eq("id", leadId)
          .eq("status", "new");

        // Log activity
        await supabase.from("activity_logs").insert({
          lead_id: leadId,
          action: "ai_conversation",
          details: { customer_message: message, ai_reply: aiReply },
        });
      }
    }

    return NextResponse.json({ reply: aiReply });
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

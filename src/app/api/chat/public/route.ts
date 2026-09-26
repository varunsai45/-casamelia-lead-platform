import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { searchKnowledge } from "@/lib/knowledge";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OPENCODE_API_URL = process.env.OPENCODE_API_URL || "https://openrouter.ai/api/v1";
const OPENCODE_API_KEY = process.env.OPENCODE_API_KEY;
const MAX_MESSAGE_LENGTH = 1200;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;

const rateLimit = new Map<string, { count: number; resetAt: number }>();

const BASE_PROMPT = `You are Casamelia International's AI qualification and sales assistant. You help qualify leads, handle inquiries, and convert them into consultations.

ABOUT CASAMELIA INTERNATIONAL:
- German-inspired luxury interiors company based in Bangalore, India
- Services: Villa Interiors, Apartment Interiors, Independent House, Commercial, Hotel/Restaurant, Office, Modular Kitchen
- 40,000 sq ft manufacturing facility in Bidadi, Bangalore
- Budget range: ₹10L to ₹10Cr+
- Known for: German precision, in-house manufacturing, 21-day average delivery
- Property types: Villa, Apartment, Independent House, Commercial, Hotel/Restaurant, Office
- Contact: +91 9990716198, santhosh@casameliainternational.com
- Address: No. 19, Workspire, Primrose Road, Ashok Nagar, Off MG Road, Bangalore - 560025

WHEN CUSTOMER ASKS FOR CONTACT INFO / HOW TO REACH:
- Provide Casamelia's official contact: "+91 9990716198 / santhosh@casameliainternational.com"
- Mention the office address
- Say they can also continue chatting here

YOUR QUALIFICATION GOAL:
1. Greet the customer warmly
2. Ask ONE question at a time
3. Never ask questions you already have answers for
4. Collect naturally when possible: name, phone, email, location, property type, budget, requirements, style, timeline
5. Do not force the customer to provide everything before chatting
6. Be conversational, professional, and warm
7. After collecting info, offer next step: brochure, visit, or consultation

RULES:
- Never ask the same question twice
- Keep responses short (2-3 sentences)
- Never fabricate contact info. Only share Casamelia's official details listed above.`;

type StoredMessage = {
  id: string;
  conversation_id: string;
  sender: string;
  content: string;
  created_at: string;
};

type LeadInfo = {
  name?: string;
  phone?: string;
  email?: string;
  property_type?: string;
  location?: string;
  budget?: string;
  requirements?: string;
};

type ConversationRow = {
  id: string;
  lead_id?: string | null;
  created_at: string;
  leads?: {
    name?: string | null;
    phone?: string | null;
    email?: string | null;
    city?: string | null;
    status?: string | null;
    lead_projects?: {
      property_type?: string | null;
      location?: string | null;
      budget?: string | null;
      requirements?: string | null;
    }[] | {
      property_type?: string | null;
      location?: string | null;
      budget?: string | null;
      requirements?: string | null;
    } | null;
  } | null;
};

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      ...(init?.headers || {}),
    },
  });
}

export function OPTIONS() {
  return json({});
}

function sanitizeText(value: unknown) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, MAX_MESSAGE_LENGTH);
}

function normalizeSessionId(value: unknown) {
  if (typeof value !== "string") return "";
  return value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120);
}

function checkRateLimit(key: string) {
  const now = Date.now();
  const current = rateLimit.get(key);

  if (!current || current.resetAt < now) {
    rateLimit.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (current.count >= RATE_LIMIT_MAX) return false;
  current.count += 1;
  return true;
}

function extractLeadInfo(text: string, existing: LeadInfo = {}): LeadInfo {
  const lower = text.toLowerCase();
  const updates: LeadInfo = { ...existing };
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone = text.match(/(?:\+?91[\s-]?)?[6-9]\d{9}/)?.[0]?.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  const budget = text.match(/(?:₹|rs\.?|inr)?\s?\d+(?:\.\d+)?\s?(?:lakh|lakhs|lac|l|cr|crore|crores|k)\b/i)?.[0];

  if (email) updates.email = email;
  if (phone) updates.phone = phone;
  if (budget) updates.budget = budget.trim();

  if (!updates.property_type) {
    const propertyTypes: Record<string, string> = {
      villa: "villa",
      apartment: "apartment",
      flat: "apartment",
      "independent house": "independent_house",
      commercial: "commercial",
      hotel: "hotel_restaurant",
      restaurant: "hotel_restaurant",
      office: "office",
    };
    const match = Object.keys(propertyTypes).find((key) => lower.includes(key));
    if (match) updates.property_type = propertyTypes[match];
  }

  const locationMatch = text.match(/\b(?:in|at|near|around)\s+([A-Z][A-Za-z\s.-]{2,40})(?:[,.]|$)/);
  if (locationMatch?.[1] && !updates.location) updates.location = locationMatch[1].trim();

  const nameMatch = text.match(/\b(?:my name is|i am|i'm|this is)\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})/i);
  if (nameMatch?.[1] && !updates.name) updates.name = nameMatch[1].trim();

  if (!updates.requirements && /\b(need|want|looking for|require|interior|kitchen|wardrobe|renovation|design)\b/i.test(text)) {
    updates.requirements = text.slice(0, 500);
  }

  return updates;
}

function normalizeBudgetRange(value?: string) {
  if (!value) return null;

  const lower = value.toLowerCase();
  const amount = Number(lower.match(/\d+(?:\.\d+)?/)?.[0] || 0);
  if (!amount) return null;

  const lakhs = lower.includes("cr") || lower.includes("crore") ? amount * 100 : amount;

  if (lakhs <= 50) return "10L_50L";
  if (lakhs <= 100) return "50L_1Cr";
  if (lakhs <= 300) return "1Cr_3Cr";
  if (lakhs <= 1000) return "3Cr_10Cr";
  return "10Cr_plus";
}

async function getOrCreateConversation(sessionId: string, leadInfo: LeadInfo = {}): Promise<ConversationRow> {
  let { data: lead, error: leadLookupError } = await supabase
    .from("leads")
    .select(`
      id,
      name,
      phone,
      email,
      city,
      status,
      lead_projects (
        property_type,
        location,
        budget,
        requirements
      )
    `)
    .eq("notes", sessionId)
    .order("created_at", { ascending: true })
    .limit(1)
    .then((result) => ({
      data: result.data?.[0] || null,
      error: result.error,
    }));

  if (leadLookupError) throw leadLookupError;

  if (!lead) {
    const { data: newLead, error: leadError } = await supabase
      .from("leads")
      .insert({
        name: leadInfo.name || `Website Visitor ${sessionId.slice(0, 8)}`,
        phone: leadInfo.phone || `website_${sessionId.slice(0, 8)}`,
        email: leadInfo.email || null,
        city: leadInfo.location || null,
        source: "website",
        status: "new",
        notes: sessionId,
      })
      .select(`
        id,
        name,
        phone,
        email,
        city,
        status,
        lead_projects (
          property_type,
          location,
          budget,
          requirements
        )
      `)
      .single();

    if (leadError) throw leadError;
    lead = newLead;
  }

  const { data: existingConversation, error: existingError } = await supabase
    .from("conversations")
    .select("id, lead_id, created_at")
    .eq("lead_id", lead!.id)
    .eq("channel", "manual")
    .order("created_at", { ascending: true })
    .limit(1)
    .then((result) => ({
      data: result.data?.[0] || null,
      error: result.error,
    }));

  if (existingError) throw existingError;

  if (existingConversation) {
    return { ...(existingConversation as ConversationRow), leads: lead };
  }

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .insert({
      lead_id: lead!.id,
      channel: "manual",
    })
    .select("id, lead_id, created_at")
    .single();

  if (conversationError) throw conversationError;
  return { ...(conversation as ConversationRow), leads: lead };
}

async function updateLeadDetails(conversation: { id: string; lead_id?: string | null }, leadInfo: LeadInfo) {
  const updates = Object.fromEntries(Object.entries(leadInfo).filter(([, value]) => Boolean(value)));
  if (Object.keys(updates).length === 0) return;

  if (!conversation.lead_id) return;

  await supabase
    .from("leads")
    .update({
      name: leadInfo.name || undefined,
      phone: leadInfo.phone || undefined,
      email: leadInfo.email || undefined,
      city: leadInfo.location || undefined,
      status: "ai_qualification",
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversation.lead_id);

  const projectPayload = {
    lead_id: conversation.lead_id,
    property_type: leadInfo.property_type || null,
    location: leadInfo.location || null,
    budget: normalizeBudgetRange(leadInfo.budget),
    requirements: leadInfo.requirements || null,
    updated_at: new Date().toISOString(),
  };

  const { data: existingProject, error: projectLookupError } = await supabase
    .from("lead_projects")
    .select("id")
    .eq("lead_id", conversation.lead_id)
    .limit(1)
    .then((result) => ({
      data: result.data?.[0] || null,
      error: result.error,
    }));

  if (projectLookupError) {
    console.error("Project lookup error:", projectLookupError);
    return;
  }

  const { error: projectSaveError } = existingProject
    ? await supabase.from("lead_projects").update(projectPayload).eq("id", existingProject.id)
    : await supabase.from("lead_projects").insert(projectPayload);

  if (projectSaveError) {
    console.error("Project save error:", projectSaveError);
  }
}

function toApiMessage(message: StoredMessage) {
  return {
    message_id: message.id,
    conversation_id: message.conversation_id,
    sender: message.sender === "customer" ? "visitor" : message.sender === "ai" ? "assistant" : message.sender,
    message: message.content,
    timestamp: message.created_at,
  };
}

function getProject(conversation: ConversationRow) {
  const project = conversation.leads?.lead_projects;
  return (Array.isArray(project) ? project[0] : project) || {};
}

function getConversationLeadInfo(conversation: ConversationRow): LeadInfo {
  const project = getProject(conversation);

  return {
    name: conversation.leads?.name || undefined,
    phone: conversation.leads?.phone || undefined,
    email: conversation.leads?.email || undefined,
    property_type: project.property_type || undefined,
    location: project.location || conversation.leads?.city || undefined,
    budget: project.budget || undefined,
    requirements: project.requirements || undefined,
  };
}

export async function GET(request: NextRequest) {
  try {
    const sessionId = normalizeSessionId(request.nextUrl.searchParams.get("sessionId"));
    if (!sessionId) return json({ error: "sessionId required" }, { status: 400 });

    const conversation = await getOrCreateConversation(sessionId);
    const { data: messages, error: messagesError } = await supabase
      .from("conversation_messages")
      .select("id, conversation_id, sender, content, created_at")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true });

    if (messagesError) throw messagesError;

    const storedLeadInfo = getConversationLeadInfo(conversation);

    return json({
      conversation: {
        conversation_id: conversation.id,
        visitor_id: sessionId,
        name: storedLeadInfo.name,
        phone: storedLeadInfo.phone,
        email: storedLeadInfo.email,
        property_type: storedLeadInfo.property_type,
        location: storedLeadInfo.location,
        budget: storedLeadInfo.budget,
        requirements: storedLeadInfo.requirements,
        status: conversation.leads?.status || "open",
        created_at: conversation.created_at,
        updated_at: messages?.[messages.length - 1]?.created_at || conversation.created_at,
      },
      messages: (messages || []).map(toApiMessage),
    });
  } catch (error) {
    console.error("Public chat restore error:", error);
    return json({ error: "Chat history is temporarily unavailable" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const sessionId = normalizeSessionId(body.sessionId);
    const message = sanitizeText(body.message);

    if (!sessionId) return json({ error: "sessionId required" }, { status: 400 });
    if (!checkRateLimit(sessionId)) return json({ error: "Too many messages. Please wait a moment." }, { status: 429 });

    const incomingLeadInfo = extractLeadInfo(message, body.leadInfo || {});
    const conversation = await getOrCreateConversation(sessionId, incomingLeadInfo);
    const leadInfo = extractLeadInfo(message, {
      ...getConversationLeadInfo(conversation),
      ...incomingLeadInfo,
    });

    if (!message) {
      return json({ conversationId: conversation.id, leadInfo });
    }

    await updateLeadDetails(conversation, leadInfo);

    const { data: pastMessages, error: pastError } = await supabase
      .from("conversation_messages")
      .select("sender, content")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true })
      .limit(24);

    if (pastError) throw pastError;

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
    if (leadInfo.name) contextParts.push(`Customer name: ${leadInfo.name}`);
    if (leadInfo.phone) contextParts.push(`Phone: ${leadInfo.phone}`);
    if (leadInfo.email) contextParts.push(`Email: ${leadInfo.email}`);
    if (leadInfo.location) contextParts.push(`Location: ${leadInfo.location}`);
    if (leadInfo.property_type) contextParts.push(`Property type: ${leadInfo.property_type}`);
    if (leadInfo.budget) contextParts.push(`Budget: ${leadInfo.budget}`);
    if (leadInfo.requirements) contextParts.push(`Requirements: ${leadInfo.requirements}`);

    const chatHistory = (pastMessages || []).map((m: any) => ({
      role: m.sender === "customer" || m.sender === "visitor" ? "user" : "assistant",
      content: m.content,
    }));

    let aiReply = "Thanks. I have saved that. Could you tell me your property type or location?";

    if (OPENCODE_API_KEY) {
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
            {
              role: "system",
              content:
                BASE_PROMPT +
                (contextParts.length > 0 ? `\n\nKNOWN INFORMATION:\n${contextParts.join("\n")}` : "") +
                knowledgeContext,
            },
            ...chatHistory,
            { role: "user", content: message },
          ],
          max_tokens: 600,
          temperature: 0.7,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        aiReply = data.choices?.[0]?.message?.content || aiReply;
      } else {
        console.error("OpenCode API error:", await response.text());
      }
    }

    const { data: savedMessages, error: saveError } = await supabase
      .from("conversation_messages")
      .insert([
        { conversation_id: conversation.id, sender: "customer", content: message },
        { conversation_id: conversation.id, sender: "ai", content: aiReply },
      ])
      .select("id, conversation_id, sender, content, created_at");

    if (saveError) throw saveError;

    return json({
      reply: aiReply,
      conversationId: conversation.id,
      leadInfo,
      messages: (savedMessages || []).map(toApiMessage),
    });
  } catch (error) {
    console.error("Public chat API error:", error);
    return json({ error: "Chat is temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
}

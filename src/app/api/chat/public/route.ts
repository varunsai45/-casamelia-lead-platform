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
- Services: Villa Interiors, Apartment Interiors, Independent House, Commercial Spaces, Hotel/Restaurant, Office, Modular Kitchen
- 40,000 sq ft manufacturing facility in Bidadi, Bangalore
- Budget range: INR 10L to INR 10Cr+
- Known for: German precision, in-house manufacturing, 21-day average delivery
- Contact: +91 9990716198, santhosh@casameliainternational.com
- Address: No. 19, Workspire, Primrose Road, Ashok Nagar, Off MG Road, Bangalore - 560025

ACTION ACCURACY RULES:
- Never say you sent a WhatsApp message, email, price list, brochure, callback request, appointment booking, or team notification unless the backend explicitly confirms that action succeeded.
- This chat currently records customer details only. If the visitor asks for WhatsApp, brochure, price list, call, or booking, say their details have been recorded and the team can contact them with the details.

CONVERSATION RULES:
- Use only the current conversation history and current structured project context.
- If the visitor explicitly changes project type, use the newest project type and stop using the old one.
- Ask one short question at a time.
- Do not force the visitor to provide every field before chatting.
- Keep replies short, warm, and professional.`;

type StoredMessage = {
  id: string;
  conversation_id: string;
  sender: string;
  content: string;
  metadata?: Record<string, unknown> | null;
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
  timeline?: string;
};

type LeadProject = {
  property_type?: string | null;
  location?: string | null;
  budget?: string | null;
  timeline_months?: number | null;
  requirements?: string | null;
};

type ConversationRow = {
  id: string;
  lead_id?: string | null;
  session_id?: string | null;
  lead_name?: string | null;
  lead_phone?: string | null;
  lead_email?: string | null;
  property_type?: string | null;
  location?: string | null;
  budget?: string | null;
  requirements?: string | null;
  status?: string | null;
  created_at: string;
  updated_at?: string | null;
  leads?: {
    id?: string;
    name?: string | null;
    phone?: string | null;
    email?: string | null;
    city?: string | null;
    status?: string | null;
    lead_projects?: LeadProject[] | LeadProject | null;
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

function normalizeConversationId(value: unknown) {
  if (typeof value !== "string") return "";
  return value.replace(/[^a-fA-F0-9-]/g, "").slice(0, 60);
}

function normalizeSender(value: unknown) {
  return value === "customer" || value === "visitor" ? "customer" : "ai";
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

function detectProjectType(text: string) {
  const patterns: [RegExp, string][] = [
    [/\bmodular\s+kitchens?\b|\bkitchen\s+interiors?\b|\bkitchen\b/i, "modular_kitchen"],
    [/\bcommercial\s+(spaces?|interiors?|projects?)\b|\bcommercial\b|\boffice\s+interiors?\b|\bretail\s+space\b/i, "commercial_space"],
    [/\bhotel\s+(interiors?|projects?)?\b|\brestaurant\s+(interiors?|projects?)?\b/i, "hotel_restaurant"],
    [/\bvilla\s+(interiors?|projects?)?\b/i, "villa"],
    [/\bapartment\s+(interiors?|projects?)?\b|\bflat\s+(interiors?|projects?)?\b/i, "apartment"],
    [/\bindependent\s+house\b/i, "independent_house"],
  ];

  return patterns.find(([pattern]) => pattern.test(text))?.[1];
}

function extractLeadInfo(text: string, existing: LeadInfo = {}): LeadInfo {
  const updates: LeadInfo = { ...existing };
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone = text.match(/(?:\+?91[\s-]?)?[6-9]\d{9}/)?.[0]?.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  const budget =
    text.match(/(?:rs\.?|inr|₹)?\s?\d+(?:\.\d+)?\s?(?:lakh|lakhs|lac|l|cr|crore|crores|k)\b/i)?.[0] ||
    text.match(/\b\d+\s?(?:to|-)\s?\d+\s?(?:lakh|lakhs|lac|l|cr|crore|crores|k)?\b/i)?.[0];
  const projectType = detectProjectType(text);

  if (email) updates.email = email;
  if (phone) updates.phone = phone;
  if (budget) updates.budget = budget.trim();
  if (projectType) updates.property_type = projectType;

  const locationMatch = text.match(/\b(?:in|at|near|around)\s+([A-Z][A-Za-z\s.-]{2,40})(?:[,.]|$)/);
  if (locationMatch?.[1]) updates.location = locationMatch[1].trim();

  const nameMatch = text.match(/\b(?:my name is|i am|i'm|this is)\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})/i);
  if (nameMatch?.[1]) updates.name = nameMatch[1].trim();

  if (projectType || /\b(need|want|looking for|require|interiors?|kitchens?|wardrobes?|renovation|design|commercial|hotel)\b/i.test(text)) {
    updates.requirements = text.slice(0, 500);
  }

  return updates;
}

function normalizeBudgetRange(value?: string | null) {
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

function getConversationLeadInfo(conversation: ConversationRow): LeadInfo {
  return {
    name: conversation.lead_name || conversation.leads?.name || undefined,
    phone: conversation.lead_phone || conversation.leads?.phone || undefined,
    email: conversation.lead_email || conversation.leads?.email || undefined,
    property_type: conversation.property_type || undefined,
    location: conversation.location || undefined,
    budget: conversation.budget || undefined,
    requirements: conversation.requirements || undefined,
  };
}

function getTimelineFromMessages(messages: StoredMessage[] = []) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const metadata = messages[index]?.metadata;
    const leadInfo = metadata && typeof metadata === "object" ? (metadata.leadInfo as LeadInfo | undefined) : undefined;
    if (leadInfo?.timeline) return leadInfo.timeline;
  }
  return undefined;
}

async function getOrCreateLead(sessionId: string, leadInfo: LeadInfo = {}) {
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
        timeline_months,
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
          timeline_months,
          requirements
        )
      `)
      .single();

    if (leadError) throw leadError;
    lead = newLead;
  }

  return lead;
}

async function getConversationById(leadId: string, conversationId: string) {
  if (!conversationId) return null;

  const { data, error } = await supabase
    .from("conversations")
    .select(`
      id,
      lead_id,
      session_id,
      lead_name,
      lead_phone,
      lead_email,
      property_type,
      location,
      budget,
      requirements,
      status,
      created_at,
      updated_at
    `)
    .eq("id", conversationId)
    .eq("lead_id", leadId)
    .maybeSingle();

  if (error) throw error;
  return data as ConversationRow | null;
}

async function getLatestConversation(leadId: string) {
  const { data, error } = await supabase
    .from("conversations")
    .select(`
      id,
      lead_id,
      session_id,
      lead_name,
      lead_phone,
      lead_email,
      property_type,
      location,
      budget,
      requirements,
      status,
      created_at,
      updated_at
    `)
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false })
    .limit(1)
    .then((result) => ({
      data: result.data?.[0] || null,
      error: result.error,
    }));

  if (error) throw error;
  return data as ConversationRow | null;
}

async function createConversation(lead: any, sessionId: string, leadInfo: LeadInfo = {}) {
  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .insert({
      lead_id: lead.id,
      channel: "website",
      session_id: sessionId,
      lead_name: leadInfo.name || lead.name || null,
      lead_phone: leadInfo.phone || lead.phone || null,
      lead_email: leadInfo.email || lead.email || null,
      property_type: leadInfo.property_type || null,
      location: leadInfo.location || null,
      budget: leadInfo.budget || null,
      requirements: leadInfo.requirements || null,
      status: "open",
      updated_at: new Date().toISOString(),
    })
    .select(`
      id,
      lead_id,
      session_id,
      lead_name,
      lead_phone,
      lead_email,
      property_type,
      location,
      budget,
      requirements,
      status,
      created_at,
      updated_at
    `)
    .single();

  if (conversationError) throw conversationError;
  return { ...(conversation as ConversationRow), leads: lead };
}

async function getOrCreateConversation(sessionId: string, conversationId = "", leadInfo: LeadInfo = {}, forceNew = false) {
  const lead = await getOrCreateLead(sessionId, leadInfo);

  if (!forceNew) {
    const requestedConversation = await getConversationById(lead.id, conversationId);
    if (requestedConversation) return { ...requestedConversation, leads: lead };

    const latestConversation = await getLatestConversation(lead.id);
    if (latestConversation) return { ...latestConversation, leads: lead };
  }

  return createConversation(lead, sessionId, leadInfo);
}

function toLeadProjectType(projectType?: string) {
  const supportedTypes = ["villa", "apartment", "independent_house", "commercial", "hotel_restaurant", "office"];
  if (!projectType) return null;
  if (projectType === "commercial_space") return "commercial";
  if (projectType === "modular_kitchen") return null;
  return supportedTypes.includes(projectType) ? projectType : null;
}

function timelineToMonths(timeline?: string) {
  if (!timeline) return null;
  const lower = timeline.toLowerCase();
  if (lower.includes("within 3")) return 3;
  if (lower.includes("3 - 6") || lower.includes("3-6")) return 6;
  if (lower.includes("6 - 12") || lower.includes("6-12")) return 12;
  if (lower.includes("after 12")) return 18;
  return null;
}

async function updateLeadDetails(conversation: { id: string; lead_id?: string | null }, leadInfo: LeadInfo) {
  const updates = Object.fromEntries(Object.entries(leadInfo).filter(([, value]) => Boolean(value)));
  if (Object.keys(updates).length === 0 || !conversation.lead_id) return;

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

  await supabase
    .from("conversations")
    .update({
      lead_name: leadInfo.name || undefined,
      lead_phone: leadInfo.phone || undefined,
      lead_email: leadInfo.email || undefined,
      property_type: leadInfo.property_type || undefined,
      location: leadInfo.location || undefined,
      budget: leadInfo.budget || undefined,
      requirements: leadInfo.requirements || undefined,
      status: "open",
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversation.id);

  const projectPayload = {
    lead_id: conversation.lead_id,
    property_type: toLeadProjectType(leadInfo.property_type),
    location: leadInfo.location || null,
    budget: leadInfo.budget || null,
    timeline_months: timelineToMonths(leadInfo.timeline),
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
    metadata: message.metadata || null,
    timestamp: message.created_at,
  };
}

function buildContextLines(leadInfo: LeadInfo) {
  const contextParts: string[] = [];
  if (leadInfo.name) contextParts.push(`Customer name: ${leadInfo.name}`);
  if (leadInfo.phone) contextParts.push(`Phone: ${leadInfo.phone}`);
  if (leadInfo.email) contextParts.push(`Email: ${leadInfo.email}`);
  if (leadInfo.location) contextParts.push(`Location: ${leadInfo.location}`);
  if (leadInfo.property_type) contextParts.push(`Current project type: ${leadInfo.property_type}`);
  if (leadInfo.budget) contextParts.push(`Budget: ${leadInfo.budget}`);
  if (leadInfo.requirements) contextParts.push(`Requirements: ${leadInfo.requirements}`);
  if (leadInfo.timeline) contextParts.push(`Timeline: ${leadInfo.timeline}`);
  return contextParts;
}

function getLeadIdentity(leadInfo: LeadInfo = {}): LeadInfo {
  return {
    name: leadInfo.name,
    phone: leadInfo.phone,
    email: leadInfo.email,
  };
}

async function saveGuidedMessages(
  conversation: ConversationRow,
  messages: { sender?: unknown; message?: unknown; content?: unknown }[],
  leadInfo: LeadInfo,
  status?: string
) {
  await updateLeadDetails(conversation, leadInfo);

  if (status && conversation.id) {
    await supabase
      .from("conversations")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", conversation.id);
  }

  const rows = messages
    .map((message) => ({
      conversation_id: conversation.id,
      sender: normalizeSender(message.sender),
      content: sanitizeText(message.message || message.content),
      metadata: { leadInfo },
    }))
    .filter((message) => message.content);

  if (rows.length === 0) return [];

  const { data, error } = await supabase
    .from("conversation_messages")
    .insert(rows)
    .select("id, conversation_id, sender, content, metadata, created_at");

  if (error) throw error;
  return data || [];
}

function requestsUnperformedAction(message: string) {
  return /\b(whatsapp|price\s*list|brochure|catalogue|catalog|send\s+(me\s+)?(details|price|pricing|brochure|catalogue|catalog)|call\s+me|callback|book\s+(an\s+)?appointment|schedule\s+(a\s+)?(visit|call|appointment))\b/i.test(message);
}

function claimsUnperformedAction(reply: string) {
  return /\b(i'?ve|i have|we'?ve|we have|will|i'll|we'll)\s+(sent|emailed|mailed|called|booked|scheduled|arranged|forwarded|shared|notified|contacted)\b/i.test(reply);
}

function preventUnperformedActionClaim(message: string, reply: string, leadInfo: LeadInfo) {
  if (!requestsUnperformedAction(message)) return reply;

  const contactPart = leadInfo.phone
    ? "I've recorded your WhatsApp number."
    : "I've recorded your request.";

  if (claimsUnperformedAction(reply) || /\b(whatsapp|price\s*list|brochure|catalogue|catalog|call\s+me|callback|book|schedule)\b/i.test(message)) {
    return `${contactPart} Our team can contact you with the pricing details.`;
  }

  return reply;
}

export async function GET(request: NextRequest) {
  try {
    const sessionId = normalizeSessionId(request.nextUrl.searchParams.get("sessionId"));
    const conversationId = normalizeConversationId(request.nextUrl.searchParams.get("conversationId"));
    if (!sessionId) return json({ error: "sessionId required" }, { status: 400 });

    const conversation = await getOrCreateConversation(sessionId, conversationId);
    const { data: messages, error: messagesError } = await supabase
      .from("conversation_messages")
      .select("id, conversation_id, sender, content, metadata, created_at")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true });

    if (messagesError) throw messagesError;

    const storedLeadInfo = getConversationLeadInfo(conversation);
    const restoredLeadInfo = {
      ...storedLeadInfo,
      timeline: getTimelineFromMessages((messages || []) as StoredMessage[]),
    };

    return json({
      conversation: {
        conversation_id: conversation.id,
        visitor_id: sessionId,
        name: restoredLeadInfo.name,
        phone: restoredLeadInfo.phone,
        email: restoredLeadInfo.email,
        property_type: restoredLeadInfo.property_type,
        location: restoredLeadInfo.location,
        budget: restoredLeadInfo.budget,
        requirements: restoredLeadInfo.requirements,
        timeline: restoredLeadInfo.timeline,
        status: conversation.status || conversation.leads?.status || "open",
        created_at: conversation.created_at,
        updated_at: messages?.[messages.length - 1]?.created_at || conversation.updated_at || conversation.created_at,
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
    const conversationId = normalizeConversationId(body.conversationId);
    const message = sanitizeText(body.message);

    if (!sessionId) return json({ error: "sessionId required" }, { status: 400 });
    if (!checkRateLimit(sessionId)) return json({ error: "Too many messages. Please wait a moment." }, { status: 429 });

    const isNewConversation = body.action === "new_conversation";
    const previousLeadInfo = isNewConversation ? getLeadIdentity(body.leadInfo || {}) : body.leadInfo || {};
    const incomingLeadInfo = extractLeadInfo(message, previousLeadInfo);
    const conversation = await getOrCreateConversation(
      sessionId,
      conversationId,
      incomingLeadInfo,
      isNewConversation
    );
    const leadInfo = extractLeadInfo(message, {
      ...getConversationLeadInfo(conversation),
      ...incomingLeadInfo,
    });

    if (isNewConversation) {
      return json({ conversationId: conversation.id, leadInfo });
    }

    if (body.action === "save_guided_messages") {
      const guidedLeadInfo = { ...getConversationLeadInfo(conversation), ...(body.leadInfo || {}) };
      const savedMessages = await saveGuidedMessages(
        conversation,
        Array.isArray(body.messages) ? body.messages : [],
        guidedLeadInfo,
        typeof body.status === "string" ? body.status : undefined
      );

      return json({
        conversationId: conversation.id,
        leadInfo: guidedLeadInfo,
        messages: savedMessages.map(toApiMessage),
      });
    }

    if (!message) {
      return json({ conversationId: conversation.id, leadInfo });
    }

    await updateLeadDetails(conversation, leadInfo);

    const { data: pastMessages, error: pastError } = await supabase
      .from("conversation_messages")
      .select("sender, content")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true })
      .limit(18);

    if (pastError) throw pastError;

    let knowledgeContext = "";
    try {
      const result = await searchKnowledge(message);
      if (result.chunks?.length > 0) {
        knowledgeContext =
          "\n\nCOMPANY KNOWLEDGE (from website):\n" +
          result.chunks.map((chunk: any) => `[${chunk.heading || "Info"}]: ${chunk.content}`).join("\n\n");
      }
    } catch {
      knowledgeContext = "";
    }

    const contextParts = buildContextLines(leadInfo);
    const chatHistory = (pastMessages || []).map((pastMessage: any) => ({
      role: pastMessage.sender === "customer" || pastMessage.sender === "visitor" ? "user" : "assistant",
      content: pastMessage.content,
    }));

    let aiReply = "Thanks. I have recorded that. Could you share your location or preferred project type?";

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
                "\n\nCURRENT STRUCTURED PROJECT CONTEXT:\n" +
                (contextParts.length > 0 ? contextParts.join("\n") : "No structured context yet.") +
                knowledgeContext,
            },
            ...chatHistory,
            { role: "user", content: message },
          ],
          max_tokens: 500,
          temperature: 0.65,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        aiReply = data.choices?.[0]?.message?.content || aiReply;
      } else {
        console.error("OpenCode API error:", await response.text());
      }
    }

    aiReply = preventUnperformedActionClaim(message, aiReply, leadInfo);

    const { data: savedMessages, error: saveError } = await supabase
      .from("conversation_messages")
      .insert([
        { conversation_id: conversation.id, sender: "customer", content: message, metadata: { leadInfo } },
        { conversation_id: conversation.id, sender: "ai", content: aiReply, metadata: { leadInfo } },
      ])
      .select("id, conversation_id, sender, content, metadata, created_at");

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

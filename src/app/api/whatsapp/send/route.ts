import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const WHATSAPP_API_URL = process.env.WHATSAPP_API_URL;
const WHATSAPP_API_TOKEN = process.env.WHATSAPP_API_TOKEN;

export async function POST(request: NextRequest) {
  try {
    const { leadId, brochureId, message } = await request.json();

    if (!leadId || !brochureId) {
      return NextResponse.json({ error: "leadId and brochureId required" }, { status: 400 });
    }

    const { data: lead } = await supabase
      .from("leads")
      .select("phone, name")
      .eq("id", leadId)
      .single();

    if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

    const { data: brochure } = await supabase
      .from("brochures")
      .select("*")
      .eq("id", brochureId)
      .single();

    if (!brochure) return NextResponse.json({ error: "Brochure not found" }, { status: 404 });

    const text = message || `Hi ${lead.name || "there"},\n\nHere is the ${brochure.title} from Casamelia International:\n${brochure.file_url}\n\nFor any queries, reply to this message or call us.`;

    await supabase.from("activity_logs").insert({
      lead_id: leadId,
      action: "brochure_sent",
      details: { brochure_id: brochureId, title: brochure.title, channel: "whatsapp" },
    });

    if (WHATSAPP_API_URL && WHATSAPP_API_TOKEN) {
      const response = await fetch(WHATSAPP_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${WHATSAPP_API_TOKEN}`,
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: lead.phone,
          type: "text",
          text: { body: text },
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error("WhatsApp API error:", errText);
        return NextResponse.json({ error: "WhatsApp send failed", warning: true, sent: false });
      }
    }

    return NextResponse.json({
      sent: true,
      message: `Brochure "${brochure.title}" sent to ${lead.phone}`,
    });
  } catch (error) {
    console.error("WhatsApp send error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

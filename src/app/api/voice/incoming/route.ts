import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;

const IVR_MENU = `Welcome to Casamelia International, Bangalore's premium German-inspired interior design studio.

Press 1 for new project inquiries.
Press 2 if you're an existing client.
Press 3 to speak with our design team.
Press 4 for directions to our factory in Bidadi.
Or stay on the line to be connected to our team.`;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const callerNumber = formData.get("From") as string || formData.get("Caller") as string;
    const callSid = formData.get("CallSid") as string;

    let leadId: string | null = null;

    const { data: existingLead } = await supabase
      .from("leads")
      .select("id, name")
      .eq("phone", callerNumber)
      .single();

    if (existingLead) {
      leadId = existingLead.id;
    }

    const { data: call } = await supabase
      .from("voice_calls")
      .insert({
        caller_number: callerNumber,
        status: "ivr",
        call_sid: callSid,
        direction: "inbound",
        metadata: existingLead ? { lead_name: existingLead.name } : {},
      })
      .select("id")
      .single();

    const isVoice = request.headers.get("content-type")?.includes("x-www-form-urlencoded");

    if (isVoice || process.env.NODE_ENV === "development") {
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-IN">${escapeXml(IVR_MENU)}</Say>
  <Gather action="${process.env.NEXT_PUBLIC_APP_URL}/api/voice/gather" method="POST" numDigits="1" timeout="10">
    <Say voice="alice" language="en-IN">Please press a key now.</Say>
  </Gather>
  <Say voice="alice" language="en-IN">We did not receive your selection. Please hold while we connect you.</Say>
  <Dial>${process.env.TWILIO_FORWARD_NUMBER || "+919999999999"}</Dial>
</Response>`;

      return new NextResponse(twiml, {
        headers: { "Content-Type": "text/xml" },
      });
    }

    return NextResponse.json({ callId: call?.id, message: "Call logged" });
  } catch (error) {
    console.error("Voice incoming error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

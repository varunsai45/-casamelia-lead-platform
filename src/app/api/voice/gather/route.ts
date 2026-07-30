import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const ACTIONS: Record<string, { say: string; dial?: string }> = {
  "1": {
    say: "You have selected new project inquiry. One moment while I connect you to our sales team.",
    dial: process.env.TWILIO_SALES_NUMBER || process.env.TWILIO_FORWARD_NUMBER,
  },
  "2": {
    say: "You have selected existing client. One moment while I connect you to our support team.",
    dial: process.env.TWILIO_SUPPORT_NUMBER || process.env.TWILIO_FORWARD_NUMBER,
  },
  "3": {
    say: "You have selected design team. One moment please.",
    dial: process.env.TWILIO_DESIGN_NUMBER || process.env.TWILIO_FORWARD_NUMBER,
  },
  "4": {
    say: "Our factory is located in Bidadi, Bangalore. We will send the address to your phone. You can also visit our website at casameliainternational.com for directions. Thank you for calling Casamelia International.",
  },
};

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const digits = formData.get("Digits") as string;
    const callerNumber = formData.get("From") as string;
    const callSid = formData.get("CallSid") as string;

    await supabase
      .from("voice_calls")
      .update({
        ivr_path: [digits],
        status: digits === "4" ? "completed" : "queued",
      })
      .eq("call_sid", callSid);

    const action = ACTIONS[digits];

    if (!action) {
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-IN">Sorry, I did not understand that selection.</Say>
  <Redirect>${process.env.NEXT_PUBLIC_APP_URL}/api/voice/incoming</Redirect>
</Response>`;
      return new NextResponse(twiml, { headers: { "Content-Type": "text/xml" } });
    }

    if (action.dial) {
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-IN">${escapeXml(action.say)}</Say>
  <Dial callerId="${process.env.TWILIO_PHONE_NUMBER || ""}">
    ${escapeXml(action.dial)}
  </Dial>
</Response>`;
      return new NextResponse(twiml, { headers: { "Content-Type": "text/xml" } });
    }

    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-IN">${escapeXml(action.say)}</Say>
  <Hangup />
</Response>`;
    return new NextResponse(twiml, { headers: { "Content-Type": "text/xml" } });
  } catch (error) {
    console.error("Voice gather error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface ScoreFactors {
  budget: number;
  timeline: number;
  phone_verified: number;
  floor_plan_uploaded: number;
  builder_known: number;
  style_known: number;
  location: number;
  project_stage: number;
  conversation_quality: number;
  document_completeness: number;
}

function calculateScore(
  lead: Record<string, unknown>,
  project: Record<string, unknown> | null,
  documents: { category: string }[],
  messageCount: number
): { score: number; factors: ScoreFactors } {
  const factors: ScoreFactors = {
    budget: 0,
    timeline: 0,
    phone_verified: 0,
    floor_plan_uploaded: 0,
    builder_known: 0,
    style_known: 0,
    location: 0,
    project_stage: 0,
    conversation_quality: 0,
    document_completeness: 0,
  };

  // Budget (0-20 points)
  if (project?.budget) {
    const budgetScores: Record<string, number> = {
      "10Cr_plus": 20,
      "3Cr_10Cr": 18,
      "1Cr_3Cr": 15,
      "50L_1Cr": 12,
      "10L_50L": 8,
    };
    factors.budget = budgetScores[project.budget as string] || 0;
  }

  // Timeline (0-15 points)
  if (project?.timeline_months) {
    const months = project.timeline_months as number;
    if (months <= 2) factors.timeline = 15;
    else if (months <= 4) factors.timeline = 12;
    else if (months <= 6) factors.timeline = 8;
    else factors.timeline = 5;
  }

  // Phone verified (5 points)
  if (lead.phone) factors.phone_verified = 5;

  // Floor plan uploaded (15 points)
  const hasFloorPlan = documents.some((d) => d.category === "floor_plan");
  if (hasFloorPlan) factors.floor_plan_uploaded = 15;

  // Builder known (10 points)
  if (project?.builder) factors.builder_known = 10;

  // Style known (10 points)
  if (project?.style_preference) factors.style_known = 10;

  // Location (5 points)
  if (project?.location || lead.city) factors.location = 5;

  // Project stage (10 points)
  const statusScores: Record<string, number> = {
    new: 2,
    ai_qualification: 5,
    qualified: 8,
    consultation_scheduled: 10,
    quotation: 10,
    won: 10,
    lost: 0,
  };
  factors.project_stage = statusScores[lead.status as string] || 0;

  // Conversation quality (5 points - based on message count)
  if (messageCount >= 10) factors.conversation_quality = 5;
  else if (messageCount >= 5) factors.conversation_quality = 3;
  else if (messageCount >= 1) factors.conversation_quality = 1;

  // Document completeness (5 points)
  const docCount = documents.length;
  if (docCount >= 3) factors.document_completeness = 5;
  else if (docCount >= 2) factors.document_completeness = 3;
  else if (docCount >= 1) factors.document_completeness = 1;

  const score = Object.values(factors).reduce((sum, val) => sum + val, 0);

  return { score: Math.min(score, 100), factors };
}

export async function POST(request: NextRequest) {
  try {
    const { leadId } = await request.json();

    // Fetch lead data
    const { data: lead } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .single();

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Fetch project data
    const { data: project } = await supabase
      .from("lead_projects")
      .select("*")
      .eq("lead_id", leadId)
      .single();

    // Fetch documents
    const { data: documents } = await supabase
      .from("lead_documents")
      .select("category")
      .eq("lead_id", leadId);

    // Count conversation messages
    const { count: messageCount } = await supabase
      .from("conversation_messages")
      .select("*", { count: "exact", head: true })
      .eq("conversation_id", "");

    // Get actual message count from conversations
    const { data: conversations } = await supabase
      .from("conversations")
      .select("id")
      .eq("lead_id", leadId);

    let totalMessages = 0;
    if (conversations) {
      for (const conv of conversations) {
        const { count } = await supabase
          .from("conversation_messages")
          .select("*", { count: "exact", head: true })
          .eq("conversation_id", conv.id);
        totalMessages += count || 0;
      }
    }

    const { score, factors } = calculateScore(
      lead,
      project,
      documents || [],
      totalMessages
    );

    // Save score
    await supabase.from("lead_scores").insert({
      lead_id: leadId,
      score,
      factors,
    });

    // Update lead score
    await supabase
      .from("leads")
      .update({ score, updated_at: new Date().toISOString() })
      .eq("id", leadId);

    // Auto-qualify if score >= 60
    if (score >= 60 && lead.status === "ai_qualification") {
      await supabase
        .from("leads")
        .update({ status: "qualified", updated_at: new Date().toISOString() })
        .eq("id", leadId);

      await supabase.from("activity_logs").insert({
        lead_id: leadId,
        action: "auto_qualified",
        details: { score, factors },
      });
    }

    return NextResponse.json({ score, factors });
  } catch (error) {
    console.error("Score API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

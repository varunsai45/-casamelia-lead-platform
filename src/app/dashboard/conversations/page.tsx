"use client";

import { useEffect, useMemo, useState } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Search,
  MessageSquare,
  Phone,
  Mail,
  Home,
  IndianRupee,
  Clock,
  User,
  Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ConversationMessage = {
  id: string;
  conversation_id: string;
  sender: "ai" | "customer" | "agent" | "visitor" | "assistant" | "admin";
  content: string;
  metadata?: {
    leadInfo?: {
      timeline?: string;
      name?: string;
      phone?: string;
      email?: string;
      property_type?: string;
      location?: string;
      budget?: string;
      requirements?: string;
    };
  } | null;
  created_at: string;
};

type Conversation = {
  id: string;
  lead_id?: string | null;
  channel?: string | null;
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
    name?: string | null;
    phone?: string | null;
    email?: string | null;
    city?: string | null;
    status?: string | null;
    lead_projects?: {
      property_type?: string | null;
      location?: string | null;
      budget?: string | null;
      timeline_months?: number | null;
      requirements?: string | null;
    }[] | {
      property_type?: string | null;
      location?: string | null;
      budget?: string | null;
      timeline_months?: number | null;
      requirements?: string | null;
    } | null;
  } | null;
  conversation_messages?: ConversationMessage[];
};

const senderLabels: Record<ConversationMessage["sender"], string> = {
  ai: "Assistant",
  assistant: "Assistant",
  customer: "Visitor",
  visitor: "Visitor",
  agent: "Admin",
  admin: "Admin",
};

export default function ConversationsPage() {
  const supabase = createSupabaseClient();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchConversations();
  }, []);

  const fetchConversations = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("conversations")
      .select(`
        id,
        lead_id,
        channel,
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
        updated_at,
        leads (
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
        ),
        conversation_messages (
          id,
          conversation_id,
          sender,
          content,
          metadata,
          created_at
        )
      `)
      .order("created_at", { ascending: false });

    const rows = ((data || []) as Conversation[]).map((conversation) => ({
      ...conversation,
      conversation_messages: [...(conversation.conversation_messages || [])].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      ),
    }));

    setConversations(rows);
    setSelectedId((current) => current || rows[0]?.id || null);
    setLoading(false);
  };

  const filteredConversations = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return conversations;

    return conversations.filter((conversation) => {
      const lastMessage = getLastMessage(conversation)?.content || "";
      const details = getConversationDetails(conversation);
      return [
        conversation.id,
        details.name,
        details.phone,
        details.email,
        details.propertyType,
        details.location,
        details.budget,
        details.timeline,
        details.status,
        lastMessage,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [conversations, searchQuery]);

  const selectedConversation =
    filteredConversations.find((conversation) => conversation.id === selectedId) ||
    filteredConversations[0] ||
    null;

  useEffect(() => {
    if (selectedConversation && selectedConversation.id !== selectedId) {
      setSelectedId(selectedConversation.id);
    }
  }, [selectedConversation, selectedId]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted-foreground">Loading conversations...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl font-bold">
            Conversations
          </h1>
          <p className="text-muted-foreground">
            {filteredConversations.length} saved website conversation
            {filteredConversations.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button variant="outline" onClick={fetchConversations}>
          Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by name, phone, email, budget, timeline, status, or last message..."
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(380px,0.8fr)]">
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px]">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="p-3 text-left text-sm font-medium">Conversation ID</th>
                    <th className="p-3 text-left text-sm font-medium">Visitor</th>
                    <th className="p-3 text-left text-sm font-medium">Phone</th>
                    <th className="p-3 text-left text-sm font-medium">Email</th>
                    <th className="p-3 text-left text-sm font-medium">Project Type</th>
                    <th className="p-3 text-left text-sm font-medium">Budget</th>
                    <th className="p-3 text-left text-sm font-medium">Last Message</th>
                    <th className="p-3 text-left text-sm font-medium">Created</th>
                    <th className="p-3 text-left text-sm font-medium">Last Activity</th>
                    <th className="p-3 text-left text-sm font-medium">Timeline</th>
                    <th className="p-3 text-left text-sm font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredConversations.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-10 text-center text-muted-foreground">
                        No conversations found
                      </td>
                    </tr>
                  ) : (
                    filteredConversations.map((conversation) => {
                      const lastMessage = getLastMessage(conversation);
                      const isSelected = selectedConversation?.id === conversation.id;
                      const details = getConversationDetails(conversation);

                      return (
                        <tr
                          key={conversation.id}
                          className={cn(
                            "cursor-pointer border-b transition-colors hover:bg-muted/50",
                            isSelected && "bg-muted"
                          )}
                          onClick={() => setSelectedId(conversation.id)}
                        >
                          <td className="p-3">
                            <span className="font-mono text-xs">{conversation.id.slice(0, 8)}</span>
                          </td>
                          <td className="p-3 text-sm">
                            {details.name || "Website Visitor"}
                          </td>
                          <td className="p-3 text-sm">{details.phone || "-"}</td>
                          <td className="p-3 text-sm">{details.email || "-"}</td>
                          <td className="p-3 text-sm">{formatProperty(details.propertyType)}</td>
                          <td className="p-3 text-sm">{formatBudget(details.budget)}</td>
                          <td className="max-w-[220px] truncate p-3 text-sm text-muted-foreground">
                            {lastMessage?.content || "-"}
                          </td>
                          <td className="p-3 text-sm text-muted-foreground">
                            {formatDate(conversation.created_at)}
                          </td>
                          <td className="p-3 text-sm text-muted-foreground">
                            {formatDate(conversation.updated_at || lastMessage?.created_at || conversation.created_at)}
                          </td>
                          <td className="p-3 text-sm">{details.timeline || "-"}</td>
                          <td className="p-3">
                            <Badge variant="secondary" className="capitalize">
                              {details.status || "open"}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:sticky xl:top-20 xl:self-start">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 text-lg">
              <MessageSquare className="h-5 w-5 text-[#C5A572]" />
              Chat Detail
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {selectedConversation ? (
              <div className="flex max-h-[760px] flex-col">
                <div className="space-y-3 border-b p-4">
                  {(() => {
                    const details = getConversationDetails(selectedConversation);

                    return (
                      <>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium">
                        {details.name || "Website Visitor"}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {selectedConversation.id}
                      </p>
                    </div>
                    <Badge variant="outline" className="capitalize">
                      {details.status || "open"}
                    </Badge>
                  </div>
                  <div className="grid gap-2 text-sm sm:grid-cols-2">
                    <DetailItem icon={<Phone className="h-3.5 w-3.5" />} value={details.phone} />
                    <DetailItem icon={<Mail className="h-3.5 w-3.5" />} value={details.email} />
                    <DetailItem icon={<Home className="h-3.5 w-3.5" />} value={formatProperty(details.propertyType)} />
                    <DetailItem icon={<IndianRupee className="h-3.5 w-3.5" />} value={formatBudget(details.budget)} />
                    <DetailItem icon={<Clock className="h-3.5 w-3.5" />} value={formatDate(selectedConversation.updated_at || getLastMessage(selectedConversation)?.created_at || selectedConversation.created_at)} />
                    <DetailItem icon={<Clock className="h-3.5 w-3.5" />} value={details.timeline} />
                  </div>
                  {details.requirements && (
                    <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                      {details.requirements}
                    </p>
                  )}
                      </>
                    );
                  })()}
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                  {(selectedConversation.conversation_messages || []).length === 0 ? (
                    <div className="py-10 text-center text-sm text-muted-foreground">
                      No messages saved yet
                    </div>
                  ) : (
                    selectedConversation.conversation_messages?.map((message) => (
                      <MessageBubble key={message.id} message={message} />
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-muted-foreground">
                Select a conversation to view its messages
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: ConversationMessage }) {
  const isVisitor = message.sender === "visitor" || message.sender === "customer";

  return (
    <div className={cn("flex gap-3", isVisitor ? "justify-end" : "justify-start")}>
      {!isVisitor && (
        <Avatar className="mt-1 h-8 w-8">
          <AvatarFallback className="bg-[#C5A572] text-white">
            <Bot className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
      )}
      <div
        className={cn(
          "max-w-[78%] rounded-lg px-4 py-2 text-sm",
          isVisitor ? "rounded-br-sm bg-[#C5A572] text-white" : "rounded-bl-sm bg-muted"
        )}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>
        <p className={cn("mt-1 text-[10px]", isVisitor ? "text-white/70" : "text-muted-foreground")}>
          {senderLabels[message.sender]} · {formatTime(message.created_at)}
        </p>
      </div>
      {isVisitor && (
        <Avatar className="mt-1 h-8 w-8">
          <AvatarFallback className="bg-gray-200 text-gray-600">
            <User className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
      )}
    </div>
  );
}

function DetailItem({ icon, value }: { icon: React.ReactNode; value?: string | null }) {
  return (
    <div className="flex items-center gap-2 text-muted-foreground">
      {icon}
      <span>{value || "-"}</span>
    </div>
  );
}

function getLastMessage(conversation: Conversation) {
  const messages = conversation.conversation_messages || [];
  return messages[messages.length - 1];
}

function getConversationDetails(conversation: Conversation) {
  const projectRelation = conversation.leads?.lead_projects;
  const project = (Array.isArray(projectRelation) ? projectRelation[0] : projectRelation) || {};
  const metadataLeadInfo = getLatestMetadataLeadInfo(conversation);

  return {
    name: conversation.lead_name || metadataLeadInfo.name || conversation.leads?.name || "",
    phone: conversation.lead_phone || metadataLeadInfo.phone || conversation.leads?.phone || "",
    email: conversation.lead_email || metadataLeadInfo.email || conversation.leads?.email || "",
    propertyType: conversation.property_type || metadataLeadInfo.property_type || project.property_type || "",
    location: conversation.location || metadataLeadInfo.location || project.location || conversation.leads?.city || "",
    budget: conversation.budget || metadataLeadInfo.budget || project.budget || "",
    requirements: conversation.requirements || metadataLeadInfo.requirements || project.requirements || "",
    timeline: metadataLeadInfo.timeline || formatTimelineMonths(project.timeline_months),
    status: conversation.status || conversation.leads?.status || "open",
  };
}

function getLatestMetadataLeadInfo(conversation: Conversation) {
  const messages = conversation.conversation_messages || [];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const leadInfo = messages[index]?.metadata?.leadInfo;
    if (leadInfo) return leadInfo;
  }
  return {};
}

function formatTimelineMonths(value?: number | null) {
  if (!value) return "";
  if (value <= 3) return "Within 3 months";
  if (value <= 6) return "3 - 6 months";
  if (value <= 12) return "6 - 12 months";
  return "After 12 months";
}

function formatProperty(value?: string | null) {
  if (!value) return "-";
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatBudget(value?: string | null) {
  const labels: Record<string, string> = {
    "10L_50L": "₹10L - ₹50L",
    "50L_1Cr": "₹50L - ₹1Cr",
    "1Cr_3Cr": "₹1Cr - ₹3Cr",
    "3Cr_10Cr": "₹3Cr - ₹10Cr",
    "10Cr_plus": "₹10Cr+",
  };

  if (!value) return "-";
  return labels[value] || value;
}

function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value: string) {
  return new Date(value).toLocaleString([], {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

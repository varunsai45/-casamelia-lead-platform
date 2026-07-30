"use client";

import { useEffect, useState } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  Plus,
  Filter,
  Phone,
  Mail,
  MapPin,
  IndianRupee,
  Star,
  Clock,
} from "lucide-react";
import Link from "next/link";
import {
  STATUS_LABELS,
  SOURCE_LABELS,
  BUDGET_LABELS,
  PROPERTY_TYPE_LABELS,
  type Lead,
  type LeadStatus,
} from "@/lib/types";

const KANBAN_COLUMNS: { status: LeadStatus; label: string; color: string }[] = [
  { status: "new", label: "New", color: "border-blue-500" },
  { status: "ai_qualification", label: "AI Qualification", color: "border-yellow-500" },
  { status: "qualified", label: "Qualified", color: "border-green-500" },
  { status: "consultation_scheduled", label: "Consultation", color: "border-purple-500" },
  { status: "quotation", label: "Quotation", color: "border-orange-500" },
  { status: "won", label: "Won", color: "border-emerald-500" },
  { status: "lost", label: "Lost", color: "border-red-500" },
];

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSource, setFilterSource] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const supabase = createSupabaseClient();

  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    const { data } = await supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false });

    if (data) setLeads(data);
    setLoading(false);
  };

  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      lead.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.phone.includes(searchQuery) ||
      lead.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSource = filterSource === "all" || lead.source === filterSource;
    const matchesStatus = filterStatus === "all" || lead.status === filterStatus;
    return matchesSearch && matchesSource && matchesStatus;
  });

  const leadsByStatus = KANBAN_COLUMNS.map((col) => ({
    ...col,
    leads: filteredLeads.filter((l) => l.status === col.status),
  }));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading leads...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[family-name:var(--font-playfair)]">
            Lead Inbox
          </h1>
          <p className="text-muted-foreground">
            {filteredLeads.length} lead{filteredLeads.length !== 1 ? "s" : ""} found
          </p>
        </div>
        <Link href="/dashboard/leads/new">
          <Button className="bg-[#C5A572] hover:bg-[#A88B5A] text-white">
            <Plus className="mr-2 h-4 w-4" />
            New Lead
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterSource} onValueChange={(value) => setFilterSource(value ?? "all")}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="All Sources" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                {Object.entries(SOURCE_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value ?? "all")}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {Object.entries(STATUS_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Button
                variant={viewMode === "kanban" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("kanban")}
              >
                Board
              </Button>
              <Button
                variant={viewMode === "list" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("list")}
              >
                List
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Kanban View */}
      {viewMode === "kanban" ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {leadsByStatus.map((col) => (
            <div key={col.status} className="flex-shrink-0 w-72">
              <div className={`border-t-2 ${col.color} rounded-lg`}>
                <div className="p-3 border-b">
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium text-sm">{col.label}</h3>
                    <Badge variant="secondary" className="text-xs">
                      {col.leads.length}
                    </Badge>
                  </div>
                </div>
                <div className="p-2 space-y-2 max-h-[600px] overflow-y-auto">
                  {col.leads.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">
                      No leads
                    </p>
                  ) : (
                    col.leads.map((lead) => (
                      <Link key={lead.id} href={`/dashboard/leads/${lead.id}`}>
                        <Card className="hover:shadow-md transition-shadow cursor-pointer">
                          <CardContent className="p-3">
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full bg-[#C5A572]/10 flex items-center justify-center">
                                  <span className="text-xs font-medium text-[#C5A572]">
                                    {lead.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                                  </span>
                                </div>
                                <div>
                                  <p className="font-medium text-sm">{lead.name}</p>
                                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Phone className="h-3 w-3" />
                                    {lead.phone}
                                  </p>
                                </div>
                              </div>
                              {lead.score > 0 && (
                                <div className="flex items-center gap-1">
                                  <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                                  <span className="text-xs font-medium">{lead.score}</span>
                                </div>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              <Badge variant="outline" className="text-[10px]">
                                {SOURCE_LABELS[lead.source]}
                              </Badge>
                              {lead.city && (
                                <Badge variant="outline" className="text-[10px]">
                                  <MapPin className="h-2 w-2 mr-1" />
                                  {lead.city}
                                </Badge>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* List View */
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left p-3 text-sm font-medium">Name</th>
                    <th className="text-left p-3 text-sm font-medium">Phone</th>
                    <th className="text-left p-3 text-sm font-medium">Source</th>
                    <th className="text-left p-3 text-sm font-medium">Status</th>
                    <th className="text-left p-3 text-sm font-medium">Score</th>
                    <th className="text-left p-3 text-sm font-medium">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLeads.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-muted-foreground">
                        No leads found
                      </td>
                    </tr>
                  ) : (
                    filteredLeads.map((lead) => (
                      <tr
                        key={lead.id}
                        className="border-b hover:bg-muted/50 cursor-pointer"
                        onClick={() => {
                          window.location.href = `/dashboard/leads/${lead.id}`;
                        }}
                      >
                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#C5A572]/10 flex items-center justify-center">
                              <span className="text-xs font-medium text-[#C5A572]">
                                {lead.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                              </span>
                            </div>
                            <div>
                              <p className="font-medium text-sm">{lead.name}</p>
                              <p className="text-xs text-muted-foreground">{lead.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-sm">{lead.phone}</td>
                        <td className="p-3">
                          <Badge variant="outline" className="text-xs">
                            {SOURCE_LABELS[lead.source]}
                          </Badge>
                        </td>
                        <td className="p-3">
                          <Badge className={`text-xs ${getStatusColor(lead.status)}`}>
                            {STATUS_LABELS[lead.status]}
                          </Badge>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1">
                            <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                            <span className="text-sm font-medium">{lead.score}</span>
                          </div>
                        </td>
                        <td className="p-3 text-sm text-muted-foreground">
                          {new Date(lead.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    new: "bg-blue-100 text-blue-800",
    ai_qualification: "bg-yellow-100 text-yellow-800",
    qualified: "bg-green-100 text-green-800",
    consultation_scheduled: "bg-purple-100 text-purple-800",
    quotation: "bg-orange-100 text-orange-800",
    won: "bg-emerald-100 text-emerald-800",
    lost: "bg-red-100 text-red-800",
  };
  return colors[status] || "bg-gray-100 text-gray-800";
}

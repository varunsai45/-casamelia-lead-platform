"use client";

import { useEffect, useState } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  CheckCircle,
  Calendar,
  Trophy,
  XCircle,
  IndianRupee,
  Clock,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import Link from "next/link";
import { STATUS_LABELS, SOURCE_LABELS } from "@/lib/types";
import type { Lead } from "@/lib/types";

interface Stats {
  totalLeads: number;
  qualifiedLeads: number;
  consultations: number;
  won: number;
  lost: number;
  recentLeads: Lead[];
  sourceBreakdown: { source: string; count: number }[];
  statusBreakdown: { status: string; count: number }[];
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats>({
    totalLeads: 0,
    qualifiedLeads: 0,
    consultations: 0,
    won: 0,
    lost: 0,
    recentLeads: [],
    sourceBreakdown: [],
    statusBreakdown: [],
  });
  const [loading, setLoading] = useState(true);
  const supabase = createSupabaseClient();

  useEffect(() => {
    const fetchStats = async () => {
      const { data: leads } = await supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false });

      if (leads) {
        const totalLeads = leads.length;
        const qualifiedLeads = leads.filter(
          (l) => l.status === "qualified" || l.status === "consultation_scheduled" || l.status === "quotation"
        ).length;
        const consultations = leads.filter(
          (l) => l.status === "consultation_scheduled"
        ).length;
        const won = leads.filter((l) => l.status === "won").length;
        const lost = leads.filter((l) => l.status === "lost").length;

        const sourceMap = new Map<string, number>();
        leads.forEach((l) => {
          sourceMap.set(l.source, (sourceMap.get(l.source) || 0) + 1);
        });
        const sourceBreakdown = Array.from(sourceMap.entries())
          .map(([source, count]) => ({ source, count }))
          .sort((a, b) => b.count - a.count);

        const statusMap = new Map<string, number>();
        leads.forEach((l) => {
          statusMap.set(l.status, (statusMap.get(l.status) || 0) + 1);
        });
        const statusBreakdown = Array.from(statusMap.entries())
          .map(([status, count]) => ({ status, count }))
          .sort((a, b) => b.count - a.count);

        setStats({
          totalLeads,
          qualifiedLeads,
          consultations,
          won,
          lost,
          recentLeads: leads.slice(0, 5),
          sourceBreakdown,
          statusBreakdown,
        });
      }
      setLoading(false);
    };

    fetchStats();
  }, [supabase]);

  const kpiCards = [
    {
      title: "Total Leads",
      value: stats.totalLeads,
      icon: Users,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "Qualified",
      value: stats.qualifiedLeads,
      icon: CheckCircle,
      color: "text-green-600",
      bgColor: "bg-green-50",
    },
    {
      title: "Consultations",
      value: stats.consultations,
      icon: Calendar,
      color: "text-purple-600",
      bgColor: "bg-purple-50",
    },
    {
      title: "Won",
      value: stats.won,
      icon: Trophy,
      color: "text-emerald-600",
      bgColor: "bg-emerald-50",
    },
    {
      title: "Lost",
      value: stats.lost,
      icon: XCircle,
      color: "text-red-600",
      bgColor: "bg-red-50",
    },
  ];

  const conversionRate = stats.totalLeads > 0
    ? ((stats.won / stats.totalLeads) * 100).toFixed(1)
    : "0";

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[family-name:var(--font-playfair)]">
            Dashboard
          </h1>
          <p className="text-muted-foreground">
            Welcome back. Here&apos;s your lead pipeline overview.
          </p>
        </div>
        <Link href="/dashboard/leads/new">
          <Button className="bg-[#C5A572] hover:bg-[#A88B5A] text-white">
            <Users className="mr-2 h-4 w-4" />
            New Lead
          </Button>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((kpi) => (
          <Card key={kpi.title}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{kpi.title}</p>
                  <p className="text-2xl font-bold">{kpi.value}</p>
                </div>
                <div className={`p-2 rounded-lg ${kpi.bgColor}`}>
                  <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Conversion Rate */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Conversion Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="text-4xl font-bold text-[#C5A572]">
                {conversionRate}%
              </div>
              <div className="flex items-center text-green-600">
                <ArrowUpRight className="h-4 w-4 mr-1" />
                <span className="text-sm">Win Rate</span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              {stats.won} won out of {stats.totalLeads} total leads
            </p>
          </CardContent>
        </Card>

        {/* Top Sources */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top Sources</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {stats.sourceBreakdown.slice(0, 5).map((item) => (
                <div key={item.source} className="flex items-center justify-between">
                  <span className="text-sm">
                    {SOURCE_LABELS[item.source as keyof typeof SOURCE_LABELS] || item.source}
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#C5A572] rounded-full"
                        style={{
                          width: `${(item.count / stats.totalLeads) * 100}%`,
                        }}
                      />
                    </div>
                    <span className="text-sm font-medium w-8 text-right">
                      {item.count}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Leads */}
        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Recent Leads</CardTitle>
            <Link
              href="/dashboard/leads"
              className="text-sm text-[#C5A572] hover:underline"
            >
              View all →
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {stats.recentLeads.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No leads yet. Create your first lead to get started.
                </p>
              ) : (
                stats.recentLeads.map((lead) => (
                  <Link
                    key={lead.id}
                    href={`/dashboard/leads/${lead.id}`}
                    className="flex items-center justify-between p-3 rounded-lg hover:bg-muted transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#C5A572]/10 flex items-center justify-center">
                        <span className="text-sm font-medium text-[#C5A572]">
                          {lead.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-sm">{lead.name}</p>
                        <p className="text-xs text-muted-foreground">{lead.phone}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="secondary" className="text-xs">
                        {SOURCE_LABELS[lead.source]}
                      </Badge>
                      <Badge className={`text-xs ${getStatusColor(lead.status)}`}>
                        {STATUS_LABELS[lead.status]}
                      </Badge>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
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

function Button({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { className?: string }) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

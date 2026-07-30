"use client";

import { useEffect, useState } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, Clock, MapPin, User, Plus } from "lucide-react";
import Link from "next/link";
import type { Consultation, Lead } from "@/lib/types";

interface ConsultationWithLead extends Consultation {
  leads?: Lead;
}

export default function ConsultationsPage() {
  const [consultations, setConsultations] = useState<ConsultationWithLead[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createSupabaseClient();

  useEffect(() => {
    const fetchConsultations = async () => {
      const { data } = await supabase
        .from("consultations")
        .select("*, leads(*)")
        .order("scheduled_at", { ascending: true });

      if (data) setConsultations(data);
      setLoading(false);
    };

    fetchConsultations();
  }, [supabase]);

  const upcoming = consultations.filter(
    (c) => c.status === "confirmed" && new Date(c.scheduled_at) >= new Date()
  );
  const pending = consultations.filter((c) => c.status === "pending");
  const completed = consultations.filter((c) => c.status === "completed");

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading consultations...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[family-name:var(--font-playfair)]">
            Consultations
          </h1>
          <p className="text-muted-foreground">
            Manage your design consultations
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Upcoming</p>
                <p className="text-2xl font-bold">{upcoming.length}</p>
              </div>
              <div className="p-2 rounded-lg bg-purple-50">
                <Calendar className="h-5 w-5 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold">{pending.length}</p>
              </div>
              <div className="p-2 rounded-lg bg-yellow-50">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Completed</p>
                <p className="text-2xl font-bold">{completed.length}</p>
              </div>
              <div className="p-2 rounded-lg bg-green-50">
                <Calendar className="h-5 w-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Consultations */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Upcoming Consultations</CardTitle>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No upcoming consultations</p>
              <p className="text-sm text-muted-foreground mt-1">
                Book a consultation from a qualified lead
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {upcoming.map((consultation) => (
                <Link
                  key={consultation.id}
                  href={`/dashboard/leads/${consultation.lead_id}`}
                >
                  <div className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-[#C5A572]/10 flex items-center justify-center">
                        <User className="h-6 w-6 text-[#C5A572]" />
                      </div>
                      <div>
                        <p className="font-medium">
                          {consultation.leads?.name || "Unknown Lead"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {consultation.leads?.phone}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">
                        {new Date(consultation.scheduled_at).toLocaleDateString("en-IN", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(consultation.scheduled_at).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <Badge className="bg-purple-100 text-purple-800">
                      {consultation.meeting_type.replace("_", " ")}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Consultations */}
      {pending.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pending Confirmation</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {pending.map((consultation) => (
                <div
                  key={consultation.id}
                  className="flex items-center justify-between p-4 rounded-lg border"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-yellow-50 flex items-center justify-center">
                      <Clock className="h-6 w-6 text-yellow-600" />
                    </div>
                    <div>
                      <p className="font-medium">
                        {consultation.leads?.name || "Unknown Lead"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {consultation.leads?.phone}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">
                      {new Date(consultation.scheduled_at).toLocaleDateString("en-IN")}
                    </p>
                    <Badge className="bg-yellow-100 text-yellow-800">
                      Pending
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

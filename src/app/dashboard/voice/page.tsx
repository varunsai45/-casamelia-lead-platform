"use client";

import { useEffect, useState } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing, Loader2, Play, FileText } from "lucide-react";

interface VoiceCall {
  id: string;
  caller_number: string;
  caller_name: string | null;
  status: string;
  duration: number;
  ivr_path: string[];
  recording_url: string | null;
  transcription: string | null;
  ai_summary: string | null;
  direction: string;
  lead_name: string | null;
  lead_city: string | null;
  created_at: string;
}

const STATUS_STYLES: Record<string, string> = {
  incoming: "bg-yellow-100 text-yellow-800",
  ivr: "bg-blue-100 text-blue-800",
  queued: "bg-purple-100 text-purple-800",
  ai_conversation: "bg-indigo-100 text-indigo-800",
  completed: "bg-green-100 text-green-800",
  missed: "bg-red-100 text-red-800",
  failed: "bg-red-100 text-red-800",
};

const STATUS_ICONS: Record<string, typeof Phone> = {
  incoming: PhoneIncoming,
  missed: PhoneMissed,
  completed: PhoneOutgoing,
};

export default function VoicePage() {
  const [calls, setCalls] = useState<VoiceCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCall, setSelectedCall] = useState<VoiceCall | null>(null);
  const supabase = createSupabaseClient();

  useEffect(() => {
    const fetchCalls = async () => {
      const res = await fetch("/api/voice/list");
      const data = await res.json();
      setCalls(data.calls || []);
      setLoading(false);
    };
    fetchCalls();
  }, []);

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const maskNumber = (num: string) => {
    if (num.length >= 10) return num.slice(0, 4) + "XXX" + num.slice(-3);
    return num;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Voice Calls</h1>
        <p className="text-muted-foreground mt-1">
          IVR system and call management — requires Twilio
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Calls</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{calls.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Missed</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-600">
              {calls.filter((c) => c.status === "missed").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Connected</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">
              {calls.filter((c) => c.status === "completed").length}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Call Log</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : calls.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Phone className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No calls yet</p>
                  <p className="text-sm mt-1">
                    Configure Twilio to receive calls
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {calls.map((call) => {
                    const StatusIcon = STATUS_ICONS[call.status] || Phone;
                    return (
                      <button
                        key={call.id}
                        onClick={() => setSelectedCall(call)}
                        className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors text-left"
                      >
                        <div className={`p-2 rounded-full ${
                          call.status === "missed" ? "bg-red-50" :
                          call.status === "completed" ? "bg-green-50" : "bg-blue-50"
                        }`}>
                          <StatusIcon className={`h-4 w-4 ${
                            call.status === "missed" ? "text-red-500" :
                            call.status === "completed" ? "text-green-500" : "text-blue-500"
                          }`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">
                            {call.lead_name || maskNumber(call.caller_number)}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {call.caller_number} · {call.duration > 0 ? formatDuration(call.duration) : "No answer"}
                          </p>
                        </div>
                        <div className="text-right">
                          <Badge className={STATUS_STYLES[call.status] || ""}>
                            {call.status}
                          </Badge>
                          <p className="text-[10px] text-muted-foreground mt-1">
                            {new Date(call.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-base">Call Details</CardTitle>
            </CardHeader>
            <CardContent>
              {selectedCall ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Number</p>
                    <p className="text-sm font-medium">{selectedCall.caller_number}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>
                    <Badge className={STATUS_STYLES[selectedCall.status]}>
                      {selectedCall.status}
                    </Badge>
                  </div>
                  {selectedCall.duration > 0 && (
                    <div>
                      <p className="text-xs text-muted-foreground">Duration</p>
                      <p className="text-sm font-medium">{formatDuration(selectedCall.duration)}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">Time</p>
                    <p className="text-sm font-medium">
                      {new Date(selectedCall.created_at).toLocaleString()}
                    </p>
                  </div>
                  {selectedCall.ivr_path && selectedCall.ivr_path.length > 0 && (
                    <div>
                      <p className="text-xs text-muted-foreground">IVR Path</p>
                      <p className="text-sm font-medium">
                        {selectedCall.ivr_path.join(" → ")}
                      </p>
                    </div>
                  )}
                  {selectedCall.transcription && (
                    <div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <FileText className="h-3 w-3" /> Transcript
                      </p>
                      <p className="text-sm mt-1 text-muted-foreground line-clamp-6">
                        {selectedCall.transcription}
                      </p>
                    </div>
                  )}
                  {selectedCall.ai_summary && (
                    <div>
                      <p className="text-xs text-muted-foreground">AI Summary</p>
                      <p className="text-sm mt-1 text-muted-foreground">
                        {selectedCall.ai_summary}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Phone className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Select a call to view details</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

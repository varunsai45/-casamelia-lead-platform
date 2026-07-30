"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { AIChat } from "@/components/leads/ai-chat";
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Building2,
  IndianRupee,
  Star,
  Sparkles,
  Calendar,
  MessageSquare,
  FileText,
  Upload,
  Clock,
  CheckCircle,
  Edit,
  Save,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import {
  STATUS_LABELS,
  SOURCE_LABELS,
  BUDGET_LABELS,
  PROPERTY_TYPE_LABELS,
  type Lead,
  type LeadProject,
  type LeadStatus,
  type ActivityLog,
  type LeadDocument,
} from "@/lib/types";

export default function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createSupabaseClient();
  const leadId = params.id as string;

  const [lead, setLead] = useState<Lead | null>(null);
  const [project, setProject] = useState<LeadProject | null>(null);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [documents, setDocuments] = useState<LeadDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [updating, setUpdating] = useState(false);

  const [editData, setEditData] = useState({
    name: "",
    phone: "",
    email: "",
    city: "",
    notes: "",
    status: "" as LeadStatus,
    property_type: "",
    builder: "",
    project_name: "",
    location: "",
    budget: "",
    style_preference: "",
    num_rooms: "",
    family_size: "",
    requirements: "",
  });

  useEffect(() => {
    fetchLeadData();
  }, [leadId]);

  const fetchLeadData = async () => {
    const { data: leadData } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .single();

    if (leadData) {
      setLead(leadData);
      setEditData({
        name: leadData.name,
        phone: leadData.phone,
        email: leadData.email || "",
        city: leadData.city || "",
        notes: leadData.notes || "",
        status: leadData.status,
        property_type: "",
        builder: "",
        project_name: "",
        location: "",
        budget: "",
        style_preference: "",
        num_rooms: "",
        family_size: "",
        requirements: "",
      });
    }

    const { data: projectData } = await supabase
      .from("lead_projects")
      .select("*")
      .eq("lead_id", leadId)
      .single();

    if (projectData) {
      setProject(projectData);
      setEditData((prev) => ({
        ...prev,
        property_type: projectData.property_type || "",
        builder: projectData.builder || "",
        project_name: projectData.project_name || "",
        location: projectData.location || "",
        budget: projectData.budget || "",
        style_preference: projectData.style_preference || "",
        num_rooms: projectData.num_rooms?.toString() || "",
        family_size: projectData.family_size?.toString() || "",
        requirements: projectData.requirements || "",
      }));
    }

    const { data: activityData } = await supabase
      .from("activity_logs")
      .select("*")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false });

    if (activityData) setActivities(activityData);

    const { data: docData } = await supabase
      .from("lead_documents")
      .select("*")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false });

    if (docData) setDocuments(docData);

    setLoading(false);
  };

  const handleUpdate = async () => {
    setUpdating(true);

    const { error: leadError } = await supabase
      .from("leads")
      .update({
        name: editData.name,
        phone: editData.phone,
        email: editData.email || null,
        city: editData.city || null,
        notes: editData.notes || null,
        status: editData.status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", leadId);

    if (leadError) {
      toast.error("Failed to update lead");
      setUpdating(false);
      return;
    }

    if (project) {
      const { error: projectError } = await supabase
        .from("lead_projects")
        .update({
          property_type: editData.property_type || null,
          builder: editData.builder || null,
          project_name: editData.project_name || null,
          location: editData.location || null,
          budget: editData.budget || null,
          style_preference: editData.style_preference || null,
          num_rooms: editData.num_rooms ? parseInt(editData.num_rooms) : null,
          family_size: editData.family_size ? parseInt(editData.family_size) : null,
          requirements: editData.requirements || null,
          updated_at: new Date().toISOString(),
        })
        .eq("lead_id", leadId);

      if (projectError) {
        toast.error("Failed to update project details");
        setUpdating(false);
        return;
      }
    }

    // Log activity
    await supabase.from("activity_logs").insert({
      lead_id: leadId,
      action: "lead_updated",
      details: { changes: editData },
    });

    toast.success("Lead updated successfully!");
    setEditing(false);
    fetchLeadData();
    setUpdating(false);
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this lead?")) return;

    const { error } = await supabase.from("leads").delete().eq("id", leadId);
    if (error) {
      toast.error("Failed to delete lead");
      return;
    }
    toast.success("Lead deleted");
    router.push("/dashboard/leads");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading lead...</div>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Lead not found</p>
        <Link href="/dashboard/leads">
          <Button variant="link">Go back to leads</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/leads">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold font-[family-name:var(--font-playfair)]">
                {lead.name}
              </h1>
              <Badge className={`${getStatusColor(lead.status)}`}>
                {STATUS_LABELS[lead.status]}
              </Badge>
            </div>
            <p className="text-muted-foreground flex items-center gap-4 mt-1">
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {lead.phone}
              </span>
              {lead.email && (
                <span className="flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  {lead.email}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                Score: {lead.score}/100
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {editing ? (
            <>
              <Button
                variant="outline"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
              <Button
                className="bg-[#C5A572] hover:bg-[#A88B5A] text-white"
                onClick={handleUpdate}
                disabled={updating}
              >
                <Save className="mr-2 h-4 w-4" />
                {updating ? "Saving..." : "Save"}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => setEditing(true)}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </Button>
              <Button
                variant="outline"
                onClick={handleDelete}
                className="text-red-600 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="project">Project</TabsTrigger>
          <TabsTrigger value="conversation">AI Chat</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Contact Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {editing ? (
                  <>
                    <div className="space-y-2">
                      <Label>Name</Label>
                      <Input
                        value={editData.name}
                        onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Phone</Label>
                      <Input
                        value={editData.phone}
                        onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input
                        value={editData.email}
                        onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>City</Label>
                      <Input
                        value={editData.city}
                        onChange={(e) => setEditData({ ...editData, city: e.target.value })}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span>{lead.phone}</span>
                    </div>
                    {lead.email && (
                      <div className="flex items-center gap-3">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <span>{lead.email}</span>
                      </div>
                    )}
                    {lead.city && (
                      <div className="flex items-center gap-3">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span>{lead.city}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">{SOURCE_LABELS[lead.source]}</Badge>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Lead Score</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className="text-5xl font-bold text-[#C5A572]">
                    {lead.score}
                  </div>
                  <div className="text-sm text-muted-foreground">/100</div>
                </div>
                <div className="mt-4 w-full h-3 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#C5A572] rounded-full transition-all"
                    style={{ width: `${lead.score}%` }}
                  />
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  {lead.score >= 80
                    ? "Hot lead - ready for consultation"
                    : lead.score >= 50
                    ? "Warm lead - needs more qualification"
                    : "Cold lead - needs nurturing"}
                </p>
                <div className="mt-4 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={async () => {
                      const res = await fetch("/api/score", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ leadId: lead.id }),
                      });
                      const data = await res.json();
                      if (data.score !== undefined) {
                        toast.success(`Score updated: ${data.score}/100`);
                        fetchLeadData();
                      }
                    }}
                  >
                    <Star className="mr-2 h-4 w-4" />
                    Re-score
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={async () => {
                      const res = await fetch("/api/summary", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ leadId: lead.id }),
                      });
                      const data = await res.json();
                      if (data.summary) {
                        toast.success("Summary generated!");
                        fetchLeadData();
                      }
                    }}
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    AI Summary
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Status Update */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Status</CardTitle>
            </CardHeader>
            <CardContent>
              {editing ? (
                <Select
                  value={editData.status}
                  onValueChange={(value) => setEditData({ ...editData, status: (value ?? "new") as LeadStatus })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(STATUS_LABELS).map(([key, label]) => (
                    <Badge
                      key={key}
                      variant={lead.status === key ? "default" : "outline"}
                      className={`cursor-pointer ${
                        lead.status === key ? getStatusColor(key) : ""
                      }`}
                      onClick={async () => {
                        await supabase
                          .from("leads")
                          .update({ status: key, updated_at: new Date().toISOString() })
                          .eq("id", leadId);
                        await supabase.from("activity_logs").insert({
                          lead_id: leadId,
                          action: "status_changed",
                          details: { from: lead.status, to: key },
                        });
                        fetchLeadData();
                      }}
                    >
                      {label}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Notes */}
          {lead.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Notes</CardTitle>
              </CardHeader>
              <CardContent>
                {editing ? (
                  <Textarea
                    value={editData.notes}
                    onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                    rows={4}
                  />
                ) : (
                  <p className="text-sm whitespace-pre-wrap">{lead.notes}</p>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Project Tab */}
        <TabsContent value="project" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Building2 className="h-5 w-5 text-[#C5A572]" />
                Project Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                {editing ? (
                  <>
                    <div className="space-y-2">
                      <Label>Property Type</Label>
                      <Select
                        value={editData.property_type}
                        onValueChange={(value) => setEditData({ ...editData, property_type: value ?? "" })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(PROPERTY_TYPE_LABELS).map(([key, label]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Builder</Label>
                      <Input
                        value={editData.builder}
                        onChange={(e) => setEditData({ ...editData, builder: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Project Name</Label>
                      <Input
                        value={editData.project_name}
                        onChange={(e) => setEditData({ ...editData, project_name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Location</Label>
                      <Input
                        value={editData.location}
                        onChange={(e) => setEditData({ ...editData, location: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Budget</Label>
                      <Select
                        value={editData.budget}
                        onValueChange={(value) => setEditData({ ...editData, budget: value ?? "" })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(BUDGET_LABELS).map(([key, label]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Style Preference</Label>
                      <Input
                        value={editData.style_preference}
                        onChange={(e) => setEditData({ ...editData, style_preference: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Number of Rooms</Label>
                      <Input
                        type="number"
                        value={editData.num_rooms}
                        onChange={(e) => setEditData({ ...editData, num_rooms: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Family Size</Label>
                      <Input
                        type="number"
                        value={editData.family_size}
                        onChange={(e) => setEditData({ ...editData, family_size: e.target.value })}
                      />
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <Label>Requirements</Label>
                      <Textarea
                        value={editData.requirements}
                        onChange={(e) => setEditData({ ...editData, requirements: e.target.value })}
                        rows={3}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <InfoItem
                      icon={<Building2 className="h-4 w-4" />}
                      label="Property Type"
                      value={project?.property_type ? PROPERTY_TYPE_LABELS[project.property_type as keyof typeof PROPERTY_TYPE_LABELS] : "Not set"}
                    />
                    <InfoItem
                      icon={<Building2 className="h-4 w-4" />}
                      label="Builder"
                      value={project?.builder || "Not set"}
                    />
                    <InfoItem
                      icon={<Building2 className="h-4 w-4" />}
                      label="Project Name"
                      value={project?.project_name || "Not set"}
                    />
                    <InfoItem
                      icon={<MapPin className="h-4 w-4" />}
                      label="Location"
                      value={project?.location || "Not set"}
                    />
                    <InfoItem
                      icon={<IndianRupee className="h-4 w-4" />}
                      label="Budget"
                      value={project?.budget ? BUDGET_LABELS[project.budget as keyof typeof BUDGET_LABELS] : "Not set"}
                    />
                    <InfoItem
                      icon={<Star className="h-4 w-4" />}
                      label="Style"
                      value={project?.style_preference || "Not set"}
                    />
                    <InfoItem
                      icon={<Building2 className="h-4 w-4" />}
                      label="Rooms"
                      value={project?.num_rooms?.toString() || "Not set"}
                    />
                    <InfoItem
                      icon={<Building2 className="h-4 w-4" />}
                      label="Family Size"
                      value={project?.family_size?.toString() || "Not set"}
                    />
                    {project?.requirements && (
                      <div className="md:col-span-2">
                        <p className="text-sm text-muted-foreground mb-1">Requirements</p>
                        <p className="text-sm whitespace-pre-wrap">{project.requirements}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Conversation Tab */}
        <TabsContent value="conversation" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MessageSquare className="h-5 w-5 text-[#C5A572]" />
                AI Conversation
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <AIChat
                leadId={lead.id}
                leadData={{
                  name: lead.name,
                  phone: lead.phone,
                  email: lead.email,
                  city: lead.city,
                }}
                projectData={{
                  property_type: project?.property_type,
                  builder: project?.builder,
                  project_name: project?.project_name,
                  location: project?.location,
                  budget: project?.budget,
                  style_preference: project?.style_preference,
                  num_rooms: project?.num_rooms,
                  family_size: project?.family_size,
                  requirements: project?.requirements,
                }}
                existingMessages={[]}
                onScoreUpdate={fetchLeadData}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Documents</CardTitle>
              <Button size="sm" className="bg-[#C5A572] hover:bg-[#A88B5A] text-white">
                <Upload className="mr-2 h-4 w-4" />
                Upload
              </Button>
            </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    No documents uploaded yet
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Upload floor plans, brochures, reference images, or PDFs
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between p-3 rounded-lg border"
                    >
                      <div className="flex items-center gap-3">
                        <FileText className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{doc.file_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {doc.category} • {(doc.file_size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm">
                        View
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Activity Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No activity yet</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {activities.map((activity) => (
                    <div key={activity.id} className="flex gap-4">
                      <div className="relative">
                        <div className="h-8 w-8 rounded-full bg-[#C5A572]/10 flex items-center justify-center">
                          <CheckCircle className="h-4 w-4 text-[#C5A572]" />
                        </div>
                        <div className="absolute top-8 left-1/2 -translate-x-1/2 w-px h-full bg-border" />
                      </div>
                      <div className="flex-1 pb-4">
                        <p className="text-sm font-medium">
                          {formatActivityAction(activity.action)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(activity.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value}</p>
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

function formatActivityAction(action: string): string {
  const actions: Record<string, string> = {
    lead_created: "Lead created",
    lead_updated: "Lead updated",
    status_changed: "Status changed",
    ai_started: "AI qualification started",
    customer_replied: "Customer replied",
    document_uploaded: "Document uploaded",
    consultation_booked: "Consultation booked",
  };
  return actions[action] || action.replace(/_/g, " ");
}

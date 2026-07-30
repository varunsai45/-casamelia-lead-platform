"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Save, User, Building2, MapPin, IndianRupee } from "lucide-react";
import Link from "next/link";
import {
  SOURCE_LABELS,
  PROPERTY_TYPE_LABELS,
  BUDGET_LABELS,
  type LeadSource,
  type PropertyType,
  type BudgetRange,
} from "@/lib/types";

export default function NewLeadPage() {
  const router = useRouter();
  const supabase = createSupabaseClient();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    source: "" as LeadSource | "",
    city: "",
    notes: "",
    property_type: "" as PropertyType | "",
    builder: "",
    project_name: "",
    location: "",
    budget: "" as BudgetRange | "",
    style_preference: "",
    num_rooms: "",
    family_size: "",
    requirements: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    // Create lead
    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .insert({
        name: formData.name,
        phone: formData.phone,
        email: formData.email || null,
        source: formData.source || "manual",
        city: formData.city || null,
        notes: formData.notes || null,
        status: "new",
        score: 0,
      })
      .select()
      .single();

    if (leadError) {
      toast.error("Failed to create lead");
      setLoading(false);
      return;
    }

    // Create project info
    const { error: projectError } = await supabase
      .from("lead_projects")
      .insert({
        lead_id: lead.id,
        property_type: formData.property_type || null,
        builder: formData.builder || null,
        project_name: formData.project_name || null,
        location: formData.location || null,
        budget: formData.budget || null,
        style_preference: formData.style_preference || null,
        num_rooms: formData.num_rooms ? parseInt(formData.num_rooms) : null,
        family_size: formData.family_size ? parseInt(formData.family_size) : null,
        requirements: formData.requirements || null,
      });

    if (projectError) {
      toast.error("Failed to save project details");
      setLoading(false);
      return;
    }

    // Log activity
    await supabase.from("activity_logs").insert({
      lead_id: lead.id,
      action: "lead_created",
      details: { source: formData.source || "manual" },
    });

    toast.success("Lead created successfully!");
    router.push(`/dashboard/leads/${lead.id}`);
  };

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/leads">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold font-[family-name:var(--font-playfair)]">
            New Lead
          </h1>
          <p className="text-muted-foreground">
            Add a new lead to the pipeline
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="h-5 w-5 text-[#C5A572]" />
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">
                  Full Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="Rahul Sharma"
                  value={formData.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">
                  Phone Number <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="phone"
                  placeholder="+91 99007 16198"
                  value={formData.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="rahul@example.com"
                  value={formData.email}
                  onChange={(e) => updateField("email", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="source">Lead Source</Label>
                <Select
                  value={formData.source}
                  onValueChange={(value) => updateField("source", value ?? "")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select source" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(SOURCE_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  placeholder="Bangalore"
                  value={formData.city}
                  onChange={(e) => updateField("city", e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Any additional notes about this lead..."
                value={formData.notes}
                onChange={(e) => updateField("notes", e.target.value)}
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Project Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5 text-[#C5A572]" />
              Project Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="property_type">Property Type</Label>
                <Select
                  value={formData.property_type}
                  onValueChange={(value) => updateField("property_type", value ?? "")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select property type" />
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
                <Label htmlFor="builder">Builder</Label>
                <Input
                  id="builder"
                  placeholder="Prestige, Brigade, Sobha..."
                  value={formData.builder}
                  onChange={(e) => updateField("builder", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project_name">Project Name</Label>
                <Input
                  id="project_name"
                  placeholder="Prestige Lakeside Habitat"
                  value={formData.project_name}
                  onChange={(e) => updateField("project_name", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  placeholder="Whitefield, Bangalore"
                  value={formData.location}
                  onChange={(e) => updateField("location", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="budget">Budget Range</Label>
                <Select
                  value={formData.budget}
                  onValueChange={(value) => updateField("budget", value ?? "")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select budget range" />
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
                <Label htmlFor="style_preference">Style Preference</Label>
                <Input
                  id="style_preference"
                  placeholder="Modern Luxury, Contemporary, Minimalist..."
                  value={formData.style_preference}
                  onChange={(e) => updateField("style_preference", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="num_rooms">Number of Rooms</Label>
                <Input
                  id="num_rooms"
                  type="number"
                  placeholder="3"
                  min="1"
                  value={formData.num_rooms}
                  onChange={(e) => updateField("num_rooms", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="family_size">Family Size</Label>
                <Input
                  id="family_size"
                  type="number"
                  placeholder="4"
                  min="1"
                  value={formData.family_size}
                  onChange={(e) => updateField("family_size", e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="requirements">Requirements</Label>
              <Textarea
                id="requirements"
                placeholder="Kitchen renovation, full home interiors, wardrobe, modular kitchen..."
                value={formData.requirements}
                onChange={(e) => updateField("requirements", e.target.value)}
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Submit */}
        <div className="flex justify-end gap-4">
          <Link href="/dashboard/leads">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            className="bg-[#C5A572] hover:bg-[#A88B5A] text-white"
            disabled={loading}
          >
            <Save className="mr-2 h-4 w-4" />
            {loading ? "Creating..." : "Create Lead"}
          </Button>
        </div>
      </form>
    </div>
  );
}

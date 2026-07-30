"use client";

import { useEffect, useState } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Users, Settings, Key, Bell, Shield } from "lucide-react";
import type { User } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/types";

export default function SettingsPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const supabase = createSupabaseClient();

  useEffect(() => {
    const fetchData = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (authUser) {
        const { data } = await supabase
          .from("users")
          .select("*")
          .eq("id", authUser.id)
          .single();
        setCurrentUser(data);
      }

      const { data: usersData } = await supabase
        .from("users")
        .select("*")
        .order("created_at", { ascending: true });

      if (usersData) setUsers(usersData);
      setLoading(false);
    };

    fetchData();
  }, [supabase]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-[family-name:var(--font-playfair)]">
          Settings
        </h1>
        <p className="text-muted-foreground">
          Manage your platform settings
        </p>
      </div>

      <Tabs defaultValue="team" className="space-y-4">
        <TabsList>
          <TabsTrigger value="team">Team</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>

        {/* Team Tab */}
        <TabsContent value="team" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Team Members</CardTitle>
              <Button size="sm" className="bg-[#C5A572] hover:bg-[#A88B5A] text-white">
                <Users className="mr-2 h-4 w-4" />
                Invite Member
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {users.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-4 rounded-lg border"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-[#C5A572]/10 flex items-center justify-center">
                        <span className="text-sm font-medium text-[#C5A572]">
                          {user.full_name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .toUpperCase()
                            .slice(0, 2)}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium">{user.full_name}</p>
                        <p className="text-sm text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">
                        {ROLE_LABELS[user.role]}
                      </Badge>
                      {user.id === currentUser?.id && (
                        <Badge className="bg-[#C5A572]/10 text-[#C5A572]">
                          You
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Your Profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input defaultValue={currentUser?.full_name} />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input defaultValue={currentUser?.email} disabled />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input defaultValue={currentUser?.phone} />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Input
                    defaultValue={currentUser?.role ? ROLE_LABELS[currentUser.role] : ""}
                    disabled
                  />
                </div>
              </div>
              <Button className="bg-[#C5A572] hover:bg-[#A88B5A] text-white">
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Integrations Tab */}
        <TabsContent value="integrations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Integrations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <IntegrationCard
                name="WhatsApp Business API"
                description="Send and receive messages via WhatsApp"
                status="configured"
              />
              <IntegrationCard
                name="Meta Lead Ads"
                description="Capture leads from Facebook and Instagram ads"
                status="pending"
              />
              <IntegrationCard
                name="Google Lead Forms"
                description="Capture leads from Google Ads"
                status="pending"
              />
              <IntegrationCard
                name="Twilio Voice"
                description="IVR system, call routing, and voice AI"
                status={typeof process !== "undefined" && process.env.NEXT_PUBLIC_APP_URL ? "pending" : "pending"}
              />
              <IntegrationCard
                name="OpenCode AI"
                description="AI qualification and conversation engine"
                status="configured"
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Notification Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg border">
                <div>
                  <p className="font-medium">New Lead Alert</p>
                  <p className="text-sm text-muted-foreground">
                    Get notified when a new lead is captured
                  </p>
                </div>
                <input type="checkbox" defaultChecked className="h-4 w-4" />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg border">
                <div>
                  <p className="font-medium">Customer Reply</p>
                  <p className="text-sm text-muted-foreground">
                    Get notified when a customer replies
                  </p>
                </div>
                <input type="checkbox" defaultChecked className="h-4 w-4" />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg border">
                <div>
                  <p className="font-medium">AI Needs Help</p>
                  <p className="text-sm text-muted-foreground">
                    Get notified when AI needs human intervention
                  </p>
                </div>
                <input type="checkbox" defaultChecked className="h-4 w-4" />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg border">
                <div>
                  <p className="font-medium">Consultation Reminders</p>
                  <p className="text-sm text-muted-foreground">
                    Get reminded before scheduled consultations
                  </p>
                </div>
                <input type="checkbox" defaultChecked className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function IntegrationCard({
  name,
  description,
  status,
}: {
  name: string;
  description: string;
  status: "configured" | "pending" | "error";
}) {
  return (
    <div className="flex items-center justify-between p-4 rounded-lg border">
      <div>
        <p className="font-medium">{name}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Badge
        className={
          status === "configured"
            ? "bg-green-100 text-green-800"
            : status === "pending"
            ? "bg-yellow-100 text-yellow-800"
            : "bg-red-100 text-red-800"
        }
      >
        {status}
      </Badge>
    </div>
  );
}

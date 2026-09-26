export type UserRole = "admin" | "manager" | "sales" | "designer" | "viewer";

export type LeadStatus =
  | "new"
  | "ai_qualification"
  | "qualified"
  | "consultation_scheduled"
  | "quotation"
  | "won"
  | "lost";

export type LeadSource =
  | "meta"
  | "google"
  | "website"
  | "whatsapp"
  | "voice"
  | "manual"
  | "csv"
  | "referral"
  | "walkin";

export type PropertyType =
  | "villa"
  | "apartment"
  | "independent_house"
  | "commercial"
  | "hotel_restaurant"
  | "office";

export type BudgetRange =
  | "10L_50L"
  | "50L_1Cr"
  | "1Cr_3Cr"
  | "3Cr_10Cr"
  | "10Cr_plus";

export type ConsultationStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url?: string;
  phone?: string;
  created_at: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email?: string;
  source: LeadSource;
  status: LeadStatus;
  assigned_user_id?: string;
  city?: string;
  notes?: string;
  score: number;
  created_at: string;
  updated_at: string;
}

export interface LeadProject {
  id: string;
  lead_id: string;
  property_type?: PropertyType;
  builder?: string;
  project_name?: string;
  location?: string;
  possession_date?: string;
  budget?: BudgetRange;
  timeline_months?: number;
  style_preference?: string;
  num_rooms?: number;
  kitchen_area?: string;
  family_size?: number;
  requirements?: string;
  created_at: string;
  updated_at: string;
}

export interface LeadDocument {
  id: string;
  lead_id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  file_size: number;
  category: "floor_plan" | "brochure" | "reference_image" | "video" | "pdf" | "cad" | "other";
  ai_extracted_data?: Record<string, unknown>;
  created_at: string;
}

export interface Conversation {
  id: string;
  lead_id?: string;
  channel: "whatsapp" | "voice" | "manual" | "email" | "website";
  session_id?: string;
  lead_name?: string;
  lead_phone?: string;
  lead_email?: string;
  property_type?: string;
  location?: string;
  budget?: string;
  requirements?: string;
  status?: string;
  messages: ConversationMessage[];
  created_at: string;
  updated_at?: string;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  sender: "ai" | "customer" | "agent" | "visitor" | "assistant" | "admin";
  content: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface Consultation {
  id: string;
  lead_id: string;
  designer_id?: string;
  scheduled_at: string;
  status: ConsultationStatus;
  notes?: string;
  meeting_type: "virtual" | "in_person" | "factory_visit";
  created_at: string;
}

export interface ActivityLog {
  id: string;
  lead_id: string;
  user_id?: string;
  action: string;
  details?: Record<string, unknown>;
  created_at: string;
}

export interface LeadScore {
  id: string;
  lead_id: string;
  score: number;
  factors: {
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
  };
  created_at: string;
}

export interface DashboardStats {
  total_leads: number;
  qualified_leads: number;
  consultations: number;
  won: number;
  lost: number;
  revenue: number;
  avg_qualification_time: number;
  avg_response_time: number;
  top_sources: { source: string; count: number }[];
  conversion_rate: number;
}

export const STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  ai_qualification: "AI Qualification",
  qualified: "Qualified",
  consultation_scheduled: "Consultation Scheduled",
  quotation: "Quotation",
  won: "Won",
  lost: "Lost",
};

export const STATUS_COLORS: Record<LeadStatus, string> = {
  new: "bg-blue-100 text-blue-800",
  ai_qualification: "bg-yellow-100 text-yellow-800",
  qualified: "bg-green-100 text-green-800",
  consultation_scheduled: "bg-purple-100 text-purple-800",
  quotation: "bg-orange-100 text-orange-800",
  won: "bg-emerald-100 text-emerald-800",
  lost: "bg-red-100 text-red-800",
};

export const SOURCE_LABELS: Record<LeadSource, string> = {
  meta: "Meta Ads",
  google: "Google Ads",
  website: "Website",
  whatsapp: "WhatsApp",
  voice: "Voice AI",
  manual: "Manual",
  csv: "CSV Import",
  referral: "Referral",
  walkin: "Walk-in",
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  villa: "Villa",
  apartment: "Apartment",
  independent_house: "Independent House",
  commercial: "Commercial",
  hotel_restaurant: "Hotel / Restaurant",
  office: "Office",
};

export const BUDGET_LABELS: Record<BudgetRange, string> = {
  "10L_50L": "₹10L - ₹50L",
  "50L_1Cr": "₹50L - ₹1Cr",
  "1Cr_3Cr": "₹1Cr - ₹3Cr",
  "3Cr_10Cr": "₹3Cr - ₹10Cr",
  "10Cr_plus": "₹10Cr+",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  manager: "Manager",
  sales: "Sales Executive",
  designer: "Designer",
  viewer: "Viewer",
};

export type UserRole =
  | 'owner'
  | 'manager'
  | 'video_editor'
  | 'social_media_manager'
  | 'customer_support'
  | 'customer';

export type AccountStatus = 'active' | 'blocked' | 'suspended' | 'terminated';

export type SubscriptionStatus = 'none' | 'pending' | 'active' | 'expired';

export type TaskStatus =
  | 'Pending'
  | 'In Progress'
  | 'Under Review'
  | 'Revision Requested'
  | 'Completed'
  | 'Needs Attention';

export type AiAgentStatus =
  | 'Working'
  | 'Idle'
  | 'Waiting'
  | 'Completed'
  | 'Needs Attention';

export type PaymentStatus =
  | 'Pending'
  | 'Under Review'
  | 'Verified'
  | 'Rejected'
  | 'Suspicious';

export type TicketStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed';

export type CompanyDepartmentId =
  | 'owner_cabin'
  | 'reception'
  | 'meeting_room'
  | 'administration'
  | 'ai_content_studio'
  | 'content_strategy'
  | 'instagram_analytics'
  | 'human_video_editing'
  | 'quality_review'
  | 'customer_support'
  | 'payment_subscription'
  | 'employee_management';

export interface DepartmentMeta {
  id: CompanyDepartmentId;
  name: string;
  nameHi: string;
  shortName: string;
  category: 'executive' | 'common' | 'department';
  customerVisible: boolean;
  accentHex: string;
  floorCoords: { x: number; z: number; w: number; d: number };
  cameraPreset: { pos: [number, number, number]; target: [number, number, number] };
  description: string;
}

export const COMPANY_DEPARTMENTS: DepartmentMeta[] = [
  {
    id: 'owner_cabin',
    name: 'Lucky Sir — Private Owner Cabin',
    nameHi: 'लकी सर — प्राइवेट ओनर केबिन',
    shortName: 'Owner Cabin',
    category: 'executive',
    customerVisible: false,
    accentHex: '#A855F7',
    floorCoords: { x: -12, z: -10, w: 9, d: 7 },
    cameraPreset: { pos: [-5.5, 6.2, -2.5], target: [-12, 1.5, -10] },
    description: 'Executive headquarters of Lucky Sir, Founder & Owner of SocialPilot AI.',
  },
  {
    id: 'administration',
    name: 'Administration Department',
    nameHi: 'प्रशासन विभाग',
    shortName: 'Administration',
    category: 'department',
    customerVisible: false,
    accentHex: '#3B82F6',
    floorCoords: { x: 0, z: -10, w: 7, d: 6 },
    cameraPreset: { pos: [0, 7.5, -2.2], target: [0, 1.0, -10] },
    description: 'Company governance, operational compliance, settings, and audit oversight.',
  },
  {
    id: 'employee_management',
    name: 'Employee Management Department',
    nameHi: 'कर्मचारी प्रबंधन विभाग',
    shortName: 'HR & Staff',
    category: 'department',
    customerVisible: false,
    accentHex: '#6366F1',
    floorCoords: { x: 11, z: -10, w: 8, d: 6 },
    cameraPreset: { pos: [11, 7.5, -2.2], target: [11, 1.0, -10] },
    description: 'Employee onboarding, SP-EMP ID issuance, joining letters, and role management.',
  },
  {
    id: 'ai_content_studio',
    name: 'AI Content Studio',
    nameHi: 'एआई कंटेंट स्टूडियो',
    shortName: 'AI Studio',
    category: 'department',
    customerVisible: true,
    accentHex: '#06B6D4',
    floorCoords: { x: -12, z: 0, w: 8, d: 6 },
    cameraPreset: { pos: [-12, 7.5, 7.8], target: [-12, 1.0, 0] },
    description: 'AI Reel ideas, scripts, voiceover text, captions, hashtags, and editor briefs.',
  },
  {
    id: 'content_strategy',
    name: 'Content Strategy Department',
    nameHi: 'कंटेंट स्ट्रैटेजी विभाग',
    shortName: 'Strategy',
    category: 'department',
    customerVisible: true,
    accentHex: '#8B5CF6',
    floorCoords: { x: -2, z: 0, w: 7, d: 6 },
    cameraPreset: { pos: [-2, 7.5, 7.8], target: [-2, 1.0, 0] },
    description: 'Instagram positioning, posting cadence, niche research, and campaign planning.',
  },
  {
    id: 'instagram_analytics',
    name: 'Instagram Analytics Department',
    nameHi: 'इंस्टाग्राम एनालिटिक्स विभाग',
    shortName: 'IG Analytics',
    category: 'department',
    customerVisible: true,
    accentHex: '#0EA5E9',
    floorCoords: { x: 8, z: 0, w: 7, d: 6 },
    cameraPreset: { pos: [8, 7.5, 7.8], target: [8, 1.0, 0] },
    description: 'Official Meta OAuth Instagram insights, reach tracking, and real account analytics.',
  },
  {
    id: 'human_video_editing',
    name: 'Human Video Editing Department',
    nameHi: 'ह्यूमन वीडियो एडिटिंग स्टूडियो',
    shortName: 'Video Editing',
    category: 'department',
    customerVisible: true,
    accentHex: '#3B82F6',
    floorCoords: { x: -12, z: 10, w: 9, d: 6 },
    cameraPreset: { pos: [-12, 7.5, 17.5], target: [-12, 1.0, 10] },
    description: 'Dedicated human video editors crafting offline cuts, color grades, and revisions.',
  },
  {
    id: 'quality_review',
    name: 'Quality Review Department',
    nameHi: 'क्वालिटी रिव्यू विभाग',
    shortName: 'Quality Review',
    category: 'department',
    customerVisible: true,
    accentHex: '#22D3EE',
    floorCoords: { x: -1, z: 10, w: 7, d: 6 },
    cameraPreset: { pos: [-1, 7.5, 17.5], target: [-1, 1.0, 10] },
    description: 'Final cut verification, revision checks, and customer approval handoff.',
  },
  {
    id: 'customer_support',
    name: 'Customer Support Department',
    nameHi: 'कस्टमर सपोर्ट विभाग',
    shortName: 'Support',
    category: 'department',
    customerVisible: true,
    accentHex: '#38BDF8',
    floorCoords: { x: 9, z: 10, w: 7, d: 6 },
    cameraPreset: { pos: [9, 7.5, 17.5], target: [9, 1.0, 10] },
    description: 'Direct assistance for onboarding, editing requests, and Instagram connection help.',
  },
  {
    id: 'payment_subscription',
    name: 'Payment & Subscription Department',
    nameHi: 'भुगतान और सदस्यता विभाग',
    shortName: 'Payments',
    category: 'department',
    customerVisible: false,
    accentHex: '#A855F7',
    floorCoords: { x: 17, z: 0, w: 6, d: 6 },
    cameraPreset: { pos: [17, 7.5, 7.8], target: [17, 1.0, 0] },
    description: 'Manual UPI QR verification, UTR deduplication, plan management, and revenue records.',
  },
  {
    id: 'meeting_room',
    name: 'Executive Glass Meeting Room',
    nameHi: 'मीटिंग रूम',
    shortName: 'Meeting Room',
    category: 'common',
    customerVisible: false,
    accentHex: '#60A5FA',
    floorCoords: { x: 17, z: 10, w: 6, d: 6 },
    cameraPreset: { pos: [17, 7.2, 17.2], target: [17, 1.0, 10] },
    description: 'Glass-walled review room for campaign syncs and manager escalations.',
  },
  {
    id: 'reception',
    name: 'SocialPilot AI Reception',
    nameHi: 'रिसेप्शन',
    shortName: 'Reception',
    category: 'common',
    customerVisible: true,
    accentHex: '#38BDF8',
    floorCoords: { x: 0, z: 17, w: 8, d: 4 },
    cameraPreset: { pos: [0, 6.5, 24.5], target: [0, 1.0, 17] },
    description: 'Main arrival lobby welcoming customers and staff to SocialPilot AI.',
  },
];

export const HOMEPAGE_DEMO_DEPARTMENT_IDS: CompanyDepartmentId[] = [
  'reception',
  'owner_cabin',
  'ai_content_studio',
  'content_strategy',
  'instagram_analytics',
  'human_video_editing',
  'quality_review',
  'customer_support',
];

export interface CustomerOnboarding {
  accountType: 'Personal Creator' | 'Business' | 'Brand/Company' | 'Influencer';
  contentType: 'Face' | 'Faceless' | 'AI-generated' | 'Product' | 'Mixed';
  niche: string;
  mainGoal: string;
  postingFrequency: string;
  accountAge: string;
  followerRange: string;
  preferredLanguage: 'English' | 'Hindi' | 'Hinglish';
  targetAudience: string;
  region: string;
  aiTopics?: string;
  aiLanguage?: 'English' | 'Hindi' | 'Hinglish';
  aiVoiceStyle?: string;
  aiContentStyle?: 'Funny' | 'Cinematic' | 'Educational' | 'Storytelling' | 'Promotional';
}

export interface InstagramConnection {
  connected: boolean;
  igUsername?: string;
  igAccountId?: string;
  pageName?: string;
  permissions?: string[];
  followersCount?: number;
  mediaCount?: number;
  reach28d?: number;
  impressions28d?: number;
  profileViews28d?: number;
  lastSyncedAt?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  isSuperAdmin?: boolean;
  accountStatus: AccountStatus;
  employeeId?: string;
  jobTitle?: string;
  department?: CompanyDepartmentId | string;
  joiningDate?: string;
  permissions?: string[];
  assignedManagerId?: string;
  assignedEditorId?: string;
  assignedEditorName?: string;
  subscriptionPlanId?: string;
  subscriptionPlanName?: string;
  subscriptionStatus?: SubscriptionStatus;
  aiUsageCount: number;
  aiMonthlyQuota: number;
  onboardingCompleted: boolean;
  onboarding?: CustomerOnboarding;
  instagramConnection?: InstagramConnection;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeInvitation {
  tokenHash: string;
  employeeId: string;
  employeeName: string;
  email: string;
  role: 'manager' | 'video_editor' | 'social_media_manager' | 'customer_support';
  jobTitle: string;
  department: CompanyDepartmentId;
  joiningDate: string;
  authorizedRepresentative: string;
  joiningLetterApproved: boolean;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  expiresAt: string;
  createdBy: string;
  createdAt: string;
  usedAt?: string;
}

export interface AiAgent {
  id: string;
  name: string;
  specialty: string;
  department: CompanyDepartmentId;
  assignedTask: string;
  status: AiAgentStatus;
  totalRuns: number;
  lastRunAt?: string;
  updatedAt: string;
}

export interface UploadedFileRef {
  name: string;
  url: string;
  storagePath: string;
  sizeBytes?: number;
  uploadedAt: string;
  uploadedBy?: string;
  version?: number;
  notes?: string;
}

export interface RevisionNote {
  note: string;
  requestedBy: string;
  createdAt: string;
}

export interface EditingRequest {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  instructions: string;
  rawFiles: UploadedFileRef[];
  editedVersions: UploadedFileRef[];
  revisionHistory: RevisionNote[];
  assignedEditorId?: string;
  assignedEditorName?: string;
  assignedManagerId?: string;
  status: TaskStatus;
  deadline?: string;
  progressPercent?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  audience: string;
  priceInr: number;
  monthlyAiQuota: number;
  monthlyEdits: number;
  features: string[];
  available?: boolean;
}

export interface CompanySettings {
  companyName: string;
  founderName: string;
  upiQrUrl: string;
  upiReceiverName: string;
  upiId: string;
  qrPaymentsEnabled: boolean;
  plans: SubscriptionPlan[];
  updatedAt: string;
}

export interface PaymentRequest {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  planId: string;
  planName: string;
  amountInr: number;
  utrNumber: string;
  paymentDate: string;
  screenshotPath: string;
  screenshotUrl: string;
  status: PaymentStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportReply {
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  customerId: string;
  customerName: string;
  subject: string;
  category: string;
  message: string;
  status: TicketStatus;
  assignedTo?: string;
  replies: SupportReply[];
  createdAt: string;
  updatedAt: string;
}

export type AiStudioToolId =
  | 'reel_ideas'
  | 'reel_script'
  | 'caption_writer'
  | 'hashtag_generator'
  | 'content_strategist'
  | 'instagram_analyst'
  | 'editor_brief';

export interface AiGenerationRecord {
  id: string;
  customerId: string;
  toolType: AiStudioToolId;
  language: 'English' | 'Hindi' | 'Hinglish';
  tone: 'Professional' | 'Funny' | 'Cinematic' | 'Educational' | 'Promotional' | 'Storytelling';
  length: 'Short' | 'Medium' | 'Long';
  topic: string;
  output: string;
  status: 'Completed' | 'Needs Attention';
  createdAt: string;
}

export interface WorkTask {
  id: string;
  title: string;
  description: string;
  department: CompanyDepartmentId;
  assignedToUid?: string;
  assignedToName?: string;
  customerId?: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: TaskStatus;
  deadline?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface PublicPaymentSubmission {
  id: string;
  customerName: string;
  customerEmail: string;
  planId: string;
  planName: string;
  amountInr: number;
  monthlyAiQuota: number;
  utrNumber: string;
  paymentDate: string;
  hasScreenshot: boolean;
  screenshotMime?: string;
  status: PaymentStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  claimed: boolean;
  claimedByUid?: string;
  claimedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmailDeliveryLog {
  id: string;
  recipientEmail: string;
  recipientName?: string;
  employeeId?: string;
  template: string;
  hasPdfAttachment: boolean;
  attachmentFilename?: string;
  status: 'sent' | 'failed' | 'config_required';
  providerMessageId?: string | null;
  errorMessage?: string;
  actorUid?: string;
  actorEmail?: string;
  createdAt: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  instagramHandle?: string;
  topic: string;
  message: string;
  createdAt: string;
}

export const DEFAULT_PLANS: SubscriptionPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For solo creators starting consistent Reels',
    priceInr: 499,
    monthlyAiQuota: 50,
    monthlyEdits: 4,
    available: true,
    features: [
      'Personal 3D Virtual Office (6 Departments)',
      '50 AI Content Studio runs / month',
      'Up to 4 manual human-edited Reels / month',
      'Standard Customer Support',
    ],
  },
  {
    id: 'creator_pro',
    name: 'Creator Pro',
    audience: 'For growing creators & influencers',
    priceInr: 999,
    monthlyAiQuota: 150,
    monthlyEdits: 12,
    available: true,
    features: [
      'Personal 3D Virtual Office & Priority Queue',
      '150 AI Content Studio runs / month',
      'Up to 12 manual human-edited Reels / month',
      'Dedicated Human Editor & Revision Tracking',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    audience: 'For brands, agencies & high-volume businesses',
    priceInr: 2499,
    monthlyAiQuota: 500,
    monthlyEdits: 30,
    available: true,
    features: [
      'Full Brand Strategy & Dedicated Manager',
      '500 AI Content Studio runs / month',
      'Up to 30 manual human-edited Reels / month',
      'Official Meta OAuth Insights & Priority SLA',
    ],
  },
];

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'SocialPilot AI',
  founderName: 'Lucky Sir',
  upiQrUrl: '',
  upiReceiverName: 'Lucky Sir — SocialPilot AI',
  upiId: 'socialpilot@upi',
  qrPaymentsEnabled: true,
  plans: DEFAULT_PLANS,
  updatedAt: new Date().toISOString(),
};

export const DESIGNATED_OWNER_EMAILS = ['lk2008ksr@gmail.com'];

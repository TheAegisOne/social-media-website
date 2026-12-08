import React, { Component, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Compass,
  Crown,
  Film,
  Hash,
  Headphones,
  Layers,
  LogIn,
  Menu,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  CompanyDepartmentId,
  CompanySettings,
  SubscriptionPlan,
  UserProfile,
} from '../../types/domain';
import {
  COMPANY_DEPARTMENTS,
  DEFAULT_COMPANY_SETTINGS,
  HOMEPAGE_DEMO_DEPARTMENT_IDS,
} from '../../types/domain';
import { fetchPublicCatalog, submitContactInquiry } from '../../lib/firestoreService';
import { VirtualOffice3D } from '../office/VirtualOffice3D';
import { VirtualOffice2D } from '../office/VirtualOffice2D';
import { Footer } from '../common/Footer';

interface PublicWebsiteProps {
  currentUser: UserProfile | null;
  onNavigateLogin: () => void;
  onNavigateDashboard: () => void;
  onChoosePlan: (planId: string) => void;
  onOpenVerifyAccount: () => void;
}

class OfficeDemoErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(err: unknown) {
    console.warn('3D Virtual Office demo fell back to 2D:', err);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const DEMO_DEPARTMENT_GUIDES: Record<
  CompanyDepartmentId,
  {
    roleTag: string;
    whatItDoes: string;
    deliverables: string[];
    executionMode: string;
  }
> = {
  reception: {
    roleTag: 'Arrival & Onboarding Desk',
    whatItDoes:
      'Welcomes verified customers into SocialPilot AI, guides initial brand profiling, and connects you to your assigned manager and workspace.',
    deliverables: [
      'Guided creator & brand onboarding questionnaire',
      'Official Meta OAuth Instagram Professional connection setup',
      'Subscription overview and active monthly allowances',
    ],
    executionMode: 'Workspace Portal + Human Onboarding Support',
  },
  owner_cabin: {
    roleTag: 'Founder & Owner Executive Suite — Lucky Sir',
    whatItDoes:
      'Private leadership cabin of Lucky Sir, Founder & Owner of SocialPilot AI. Oversees payment verification, service standards, team assignments, and security governance.',
    deliverables: [
      'Manual UPI payment verification before subscription activation',
      'Staff assignment and editor quality oversight',
      'Platform security, audit logs, and subscription management',
    ],
    executionMode: 'Owner-Only Governance (Private Suite)',
  },
  ai_content_studio: {
    roleTag: 'AI-Assisted Planning & Writing Studio',
    whatItDoes:
      'Generates tailored Instagram Reel concepts, timestamped scripts, voiceover text, scroll-stopping captions, niche hashtags, and structured editor briefs aligned to your onboarding profile.',
    deliverables: [
      'High-retention Reel hooks & timestamped shooting scripts',
      'Brand-matched captions in English, Hindi, or Hinglish',
      'Structured editing briefs handed off to your human editor',
    ],
    executionMode: 'AI Assistance (Planning & Writing Only)',
  },
  content_strategy: {
    roleTag: 'Instagram Growth Architecture',
    whatItDoes:
      'Defines your content pillars, posting cadence, audience positioning, and monthly Reel calendar so every post serves a clear growth or business objective.',
    deliverables: [
      'Weekly content pillars tailored to your niche & audience',
      'Posting rhythm and format mix (Educational, Story, Product)',
      'Campaign coordination across strategy and editing teams',
    ],
    executionMode: 'AI Strategy Support + Human Manager Review',
  },
  instagram_analytics: {
    roleTag: 'Official Connected Account Insights',
    whatItDoes:
      'Displays real performance insights strictly from your officially authorized Meta / Instagram Professional account — zero guessed or fabricated metrics.',
    deliverables: [
      'Official Meta OAuth authorization (we never ask for passwords)',
      'Real follower, reach, impressions & profile view snapshots when synced',
      'Actionable AI insights grounded strictly in your connected data',
    ],
    executionMode: 'Official Meta Graph API + Grounded AI Review',
  },
  human_video_editing: {
    roleTag: 'Manual Human Video Editing Studio',
    whatItDoes:
      'Real human video editors receive your raw footage and brief, edit offline using professional editing software, and deliver polished vertical Reels back to your workspace.',
    deliverables: [
      'Private raw footage & photo upload per editing request',
      'Offline manual cuts, pacing, typography, audio & color work',
      'Clear versioned deliveries — AI never pretends to render videos',
    ],
    executionMode: '100% Manual Human Video Editing (Offline)',
  },
  quality_review: {
    roleTag: 'Final Cut Preview & Approval Desk',
    whatItDoes:
      'Review delivered edited cuts directly inside your dashboard, approve final versions for publishing, or submit clear timestamped revision notes to your editor.',
    deliverables: [
      'Side-by-side version history (v1, v2, final cut)',
      'One-click approval or structured revision requests',
      'Complete task timeline from submission to completion',
    ],
    executionMode: 'Customer Approval + Quality Assurance Team',
  },
  customer_support: {
    roleTag: 'Direct Creator & Brand Helpdesk',
    whatItDoes:
      'Dedicated support workspace for onboarding questions, editing timeline follow-ups, Meta authorization assistance, and billing inquiries.',
    deliverables: [
      'Direct support tickets tracked inside your dashboard',
      'Replies from assigned SocialPilot AI support staff',
      'Transparent status tracking from Open to Resolved',
    ],
    executionMode: 'Human Customer Support Team',
  },
  administration: {
    roleTag: 'Company Governance',
    whatItDoes: 'Internal operations, policy compliance, and platform configuration.',
    deliverables: ['Internal governance'],
    executionMode: 'Internal Administration',
  },
  employee_management: {
    roleTag: 'HR & Staff Directory',
    whatItDoes: 'Owner-controlled staff invitations, SP-EMP IDs, and joining letters.',
    deliverables: ['Internal HR operations'],
    executionMode: 'Owner-Only',
  },
  payment_subscription: {
    roleTag: 'Billing & Verification',
    whatItDoes: 'Manual UPI payment verification and UTR protection.',
    deliverables: ['Owner billing review'],
    executionMode: 'Owner-Only',
  },
  meeting_room: {
    roleTag: 'Team Sync Suite',
    whatItDoes: 'Internal coordination for campaign reviews and escalations.',
    deliverables: ['Internal reviews'],
    executionMode: 'Internal Team',
  },
};

const SERVICES = [
  {
    number: '01',
    title: 'Instagram Content Strategy',
    category: 'Strategy & Positioning',
    icon: Compass,
    description:
      'Structured weekly content pillars, niche positioning, and audience growth plans tailored around your onboarding profile and business goals.',
  },
  {
    number: '02',
    title: 'Reel Ideas and Scripts',
    category: 'AI-Assisted Studio',
    icon: Sparkles,
    description:
      'Scroll-stopping hooks, timestamped visual cues, on-screen text lines, and voiceover scripts in English, Hindi, or Hinglish.',
  },
  {
    number: '03',
    title: 'AI Caption Generator',
    category: 'AI-Assisted Studio',
    icon: MessageSquare,
    description:
      'Brand-consistent Instagram captions crafted for storytelling, education, or conversion without generic filler.',
  },
  {
    number: '04',
    title: 'Hashtag Suggestions',
    category: 'Discovery & Reach',
    icon: Hash,
    description:
      'Categorized high-intent niche, mid-volume discovery, and regional hashtags organized cleanly for each Reel or carousel.',
  },
  {
    number: '05',
    title: 'Instagram Analytics',
    category: 'Official Meta OAuth Only',
    icon: BarChart3,
    description:
      'Connect your Instagram Professional account through official Meta authorization to review real account data. We never invent or simulate metrics.',
  },
  {
    number: '06',
    title: 'Human Video Editing',
    category: 'Offline Human Craft',
    icon: Film,
    description:
      'Upload raw clips and photos, and our assigned human editors craft your Reels offline—with versioned previews, revision notes, and approval tracking.',
  },
  {
    number: '07',
    title: 'Content Planning',
    category: 'Workspace Operations',
    icon: CalendarDays,
    description:
      'Keep content briefs, editing requests, deadlines, and revisions organized in one dedicated workspace with zero scattered chat threads.',
  },
  {
    number: '08',
    title: 'Customer Support',
    category: 'Dedicated Helpdesk',
    icon: Headphones,
    description:
      'Direct support from our team for onboarding, Meta connection guidance, editing requests, and plan management.',
  },
];

const JOURNEY_STEPS = [
  'Explore our services and choose a suitable subscription plan.',
  'Select a plan and complete the payment process.',
  'After payment verification, create your customer account.',
  'Complete your profile and onboarding questions.',
  'Connect your Instagram account using official Meta authorization.',
  'Share your content requirements and upload videos.',
  'Our team organizes your content tasks.',
  'AI helps with ideas, scripts, captions and strategy.',
  'Our assigned human editor works on video editing requests.',
  'Preview the final work, request revisions or approve it.',
  'Track your tasks and updates in your personal customer dashboard.',
];

const NAV_ITEMS = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Services', href: '#services' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Virtual Office', href: '#virtual-office' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'Contact', href: '#contact' },
];

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  currentUser,
  onNavigateLogin,
  onNavigateDashboard,
  onChoosePlan,
  onOpenVerifyAccount,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catalog, setCatalog] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [officeMode, setOfficeMode] = useState<'3d' | '2d'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? '2d' : '3d'
  );
  const [selectedDeptId, setSelectedDeptId] = useState<CompanyDepartmentId>('ai_content_studio');

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactHandle, setContactHandle] = useState('');
  const [contactTopic, setContactTopic] = useState('Subscription & Plans');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicCatalog().then((data) => {
      if (active) setCatalog(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const demoDepartments = useMemo(
    () => COMPANY_DEPARTMENTS.filter((d) => HOMEPAGE_DEMO_DEPARTMENT_IDS.includes(d.id)),
    []
  );

  const selectedDept = useMemo(
    () => COMPANY_DEPARTMENTS.find((d) => d.id === selectedDeptId) || demoDepartments[0],
    [selectedDeptId, demoDepartments]
  );

  const selectedGuide = DEMO_DEPARTMENT_GUIDES[selectedDept.id];

  const availablePlans: SubscriptionPlan[] = useMemo(
    () => (catalog.plans || DEFAULT_COMPANY_SETTINGS.plans).filter((p) => p.available !== false),
    [catalog.plans]
  );

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFeedback(null);
    setContactSubmitting(true);
    try {
      await submitContactInquiry({
        name: contactName,
        email: contactEmail,
        instagramHandle: contactHandle,
        topic: contactTopic,
        message: contactMessage,
      });
      setContactFeedback({
        type: 'success',
        text: 'Thank you. Your message has been delivered to the SocialPilot AI team.',
      });
      setContactName('');
      setContactEmail('');
      setContactHandle('');
      setContactMessage('');
    } catch (err) {
      setContactFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send inquiry right now.',
      });
    } finally {
      setContactSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080C17] text-slate-100 selection:bg-blue-600/40 selection:text-white">
      {/* Top Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#080C17]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <a href="#home" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-500/30 bg-gradient-to-br from-blue-600/25 via-purple-600/25 to-cyan-500/20">
              <Building2 className="h-5 w-5 text-cyan-300" />
            </div>
            <div>
              <div className="font-display text-base font-bold tracking-tight text-white leading-none">
                SocialPilot AI
              </div>
              <div className="mt-0.5 text-[10px] tracking-wide text-slate-400">
                Instagram Growth Workspace
              </div>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-6" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="whitespace-nowrap text-sm font-medium text-slate-300 hover:text-white transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            {currentUser ? (
              <button
                type="button"
                onClick={onNavigateDashboard}
                className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                <Layers className="h-4 w-4" />
                <span>Open Workspace</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onNavigateLogin}
                className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white hover:border-cyan-400/50 hover:bg-white/[0.08] transition-colors"
              >
                <LogIn className="h-4 w-4 text-cyan-300" />
                <span>Login</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="rounded-lg border border-white/10 p-2 text-slate-300 hover:text-white lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-[#0A1020] px-5 py-4 lg:hidden">
            <div className="flex flex-col gap-3">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-sm font-medium text-slate-200 hover:text-cyan-300"
                >
                  {item.label}
                </a>
              ))}
              <div className="border-t border-white/10 pt-3">
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateDashboard();
                    }}
                    className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Open Workspace
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateLogin();
                    }}
                    className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Login to Workspace
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* 1. HERO SECTION */}
        <section
          id="home"
          className="relative overflow-hidden border-b border-white/[0.07] bg-gradient-to-b from-[#0A1124] via-[#080C17] to-[#080C17]"
        >
          {/* Ambient radial architecture lighting */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-40 right-0 h-[520px] w-[520px] rounded-full bg-purple-600/15 blur-[130px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-24 -left-24 h-[420px] w-[420px] rounded-full bg-cyan-500/12 blur-[120px]"
          />

          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:py-24">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
                Instagram Management · AI Content Strategy · Human Video Editing
              </p>

              <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.06]">
                Your Instagram Growth. One Intelligent Workspace.
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                SocialPilot AI brings your Instagram strategy, AI-powered Reel scripts and captions,
                official Meta analytics, and dedicated offline human video editing together inside
                an organized virtual office built around your brand.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <a
                  href="#services"
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/40 hover:from-blue-500 hover:to-cyan-400 transition-all"
                >
                  <span>Explore Services</span>
                  <ArrowRight className="h-4 w-4" />
                </a>

                <a
                  href="#pricing"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-white hover:border-purple-400/50 hover:bg-white/[0.08] transition-colors"
                >
                  <span>View Plans</span>
                </a>
              </div>

              <div className="mt-10 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-7 sm:grid-cols-3">
                <div>
                  <div className="text-xs font-medium text-cyan-400">AI Assistance</div>
                  <div className="mt-1 text-sm text-slate-300">
                    Ideas, Reel scripts, captions, hashtags &amp; strategy
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-purple-300">Human Craft</div>
                  <div className="mt-1 text-sm text-slate-300">
                    Real editors cut, grade &amp; refine your videos offline
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-blue-300">Official Meta OAuth</div>
                  <div className="mt-1 text-sm text-slate-300">
                    Real connected account insights — never guessed
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#0C1324] shadow-2xl shadow-black/60">
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#0D1528]">
                  <img
                    src="/src/assets/images/hero_socialpilot_studio_1796742800811.jpg"
                    alt="SocialPilot AI modern glass virtual office overlooking the night city skyline"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-[#080C17] via-[#080C17]/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                  <div className="flex flex-wrap items-end justify-between gap-4 border-t border-white/15 pt-4">
                    <div>
                      <div className="text-xs font-medium text-cyan-300">
                        SocialPilot AI Virtual Headquarters
                      </div>
                      <div className="mt-1 text-sm font-semibold text-white">
                        Dedicated Departments · Transparent Task &amp; Revision Tracking
                      </div>
                    </div>
                    <a
                      href="#virtual-office"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                    >
                      <span>Explore 3D Office</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. ABOUT SECTION */}
        <section id="about" className="border-b border-white/[0.07] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-300">
                  About SocialPilot AI
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Built for Creators &amp; Brands Who Want Honest, Structured Instagram Execution.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-400">
                  Founded by <span className="font-semibold text-white">Lucky Sir</span>,
                  SocialPilot AI replaces fragmented freelancers, generic prompt templates, and
                  guesswork with one transparent company workspace dedicated exclusively to
                  Instagram.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
                <div className="rounded-xl border border-white/10 bg-[#0D1426] p-6">
                  <Bot className="h-5 w-5 text-cyan-400" />
                  <h3 className="mt-4 font-display text-lg font-semibold text-white">
                    Where AI Helps
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Our AI Content Studio accelerates ideation, content strategy, timestamped Reel
                    scripts, voiceover text, captions, hashtags, and structured editing briefs
                    tailored to your saved onboarding profile.
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0D1426] p-6">
                  <Film className="h-5 w-5 text-blue-400" />
                  <h3 className="mt-4 font-display text-lg font-semibold text-white">
                    Where Human Editors Deliver
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Real human video editors perform all final video editing offline using
                    professional tools. You upload raw clips privately, preview finished versions,
                    and approve or request revisions directly in your dashboard.
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0D1426] p-6">
                  <ShieldCheck className="h-5 w-5 text-purple-400" />
                  <h3 className="mt-4 font-display text-lg font-semibold text-white">
                    Verified Access &amp; Private Media
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Subscriptions are activated only after manual UPI payment verification by the
                    Owner. Your raw footage, payment proofs, and connected account insights stay
                    strictly private to your workspace and assigned staff.
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0D1426] p-6">
                  <Crown className="h-5 w-5 text-amber-300" />
                  <h3 className="mt-4 font-display text-lg font-semibold text-white">
                    Instagram-Exclusive Focus
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Every workflow—from 9:16 Reel pacing briefs to Meta OAuth insights—is purpose
                    built for Instagram Creators, Influencers, Businesses, and Brands.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. INTERACTIVE 3D VIRTUAL OFFICE DEMO SECTION */}
        <section
          id="virtual-office"
          className="border-b border-white/[0.07] bg-[#060913] py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
                  Interactive 3D Virtual Office Preview · Demo Mode
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Step Inside Our Virtual Office Before You Subscribe
                </h2>
                <p className="mt-3 text-base text-slate-300">
                  Your content journey is managed through dedicated departments, with AI-powered
                  assistance and human editing support.
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0C1324] p-1">
                <button
                  type="button"
                  onClick={() => setOfficeMode('3d')}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    officeMode === '3d'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  3D Interactive View
                </button>
                <button
                  type="button"
                  onClick={() => setOfficeMode('2d')}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    officeMode === '2d'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  2D Floorplan
                </button>
              </div>
            </div>

            <div className="mt-5 rounded-lg border border-cyan-500/20 bg-cyan-950/20 px-4 py-2.5 text-xs text-cyan-200">
              Demo Preview Notice: This interactive office showcases the 8 departments inside
              SocialPilot AI. It is a public architectural preview and is not connected to live
              internal operations, staff rosters, or customer files.
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <OfficeDemoErrorBoundary
                  fallback={
                    <VirtualOffice2D
                      mode="demo"
                      selectedDepartmentId={selectedDeptId}
                      onSelectDepartment={setSelectedDeptId}
                      onSwitchTo3D={() => setOfficeMode('3d')}
                      employees={[]}
                      aiAgents={[]}
                      tasks={[]}
                      editingRequests={[]}
                    />
                  }
                >
                  {officeMode === '3d' ? (
                    <div className="h-[560px] w-full">
                      <VirtualOffice3D
                        mode="demo"
                        selectedDepartmentId={selectedDeptId}
                        onSelectDepartment={setSelectedDeptId}
                        onSwitchTo2D={() => setOfficeMode('2d')}
                        employees={[]}
                        aiAgents={[]}
                      />
                    </div>
                  ) : (
                    <VirtualOffice2D
                      mode="demo"
                      selectedDepartmentId={selectedDeptId}
                      onSelectDepartment={setSelectedDeptId}
                      onSwitchTo3D={() => setOfficeMode('3d')}
                      employees={[]}
                      aiAgents={[]}
                      tasks={[]}
                      editingRequests={[]}
                    />
                  )}
                </OfficeDemoErrorBoundary>
              </div>

              {/* Department Explanation Panel */}
              <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0C1324] p-6 lg:col-span-4">
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                      Department Guide
                    </span>
                    <span
                      className="h-2 w-8 rounded-full"
                      style={{ backgroundColor: selectedDept.accentHex }}
                    />
                  </div>

                  <p className="mt-4 text-xs font-medium text-purple-300">
                    {selectedGuide.roleTag}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold text-white">
                    {selectedDept.name}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {selectedGuide.whatItDoes}
                  </p>

                  <div className="mt-5 border-t border-white/[0.08] pt-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      What Happens Here
                    </div>
                    <ul className="mt-3 space-y-2.5">
                      {selectedGuide.deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-sm text-slate-200">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Responsibility Model
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-white">
                      {selectedGuide.executionMode}
                    </div>
                  </div>
                </div>

                <div className="mt-6 border-t border-white/10 pt-4">
                  <div className="mb-2.5 text-xs font-medium text-slate-400">
                    Jump to a Department
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {demoDepartments.map((dept) => {
                      const active = dept.id === selectedDept.id;
                      return (
                        <button
                          key={dept.id}
                          type="button"
                          onClick={() => setSelectedDeptId(dept.id)}
                          className={`truncate rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          {dept.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. SERVICES SECTION */}
        <section id="services" className="border-b border-white/[0.07] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
                Services
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Everything Needed to Plan, Produce, and Refine Your Instagram Presence
              </h2>
              <p className="mt-3 text-base text-slate-300">
                AI speeds up creative strategy and writing; trained human editors perform every
                video edit offline.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-4">
              {SERVICES.map((service) => {
                const Icon = service.icon;
                return (
                  <div
                    key={service.number}
                    className="group flex flex-col border-t border-white/15 pt-6 transition-colors hover:border-cyan-400/60"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-cyan-400 tabular-nums">
                        {service.number}
                      </span>
                      <Icon className="h-4 w-4 text-slate-400 group-hover:text-cyan-300 transition-colors" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-semibold text-white">
                      {service.title}
                    </h3>
                    <div className="mt-1 text-xs font-medium text-purple-300">
                      {service.category}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-slate-400">
                      {service.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. HOW SOCIALPILOT AI WORKS (11-STEP CUSTOMER JOURNEY) */}
        <section
          id="how-it-works"
          className="border-b border-white/[0.07] bg-[#0A0F1E] py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
                  Transparent Customer Journey
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  How SocialPilot AI Works
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-300">
                  From choosing a subscription plan to approving your final human-edited Instagram
                  Reels, every stage is clear and verified before you commit.
                </p>

                <div className="mt-8 rounded-xl border border-blue-500/25 bg-[#0D162C] p-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                    Important Verification Policy
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    Uploading a UPI screenshot never auto-activates a plan. Lucky Sir verifies your
                    UTR first, then unlocks your verified customer account creation and personal 3D
                    workspace.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenVerifyAccount}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    <span>Already paid? Track status or activate account</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-8">
                <ol className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                  {JOURNEY_STEPS.map((step, index) => (
                    <li
                      key={step}
                      className="flex items-start gap-5 py-5 transition-colors hover:bg-white/[0.02] px-3"
                    >
                      <span className="font-mono text-sm font-semibold text-cyan-400 tabular-nums pt-0.5">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className="flex-1">
                        <p className="text-base font-medium text-slate-100">{step}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* 6. PRICING SECTION */}
        <section id="pricing" className="border-b border-white/[0.07] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-300">
                  Subscription Plans
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Simple Monthly Plans for Creators, Influencers &amp; Brands
                </h2>
                <p className="mt-3 text-base text-slate-300">
                  Choose a plan below to complete manual UPI QR payment. Once verified by the Owner,
                  create your customer account and unlock your personal dashboard.
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenVerifyAccount}
                className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-950/50 transition-colors"
              >
                <UserCheck className="h-4 w-4" />
                <span>Track Payment / Create Verified Account</span>
              </button>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {availablePlans.map((plan, idx) => {
                const featured = plan.id === 'creator_pro' || idx === 1;
                return (
                  <div
                    key={plan.id}
                    className={`flex flex-col justify-between rounded-2xl border p-7 transition-all ${
                      featured
                        ? 'border-blue-500/60 bg-gradient-to-b from-[#111C38] to-[#0B1224] shadow-2xl shadow-blue-950/30'
                        : 'border-white/10 bg-[#0C1324] hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-xl font-bold text-white">{plan.name}</h3>
                        {featured && (
                          <span className="text-xs font-semibold text-cyan-300">Most Popular</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm text-slate-400">{plan.audience}</p>

                      <div className="mt-6 flex items-baseline gap-1.5 border-b border-white/10 pb-6">
                        <span className="font-display text-4xl font-bold text-white tabular-nums">
                          ₹{plan.priceInr.toLocaleString('en-IN')}
                        </span>
                        <span className="text-sm text-slate-400">/ month</span>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-white/[0.07] bg-[#080D1A] p-3 text-xs tabular-nums">
                        <div>
                          <div className="text-slate-400">AI Studio Quota</div>
                          <div className="mt-0.5 font-semibold text-white">
                            {plan.monthlyAiQuota} runs / mo
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Human Video Edits</div>
                          <div className="mt-0.5 font-semibold text-white">
                            Up to {plan.monthlyEdits} / mo
                          </div>
                        </div>
                      </div>

                      <ul className="mt-6 space-y-3">
                        {plan.features.map((feature) => (
                          <li
                            key={feature}
                            className="flex items-start gap-2.5 text-sm text-slate-200"
                          >
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => onChoosePlan(plan.id)}
                      className={`mt-8 flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold transition-all ${
                        featured
                          ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white hover:from-blue-500 hover:to-cyan-400'
                          : 'border border-white/15 bg-white/[0.05] text-white hover:border-blue-400/50 hover:bg-blue-600/20'
                      }`}
                    >
                      <span>Choose Plan</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. CONTACT SECTION */}
        <section id="contact" className="py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
                  Contact SocialPilot AI
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Questions About Plans, Onboarding, or Editing Workflows?
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-300">
                  Send a message directly to our team. If you are an existing customer or staff
                  member, use the Login button in the header to open your role-based dashboard.
                </p>

                <div className="mt-8 space-y-4 border-t border-white/10 pt-6 text-sm text-slate-300">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-slate-500">
                      Founder &amp; Owner
                    </div>
                    <div className="mt-0.5 font-semibold text-white">Lucky Sir</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wider text-slate-500">
                      Platform Focus
                    </div>
                    <div className="mt-0.5">
                      Instagram Content Strategy, AI Writing Studio &amp; Offline Human Video Editing
                    </div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wider text-slate-500">
                      Team Access Notice
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      Employee onboarding is invitation-only and controlled by Lucky Sir. There is
                      no public staff sign-up.
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <form
                  onSubmit={handleContactSubmit}
                  className="rounded-2xl border border-white/10 bg-[#0C1324] p-6 sm:p-8 space-y-5"
                >
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Your Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="e.g., Aarav Sharma"
                        className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="you@brand.com"
                        className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Instagram Handle (Optional)
                      </label>
                      <input
                        type="text"
                        value={contactHandle}
                        onChange={(e) => setContactHandle(e.target.value)}
                        placeholder="@yourhandle"
                        className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Inquiry Topic
                      </label>
                      <select
                        value={contactTopic}
                        onChange={(e) => setContactTopic(e.target.value)}
                        className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                      >
                        <option value="Subscription & Plans">Subscription &amp; Plans</option>
                        <option value="Human Video Editing">Human Video Editing</option>
                        <option value="Instagram Meta Connection">Instagram Meta Connection</option>
                        <option value="Business / Agency Plan">Business / Agency Plan</option>
                        <option value="General Support">General Support</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Message *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Tell us about your Instagram goals, monthly Reel volume, or any question before choosing a plan..."
                      className="w-full rounded-lg border border-white/10 bg-[#080D1B] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  {contactFeedback && (
                    <div
                      className={`rounded-lg border px-4 py-3 text-xs ${
                        contactFeedback.type === 'success'
                          ? 'border-emerald-500/30 bg-emerald-950/40 text-emerald-200'
                          : 'border-rose-500/30 bg-rose-950/40 text-rose-200'
                      }`}
                    >
                      {contactFeedback.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={contactSubmitting}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 transition-colors"
                  >
                    <Send className="h-4 w-4" />
                    <span>{contactSubmitting ? 'Sending...' : 'Send Inquiry'}</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

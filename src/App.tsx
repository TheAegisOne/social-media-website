import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  CreditCard,
  Crown,
  Film,
  Globe,
  Instagram,
  Languages,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  SlidersHorizontal,
  Sparkles,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { useAuth } from './contexts/AuthContext';
import { db } from './lib/firebase';
import { t } from './lib/i18n';
import type { UiLang } from './lib/i18n';
import type {
  AiAgent,
  CompanyDepartmentId,
  EditingRequest,
  EmployeeInvitation,
  PaymentRequest,
  SupportTicket,
  UserProfile,
  WorkTask,
} from './types/domain';
import { AuthScreen } from './components/auth/AuthScreen';
import { PublicWebsite } from './components/public/PublicWebsite';
import { CheckoutFlow } from './components/public/CheckoutFlow';
import { Footer } from './components/common/Footer';
import { VirtualOffice3D } from './components/office/VirtualOffice3D';
import { VirtualOffice2D } from './components/office/VirtualOffice2D';
import { OfficeInspectorPanel } from './components/office/OfficeInspectorPanel';
import { OwnerControlRoom } from './components/owner/OwnerControlRoom';
import { EmployeeManagement } from './components/owner/EmployeeManagement';
import { CustomerManagement } from './components/owner/CustomerManagement';
import { EmployeeDashboard } from './components/employee/EmployeeDashboard';
import { AiContentStudio } from './components/studio/AiContentStudio';
import { VideoEditingWorkspace } from './components/editing/VideoEditingWorkspace';
import { PaymentsWorkspace } from './components/payments/PaymentsWorkspace';
import { CustomerOnboardingForm } from './components/onboarding/CustomerOnboardingForm';
import { InstagramConnectPanel } from './components/instagram/InstagramConnectPanel';
import { SupportWorkspace } from './components/support/SupportWorkspace';

type AppRoute = 'home' | 'checkout' | 'login' | 'dashboard';

type WorkspaceTab =
  | 'office'
  | 'control_room'
  | 'employee_desk'
  | 'ai_studio'
  | 'editing'
  | 'instagram'
  | 'payments'
  | 'employees'
  | 'customers'
  | 'onboarding'
  | 'support';

export default function App() {
  const { authReady, firebaseUser, profile, connectionStatus, signOut } = useAuth();
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window === 'undefined') return 'home';
    const params = new URLSearchParams(window.location.search);
    if (params.get('invite') || params.get('view') === 'login') return 'login';
    if (params.get('view') === 'checkout') return 'checkout';
    if (params.get('view') === 'dashboard') return 'dashboard';
    return 'home';
  });
  const [checkoutPlanId, setCheckoutPlanId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'creator_pro';
    return new URLSearchParams(window.location.search).get('plan') || 'creator_pro';
  });
  const [checkoutStep, setCheckoutStep] = useState<'pay' | 'status' | 'activate'>(() => {
    if (typeof window === 'undefined') return 'pay';
    const s = new URLSearchParams(window.location.search).get('step');
    return s === 'status' || s === 'activate' ? s : 'pay';
  });

  const [lang, setLang] = useState<UiLang>('en');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('office');
  const [officeView, setOfficeView] = useState<'3d' | '2d'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? '2d' : '3d'
  );
  const [selectedDept, setSelectedDept] = useState<CompanyDepartmentId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Real-time role-scoped Firestore state
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [invitations, setInvitations] = useState<EmployeeInvitation[]>([]);
  const [aiAgents, setAiAgents] = useState<AiAgent[]>([]);
  const [editingRequests, setEditingRequests] = useState<EditingRequest[]>([]);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [tasks, setTasks] = useState<WorkTask[]>([]);

  const isOwner = profile?.role === 'owner' || Boolean(profile?.isSuperAdmin);
  const isManager = profile?.role === 'manager';
  const isCustomer = profile?.role === 'customer';
  const isEmployee = Boolean(profile && !isOwner && !isCustomer);

  // Transition cleanly into dashboard when user authenticates from Login screen
  useEffect(() => {
    if (firebaseUser && profile && route === 'login') {
      setRoute('dashboard');
      if (profile.role === 'customer' && !profile.onboardingCompleted) {
        setActiveTab('onboarding');
      } else if (profile.role === 'owner' || profile.isSuperAdmin) {
        setActiveTab('control_room');
      } else {
        setActiveTab('office');
      }
    }
  }, [firebaseUser, profile, route]);

  // Scoped Firestore real-time listeners (strictly gated on authReady && profile)
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile || profile.accountStatus !== 'active') {
      return;
    }

    const unsubs: Array<() => void> = [];

    // AI Agents (visible to all authenticated active users for office status)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'aiAgents'), limit(50)),
        (snap) => {
          setAiAgents(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiAgent, 'id'>) }))
          );
        },
        (err) => console.warn('aiAgents listener:', err.message)
      )
    );

    if (isOwner || isManager) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(200)),
          (snap) => {
            setAllUsers(
              snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }))
            );
          },
          (err) => console.warn('users listener:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'editingRequests'), limit(150)),
          (snap) => {
            setEditingRequests(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<EditingRequest, 'id'>) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('editingRequests listener:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'tasks'), limit(150)),
          (snap) => {
            setTasks(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkTask, 'id'>) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('tasks listener:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'supportTickets'), limit(150)),
          (snap) => {
            setSupportTickets(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('supportTickets listener:', err.message)
        )
      );
    }

    if (isOwner) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'paymentRequests'), limit(150)),
          (snap) => {
            setPayments(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRequest, 'id'>) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('paymentRequests listener:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'employeeInvitations'), limit(100)),
          (snap) => {
            setInvitations(
              snap.docs
                .map((d) => d.data() as EmployeeInvitation)
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('employeeInvitations listener:', err.message)
        )
      );
    }

    if (isEmployee && !isManager) {
      // Strictly scoped to employee's own assigned work
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'editingRequests'),
            where('assignedEditorId', '==', profile.uid),
            limit(80)
          ),
          (snap) => {
            setEditingRequests(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<EditingRequest, 'id'>) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('employee editingRequests listener:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'tasks'), where('assignedToUid', '==', profile.uid), limit(80)),
          (snap) => {
            setTasks(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkTask, 'id'>) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('employee tasks listener:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'users'),
            where('assignedEditorId', '==', profile.uid),
            limit(80)
          ),
          (snap) => {
            setAllUsers(
              snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }))
            );
          },
          (err) => console.warn('employee customers listener:', err.message)
        )
      );

      if (profile.role === 'customer_support') {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'supportTickets'), limit(100)),
            (snap) => {
              setSupportTickets(
                snap.docs
                  .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) }))
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              );
            },
            (err) => console.warn('support listener:', err.message)
          )
        );
      }
    }

    if (isCustomer) {
      // Strictly isolated to customer's own records ONLY
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'editingRequests'),
            where('customerId', '==', profile.uid),
            limit(80)
          ),
          (snap) => {
            setEditingRequests(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<EditingRequest, 'id'>) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('customer editingRequests listener:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'paymentRequests'),
            where('customerId', '==', profile.uid),
            limit(50)
          ),
          (snap) => {
            setPayments(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRequest, 'id'>) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('customer paymentRequests listener:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'supportTickets'),
            where('customerId', '==', profile.uid),
            limit(50)
          ),
          (snap) => {
            setSupportTickets(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (err) => console.warn('customer supportTickets listener:', err.message)
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser, profile?.uid, profile?.role, profile?.accountStatus, isOwner, isManager, isEmployee, isCustomer]);

  const employees = useMemo(
    () => allUsers.filter((u) => u.role !== 'customer' && u.role !== 'owner'),
    [allUsers]
  );
  const customers = useMemo(() => allUsers.filter((u) => u.role === 'customer'), [allUsers]);
  const editors = useMemo(
    () => employees.filter((e) => e.role === 'video_editor' && e.accountStatus === 'active'),
    [employees]
  );

  // Role-based navigation items
  const navItems = useMemo(() => {
    const items: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
      { id: 'office', label: t(lang, 'virtualOffice'), icon: <Building2 className="h-4 w-4" /> },
    ];

    if (isOwner) {
      items.push(
        { id: 'control_room', label: t(lang, 'controlRoom'), icon: <LayoutDashboard className="h-4 w-4" /> },
        { id: 'employees', label: t(lang, 'employees'), icon: <UserCog className="h-4 w-4" /> },
        { id: 'customers', label: t(lang, 'customers'), icon: <Users className="h-4 w-4" /> },
        { id: 'editing', label: t(lang, 'videoEditing'), icon: <Film className="h-4 w-4" /> },
        { id: 'payments', label: t(lang, 'payments'), icon: <CreditCard className="h-4 w-4" /> },
        { id: 'ai_studio', label: t(lang, 'aiStudio'), icon: <Sparkles className="h-4 w-4" /> },
        { id: 'instagram', label: t(lang, 'instagram'), icon: <Instagram className="h-4 w-4" /> },
        { id: 'support', label: t(lang, 'support'), icon: <LifeBuoy className="h-4 w-4" /> }
      );
    } else if (isEmployee) {
      items.push({
        id: 'employee_desk',
        label: t(lang, 'employeeDesk'),
        icon: <Briefcase className="h-4 w-4" />,
      });
      if (isManager) {
        items.push({
          id: 'customers',
          label: t(lang, 'customers'),
          icon: <Users className="h-4 w-4" />,
        });
      }
      items.push({
        id: 'editing',
        label: t(lang, 'videoEditing'),
        icon: <Film className="h-4 w-4" />,
      });
      if (profile?.role === 'social_media_manager' || isManager) {
        items.push({
          id: 'ai_studio',
          label: t(lang, 'aiStudio'),
          icon: <Sparkles className="h-4 w-4" />,
        });
      }
      if (profile?.role === 'customer_support' || isManager) {
        items.push({
          id: 'support',
          label: t(lang, 'support'),
          icon: <LifeBuoy className="h-4 w-4" />,
        });
      }
    } else {
      // Customer workspace
      items.push(
        { id: 'ai_studio', label: t(lang, 'aiStudio'), icon: <Sparkles className="h-4 w-4" /> },
        { id: 'editing', label: t(lang, 'videoEditing'), icon: <Film className="h-4 w-4" /> },
        { id: 'instagram', label: t(lang, 'instagram'), icon: <Instagram className="h-4 w-4" /> },
        { id: 'payments', label: t(lang, 'payments'), icon: <CreditCard className="h-4 w-4" /> },
        { id: 'onboarding', label: t(lang, 'onboarding'), icon: <SlidersHorizontal className="h-4 w-4" /> },
        { id: 'support', label: t(lang, 'support'), icon: <LifeBuoy className="h-4 w-4" /> }
      );
    }

    return items;
  }, [isOwner, isEmployee, isManager, profile?.role, lang]);

  const openHome = (hash?: string) => {
    setRoute('home');
    window.history.replaceState({}, '', hash ? `/#${hash}` : '/');
    if (hash) {
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openCheckout = (planId = 'creator_pro', step: 'pay' | 'status' | 'activate' = 'pay') => {
    setCheckoutPlanId(planId);
    setCheckoutStep(step);
    setRoute('checkout');
    window.history.replaceState({}, '', `/?view=checkout&plan=${encodeURIComponent(planId)}&step=${step}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLogin = () => {
    setRoute('login');
    window.history.replaceState({}, '', '/?view=login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDashboard = () => {
    if (!firebaseUser || !profile) {
      openLogin();
      return;
    }
    setRoute('dashboard');
    window.history.replaceState({}, '', '/?view=dashboard');
  };

  // 1. Public Marketing Homepage ALWAYS opens first for visitors (never login-first)
  if (route === 'home') {
    return (
      <PublicWebsite
        currentUser={firebaseUser && profile ? profile : null}
        onNavigateLogin={openLogin}
        onNavigateDashboard={openDashboard}
        onChoosePlan={(planId) => openCheckout(planId, 'pay')}
        onOpenVerifyAccount={() => openCheckout(checkoutPlanId, 'status')}
      />
    );
  }

  // 2. Public Purchase, Payment Verification Tracker & Verified Account Activation
  if (route === 'checkout') {
    return (
      <CheckoutFlow
        initialPlanId={checkoutPlanId}
        initialStep={checkoutStep}
        onBackToHome={() => openHome()}
        onNavigateLogin={openLogin}
        onActivationSuccess={() => {
          setActiveTab('onboarding');
          setRoute('dashboard');
          window.history.replaceState({}, '', '/?view=dashboard');
        }}
      />
    );
  }

  // 3. Dedicated Login & Employee Onboarding Token Route
  if (route === 'login' || !firebaseUser || !profile) {
    if (!authReady && route === 'dashboard') {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#080C17] text-sm text-slate-400">
          Connecting to SocialPilot AI...
        </div>
      );
    }
    return (
      <AuthScreen
        onBackToHome={() => openHome()}
        onGoToPricing={() => openHome('pricing')}
        onGoToCheckoutActivate={() => openCheckout(checkoutPlanId, 'activate')}
      />
    );
  }

  // Strict account status enforcement (blocked / suspended / terminated)
  if (profile.accountStatus !== 'active') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#080C17] p-6 text-center">
        <div className="max-w-md rounded-xl border border-rose-500/30 bg-[#0D1426] p-8">
          <h1 className="text-xl font-bold text-white">Account Access Restricted</h1>
          <p className="mt-2 text-sm text-slate-400">
            Your SocialPilot AI account status is currently{' '}
            <strong className="text-rose-300">{profile.accountStatus}</strong>. Contact Lucky Sir or
            company administration for assistance.
          </p>
          <button
            type="button"
            onClick={signOut}
            className="mt-6 rounded-lg bg-blue-600 px-5 py-2 text-xs font-medium text-white hover:bg-blue-500"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Customer Office Dashboard Summary Metrics (strictly from real Firestore docs)
  const customerPending = editingRequests.filter((r) => r.status === 'Pending').length;
  const customerInProgress = editingRequests.filter(
    (r) => r.status === 'In Progress' || r.status === 'Under Review'
  ).length;
  const customerCompleted = editingRequests.filter((r) => r.status === 'Completed').length;
  const customerRevisions = editingRequests.filter((r) => r.status === 'Revision Requested').length;

  return (
    <div className="flex min-h-screen bg-[#080C17] text-slate-100">
      {/* Persistent Desktop Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/[0.08] bg-[#0A1020] transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-white">
            SocialPilot AI
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* User Role Identity */}
        <div className="border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2 text-xs text-purple-300">
            {isOwner && <Crown className="h-3.5 w-3.5 text-purple-400" />}
            <span>
              {isOwner
                ? t(lang, 'founderTitle')
                : profile.employeeId
                  ? profile.employeeId
                  : profile.subscriptionPlanName || 'Customer Workspace'}
            </span>
          </div>
          <div className="mt-0.5 truncate text-sm font-semibold text-white">
            {profile.displayName}
          </div>
          <div className="truncate text-xs text-slate-400">{profile.email}</div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-blue-600/20 text-white border border-blue-500/30'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                }`}
              >
                <span className={active ? 'text-cyan-400' : 'text-slate-500'}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Public Website, Language Toggle & Sign Out */}
        <div className="space-y-2 border-t border-white/[0.08] p-4">
          <button
            type="button"
            onClick={() => openHome()}
            className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-[#0D1426] px-3 py-2 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-white transition-colors"
          >
            <Globe className="h-3.5 w-3.5 text-cyan-400" />
            <span>Public Website</span>
          </button>

          <button
            type="button"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
            className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-[#0D1426] px-3 py-2 text-xs text-slate-300 hover:text-white"
          >
            <span className="inline-flex items-center gap-2">
              <Languages className="h-3.5 w-3.5 text-cyan-400" />
              <span>Language</span>
            </span>
            <span className="font-mono text-cyan-300">{lang === 'en' ? 'EN / हिन्दी' : 'हिन्दी / EN'}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await signOut();
              openHome();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-white/[0.04] hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t(lang, 'signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Contextual Workspace Header */}
        <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0A1020]/90 px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-400 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-xs text-slate-400">
              <span>SocialPilot AI</span>
              <span className="mx-2 text-slate-600">/</span>
              <span className="font-medium text-white">
                {navItems.find((i) => i.id === activeTab)?.label || 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isCustomer && !profile.onboardingCompleted && activeTab !== 'onboarding' && (
              <button
                type="button"
                onClick={() => setActiveTab('onboarding')}
                className="rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-900/40 whitespace-nowrap shrink-0"
              >
                Complete Onboarding
              </button>
            )}
            {isOwner && activeTab !== 'office' && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('office');
                  setSelectedDept('owner_cabin');
                }}
                className="rounded-lg bg-purple-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-purple-500 whitespace-nowrap shrink-0"
              >
                {t(lang, 'ownerCabin')}
              </button>
            )}
          </div>
        </header>

        {/* Main Active Workspace View */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-5 lg:p-7">
          {activeTab === 'office' && (
            <div className="space-y-5">
              {/* Customer Personal Office Real-Time KPI Row (Section 10) */}
              {isCustomer && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-xl border border-white/10 bg-[#0D1426] p-3.5">
                    <div className="text-[11px] text-slate-400">Editing Requests</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                      {editingRequests.length}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0D1426] p-3.5">
                    <div className="text-[11px] text-slate-400">Pending</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-amber-300 tabular-nums">
                      {customerPending}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0D1426] p-3.5">
                    <div className="text-[11px] text-slate-400">In Progress / Review</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-cyan-300 tabular-nums">
                      {customerInProgress}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0D1426] p-3.5">
                    <div className="text-[11px] text-slate-400">Completed</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-emerald-400 tabular-nums">
                      {customerCompleted}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0D1426] p-3.5">
                    <div className="text-[11px] text-slate-400">Revisions / AI Usage</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                      {customerRevisions} · {profile.aiUsageCount}/{profile.aiMonthlyQuota}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0D1426] p-3.5">
                    <div className="text-[11px] text-slate-400">Assigned Human Editor</div>
                    <div className="mt-1 truncate text-sm font-semibold text-blue-300">
                      {profile.assignedEditorName || 'Pending Assignment'}
                    </div>
                  </div>
                </div>
              )}

              {/* 3D/2D Virtual Office Stage + Optional Inspector */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className={selectedDept ? 'lg:col-span-8' : 'lg:col-span-12'}>
                  <div className="h-[620px]">
                    {officeView === '3d' ? (
                      <VirtualOffice3D
                        mode={isCustomer ? 'customer' : 'company'}
                        selectedDepartmentId={selectedDept}
                        onSelectDepartment={setSelectedDept}
                        onSwitchTo2D={() => setOfficeView('2d')}
                        employees={employees}
                        aiAgents={aiAgents}
                        customerName={profile.displayName}
                      />
                    ) : (
                      <VirtualOffice2D
                        mode={isCustomer ? 'customer' : 'company'}
                        selectedDepartmentId={selectedDept}
                        onSelectDepartment={setSelectedDept}
                        onSwitchTo3D={() => setOfficeView('3d')}
                        employees={employees}
                        aiAgents={aiAgents}
                        tasks={tasks}
                        editingRequests={editingRequests}
                      />
                    )}
                  </div>
                </div>

                {selectedDept && (
                  <div className="h-[620px] lg:col-span-4">
                    <OfficeInspectorPanel
                      departmentId={selectedDept}
                      currentUser={profile}
                      employees={employees}
                      aiAgents={aiAgents}
                      tasks={tasks}
                      editingRequests={editingRequests}
                      onClose={() => setSelectedDept(null)}
                      onNavigateModule={(tab) => setActiveTab(tab as WorkspaceTab)}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'control_room' && isOwner && (
            <OwnerControlRoom
              owner={profile}
              users={allUsers}
              payments={payments}
              editingRequests={editingRequests}
              supportTickets={supportTickets}
              aiAgents={aiAgents}
              tasks={tasks}
              connectionStatus={connectionStatus}
            />
          )}

          {activeTab === 'employees' && isOwner && (
            <EmployeeManagement
              owner={profile}
              employees={employees}
              invitations={invitations}
            />
          )}

          {activeTab === 'customers' && (isOwner || isManager) && (
            <CustomerManagement
              actor={profile}
              customers={customers}
              employees={employees}
              editingRequests={editingRequests}
            />
          )}

          {activeTab === 'employee_desk' && isEmployee && (
            <EmployeeDashboard
              employee={profile}
              assignedCustomers={customers}
              assignedTasks={tasks}
              assignedEdits={editingRequests}
              onOpenEditingTab={() => setActiveTab('editing')}
            />
          )}

          {activeTab === 'ai_studio' && (
            <AiContentStudio user={profile} aiAgents={aiAgents} />
          )}

          {activeTab === 'editing' && (
            <VideoEditingWorkspace
              currentUser={profile}
              editingRequests={editingRequests}
              editors={editors}
            />
          )}

          {activeTab === 'payments' && (
            <PaymentsWorkspace currentUser={profile} payments={payments} />
          )}

          {activeTab === 'instagram' && <InstagramConnectPanel user={profile} />}

          {activeTab === 'onboarding' && isCustomer && (
            <CustomerOnboardingForm customer={profile} />
          )}

          {activeTab === 'support' && (
            <SupportWorkspace currentUser={profile} tickets={supportTickets} />
          )}
        </main>

        <Footer />
      </div>
    </div>
  );
}

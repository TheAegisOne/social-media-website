import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from './firebase';
import type {
  AiAgent,
  AiAgentStatus,
  AiGenerationRecord,
  AuditLog,
  CompanyDepartmentId,
  CompanySettings,
  ContactInquiry,
  CustomerOnboarding,
  EditingRequest,
  EmailDeliveryLog,
  EmployeeInvitation,
  InstagramConnection,
  PaymentRequest,
  PaymentStatus,
  PublicPaymentSubmission,
  SupportTicket,
  TaskStatus,
  TicketStatus,
  UploadedFileRef,
  UserProfile,
  UserRole,
  WorkTask,
} from '../types/domain';
import { DEFAULT_COMPANY_SETTINGS, DESIGNATED_OWNER_EMAILS } from '../types/domain';

export async function getAuthHeader(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function logAudit(entry: {
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      ...entry,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function ensureUserProfile(firebaseUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
}): Promise<UserProfile> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existing = snap.data() as Partial<UserProfile>;
      const isDesignatedOwner =
        firebaseUser.email &&
        DESIGNATED_OWNER_EMAILS.includes(firebaseUser.email.toLowerCase());

      // Preserve all existing customer/employee fields without overwriting subscriptions or onboarding
      const merged: UserProfile = {
        uid: firebaseUser.uid,
        displayName:
          existing.displayName ||
          (isDesignatedOwner ? 'Lucky Sir' : firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User'),
        email: existing.email || firebaseUser.email || '',
        role: existing.role || (isDesignatedOwner ? 'owner' : 'customer'),
        isSuperAdmin: existing.isSuperAdmin ?? Boolean(isDesignatedOwner),
        accountStatus: existing.accountStatus || 'active',
        employeeId: existing.employeeId,
        jobTitle: existing.jobTitle || (isDesignatedOwner ? 'Founder & Owner' : undefined),
        department: existing.department || (isDesignatedOwner ? 'owner_cabin' : undefined),
        joiningDate: existing.joiningDate,
        permissions: existing.permissions,
        assignedManagerId: existing.assignedManagerId,
        assignedEditorId: existing.assignedEditorId,
        assignedEditorName: existing.assignedEditorName,
        subscriptionPlanId: existing.subscriptionPlanId,
        subscriptionPlanName: existing.subscriptionPlanName,
        subscriptionStatus: existing.subscriptionStatus || 'none',
        aiUsageCount: typeof existing.aiUsageCount === 'number' ? existing.aiUsageCount : 0,
        aiMonthlyQuota: typeof existing.aiMonthlyQuota === 'number' ? existing.aiMonthlyQuota : 15,
        onboardingCompleted: Boolean(existing.onboardingCompleted),
        onboarding: existing.onboarding,
        instagramConnection: existing.instagramConnection,
        createdAt: existing.createdAt || new Date().toISOString(),
        updatedAt: existing.updatedAt || new Date().toISOString(),
      };
      return merged;
    }

    const emailLower = (firebaseUser.email || '').toLowerCase();
    const isOwner = DESIGNATED_OWNER_EMAILS.includes(emailLower);
    const now = new Date().toISOString();

    const newProfile: UserProfile = {
      uid: firebaseUser.uid,
      displayName: isOwner
        ? 'Lucky Sir'
        : firebaseUser.displayName || emailLower.split('@')[0] || 'Creator',
      email: firebaseUser.email || '',
      role: isOwner ? 'owner' : 'customer',
      isSuperAdmin: isOwner,
      accountStatus: 'active',
      jobTitle: isOwner ? 'Founder & Owner' : undefined,
      department: isOwner ? 'owner_cabin' : undefined,
      subscriptionStatus: isOwner ? 'active' : 'none',
      aiUsageCount: 0,
      aiMonthlyQuota: isOwner ? 10000 : 15,
      onboardingCompleted: isOwner,
      createdAt: now,
      updatedAt: now,
    };

    const cleanDoc = Object.fromEntries(
      Object.entries(newProfile).filter(([, v]) => v !== undefined)
    );
    await setDoc(userRef, cleanDoc);
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
  }
}

export async function getCompanySettings(): Promise<CompanySettings> {
  try {
    const snap = await getDoc(doc(db, 'companySettings', 'main'));
    if (snap.exists()) {
      return { ...DEFAULT_COMPANY_SETTINGS, ...(snap.data() as Partial<CompanySettings>) };
    }
    return DEFAULT_COMPANY_SETTINGS;
  } catch {
    return DEFAULT_COMPANY_SETTINGS;
  }
}

export async function saveCompanySettings(
  settings: CompanySettings,
  actor: UserProfile
): Promise<void> {
  try {
    await setDoc(
      doc(db, 'companySettings', 'main'),
      { ...settings, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    // Sync public storefront catalog (plans, features, availability, active UPI QR details)
    try {
      const headers = await getAuthHeader();
      await fetch('/api/owner/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(settings),
      });
    } catch {
      // Non-fatal if storefront mirror is temporarily unreachable
    }
    await logAudit({
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_COMPANY_SETTINGS',
      targetType: 'companySettings',
      targetId: 'main',
      details: `Updated UPI QR/plans configuration (QR enabled: ${settings.qrPaymentsEnabled})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'companySettings/main');
  }
}

export async function uploadPrivateFile(
  file: File,
  storagePath: string
): Promise<UploadedFileRef> {
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file);
  const url = await getDownloadURL(storageRef);
  return {
    name: file.name,
    url,
    storagePath,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  };
}

// --- CUSTOMER ONBOARDING & INSTAGRAM ---
export async function saveCustomerOnboarding(
  uid: string,
  onboarding: CustomerOnboarding
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      onboarding,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function saveInstagramConnection(
  uid: string,
  conn: InstagramConnection
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      instagramConnection: conn,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// --- MANUAL UPI QR PAYMENTS (WITH DUPLICATE UTR PREVENTION) ---
export async function submitPaymentRequest(params: {
  customer: UserProfile;
  planId: string;
  planName: string;
  amountInr: number;
  utrNumber: string;
  paymentDate: string;
  screenshotFile: File;
}): Promise<PaymentRequest> {
  const normalizedUtr = params.utrNumber.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (normalizedUtr.length < 6) {
    throw new Error('UTR / reference number must be at least 6 alphanumeric characters.');
  }

  const utrRef = doc(db, 'utrRegistry', normalizedUtr);
  const existingUtr = await getDoc(utrRef);
  if (existingUtr.exists()) {
    throw new Error(
      `Duplicate UTR detected (${normalizedUtr}). This transaction reference has already been submitted.`
    );
  }

  const paymentRef = doc(collection(db, 'paymentRequests'));
  const safeFileName = params.screenshotFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `private/payments/${params.customer.uid}/${paymentRef.id}_${safeFileName}`;
  const uploaded = await uploadPrivateFile(params.screenshotFile, storagePath);

  const now = new Date().toISOString();
  const payload: Omit<PaymentRequest, 'id'> = {
    customerId: params.customer.uid,
    customerName: params.customer.displayName,
    customerEmail: params.customer.email,
    planId: params.planId,
    planName: params.planName,
    amountInr: params.amountInr,
    utrNumber: normalizedUtr,
    paymentDate: params.paymentDate,
    screenshotPath: uploaded.storagePath,
    screenshotUrl: uploaded.url,
    status: 'Pending',
    createdAt: now,
    updatedAt: now,
  };

  try {
    await runTransaction(db, async (tx) => {
      const check = await tx.get(utrRef);
      if (check.exists()) {
        throw new Error(`Duplicate UTR detected (${normalizedUtr}).`);
      }
      tx.set(utrRef, {
        utrNumber: normalizedUtr,
        customerId: params.customer.uid,
        paymentRequestId: paymentRef.id,
        createdAt: now,
      });
      tx.set(paymentRef, payload);
      tx.update(doc(db, 'users', params.customer.uid), {
        subscriptionStatus: 'pending',
        updatedAt: now,
      });
    });

    return { id: paymentRef.id, ...payload };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Duplicate UTR')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, 'paymentRequests');
  }
}

export async function reviewPaymentRequest(params: {
  payment: PaymentRequest;
  newStatus: PaymentStatus;
  reviewNotes: string;
  planQuota: number;
  actor: UserProfile;
}): Promise<void> {
  if (params.actor.role !== 'owner' && !params.actor.isSuperAdmin) {
    throw new Error('Only the Owner can verify or update payment statuses.');
  }

  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'paymentRequests', params.payment.id), {
      status: params.newStatus,
      reviewNotes: params.reviewNotes.slice(0, 500),
      reviewedBy: params.actor.uid,
      reviewedAt: now,
      updatedAt: now,
    });

    if (params.newStatus === 'Verified') {
      await updateDoc(doc(db, 'users', params.payment.customerId), {
        subscriptionPlanId: params.payment.planId,
        subscriptionPlanName: params.payment.planName,
        subscriptionStatus: 'active',
        aiMonthlyQuota: params.planQuota,
        updatedAt: now,
      });
    }

    await logAudit({
      actorUid: params.actor.uid,
      actorName: params.actor.displayName,
      actorRole: params.actor.role,
      action: `PAYMENT_${params.newStatus.toUpperCase().replace(/\s+/g, '_')}`,
      targetType: 'paymentRequests',
      targetId: params.payment.id,
      details: `Marked UTR ${params.payment.utrNumber} (₹${params.payment.amountInr}) as ${params.newStatus}. ${params.reviewNotes}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `paymentRequests/${params.payment.id}`);
  }
}

// --- MANUAL VIDEO EDITING WORKFLOW ---
export async function createEditingRequest(params: {
  customer: UserProfile;
  title: string;
  instructions: string;
  files: File[];
  deadline?: string;
}): Promise<EditingRequest> {
  const reqRef = doc(collection(db, 'editingRequests'));
  const rawFiles: UploadedFileRef[] = [];

  for (const file of params.files) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const uploaded = await uploadPrivateFile(
      file,
      `private/editing/${params.customer.uid}/${reqRef.id}/raw/${Date.now()}_${safeName}`
    );
    rawFiles.push(uploaded);
  }

  const now = new Date().toISOString();
  const payload: Omit<EditingRequest, 'id'> = {
    customerId: params.customer.uid,
    customerName: params.customer.displayName,
    title: params.title.trim().slice(0, 160),
    instructions: params.instructions.trim().slice(0, 4000),
    rawFiles,
    editedVersions: [],
    revisionHistory: [],
    assignedEditorId: params.customer.assignedEditorId,
    assignedEditorName: params.customer.assignedEditorName,
    assignedManagerId: params.customer.assignedManagerId,
    status: 'Pending',
    deadline: params.deadline || '',
    createdAt: now,
    updatedAt: now,
  };

  const clean = Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined));
  try {
    await setDoc(reqRef, clean);
    return { id: reqRef.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'editingRequests');
  }
}

export async function assignEditingRequest(params: {
  requestId: string;
  editorUid: string;
  editorName: string;
  deadline?: string;
  actor: UserProfile;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'editingRequests', params.requestId), {
      assignedEditorId: params.editorUid,
      assignedEditorName: params.editorName,
      deadline: params.deadline ?? '',
      status: 'In Progress',
      updatedAt: new Date().toISOString(),
    });
    await logAudit({
      actorUid: params.actor.uid,
      actorName: params.actor.displayName,
      actorRole: params.actor.role,
      action: 'ASSIGN_VIDEO_EDITOR',
      targetType: 'editingRequests',
      targetId: params.requestId,
      details: `Assigned human video editor ${params.editorName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `editingRequests/${params.requestId}`);
  }
}

export async function uploadEditedVideoVersion(params: {
  request: EditingRequest;
  file: File;
  notes: string;
  actor: UserProfile;
}): Promise<void> {
  const version = (params.request.editedVersions?.length || 0) + 1;
  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const uploaded = await uploadPrivateFile(
    params.file,
    `private/editing/${params.request.customerId}/${params.request.id}/v${version}_${safeName}`
  );
  uploaded.version = version;
  uploaded.uploadedBy = params.actor.displayName;
  uploaded.notes = params.notes.trim().slice(0, 500);

  const nextVersions = [...(params.request.editedVersions || []), uploaded];
  try {
    await updateDoc(doc(db, 'editingRequests', params.request.id), {
      editedVersions: nextVersions,
      status: 'Under Review',
      updatedAt: new Date().toISOString(),
    });
    await logAudit({
      actorUid: params.actor.uid,
      actorName: params.actor.displayName,
      actorRole: params.actor.role,
      action: 'UPLOAD_EDITED_VIDEO',
      targetType: 'editingRequests',
      targetId: params.request.id,
      details: `Uploaded offline-edited version v${version}: ${params.file.name}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `editingRequests/${params.request.id}`);
  }
}

export async function customerReviewEditingRequest(params: {
  request: EditingRequest;
  approve: boolean;
  revisionNote?: string;
  customer: UserProfile;
}): Promise<void> {
  const now = new Date().toISOString();
  const nextRevisions = params.approve
    ? params.request.revisionHistory || []
    : [
        ...(params.request.revisionHistory || []),
        {
          note: (params.revisionNote || 'Revision requested by customer').trim().slice(0, 1000),
          requestedBy: params.customer.displayName,
          createdAt: now,
        },
      ];

  try {
    await updateDoc(doc(db, 'editingRequests', params.request.id), {
      status: params.approve ? 'Completed' : 'Revision Requested',
      revisionHistory: nextRevisions,
      updatedAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `editingRequests/${params.request.id}`);
  }
}

export async function updateEditingStatus(
  requestId: string,
  status: TaskStatus,
  progressPercent?: number
): Promise<void> {
  try {
    const update: Record<string, unknown> = {
      status,
      updatedAt: new Date().toISOString(),
    };
    if (typeof progressPercent === 'number') {
      update.progressPercent = Math.max(0, Math.min(100, Math.round(progressPercent)));
    }
    await updateDoc(doc(db, 'editingRequests', requestId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `editingRequests/${requestId}`);
  }
}

// --- AI AGENTS (OWNER CONFIGURABLE — REAL STATUS ONLY) ---
export async function saveAiAgent(
  agent: Omit<AiAgent, 'id' | 'updatedAt'> & { id?: string },
  actor: UserProfile
): Promise<string> {
  const now = new Date().toISOString();
  try {
    if (agent.id) {
      await updateDoc(doc(db, 'aiAgents', agent.id), {
        name: agent.name.trim().slice(0, 100),
        specialty: agent.specialty.trim().slice(0, 120),
        department: agent.department,
        assignedTask: agent.assignedTask.trim().slice(0, 240),
        status: agent.status,
        totalRuns: agent.totalRuns,
        updatedAt: now,
      });
      return agent.id;
    }
    const created = await addDoc(collection(db, 'aiAgents'), {
      name: agent.name.trim().slice(0, 100),
      specialty: agent.specialty.trim().slice(0, 120),
      department: agent.department,
      assignedTask: agent.assignedTask.trim().slice(0, 240),
      status: agent.status,
      totalRuns: 0,
      updatedAt: now,
    });
    await logAudit({
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'CREATE_AI_AGENT',
      targetType: 'aiAgents',
      targetId: created.id,
      details: `Configured AI agent ${agent.name} in ${agent.department}`,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'aiAgents');
  }
}

export async function recordAiGeneration(params: {
  customerId: string;
  record: Omit<AiGenerationRecord, 'id'>;
  agentId?: string;
}): Promise<string> {
  try {
    const created = await addDoc(collection(db, 'aiGenerations'), params.record);
    await updateDoc(doc(db, 'users', params.customerId), {
      aiUsageCount: increment(1),
      updatedAt: new Date().toISOString(),
    });
    if (params.agentId) {
      await updateDoc(doc(db, 'aiAgents', params.agentId), {
        status: params.record.status === 'Completed' ? 'Completed' : 'Needs Attention',
        totalRuns: increment(1),
        lastRunAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'aiGenerations');
  }
}

export async function setAiAgentStatus(agentId: string, status: AiAgentStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'aiAgents', agentId), {
      status,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Non-blocking status sync
  }
}

// --- EMPLOYEE INVITATIONS & PERMANENT SP-EMP-XXXX IDS ---
export async function generateNextEmployeeId(): Promise<string> {
  try {
    const snap = await getDocs(query(collection(db, 'employeeDirectory'), limit(500)));
    let maxNum = 1000;
    snap.forEach((d) => {
      const id = d.id;
      const match = /^SP-EMP-(\d{4})$/.exec(id);
      if (match) {
        const n = Number(match[1]);
        if (n > maxNum) maxNum = n;
      }
    });
    return `SP-EMP-${String(maxNum + 1).padStart(4, '0')}`;
  } catch {
    const rand = Math.floor(1000 + Math.random() * 8999);
    return `SP-EMP-${rand}`;
  }
}

export async function createEmployeeInvitation(params: {
  employeeName: string;
  email: string;
  role: 'manager' | 'video_editor' | 'social_media_manager' | 'customer_support';
  jobTitle: string;
  department: CompanyDepartmentId;
  joiningDate: string;
  authorizedRepresentative: string;
  joiningLetterApproved: boolean;
  actor: UserProfile;
}): Promise<{ invitation: EmployeeInvitation; rawToken: string; inviteUrl: string }> {
  const headers = await getAuthHeader();
  const tokenResp = await fetch('/api/invitations/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
  });
  if (!tokenResp.ok) {
    throw new Error('Failed to generate cryptographic invitation token.');
  }
  const { rawToken, tokenHash, expiresAt } = (await tokenResp.json()) as {
    rawToken: string;
    tokenHash: string;
    expiresAt: string;
  };

  const employeeId = await generateNextEmployeeId();
  const now = new Date().toISOString();

  const invitation: EmployeeInvitation = {
    tokenHash,
    employeeId,
    employeeName: params.employeeName.trim().slice(0, 120),
    email: params.email.trim().toLowerCase(),
    role: params.role,
    jobTitle: params.jobTitle.trim().slice(0, 100),
    department: params.department,
    joiningDate: params.joiningDate,
    authorizedRepresentative: params.authorizedRepresentative.trim() || 'Lucky Sir',
    joiningLetterApproved: params.joiningLetterApproved,
    status: 'pending',
    expiresAt,
    createdBy: params.actor.uid,
    createdAt: now,
  };

  try {
    await setDoc(doc(db, 'employeeInvitations', tokenHash), invitation);
    await setDoc(doc(db, 'employeeDirectory', employeeId), {
      employeeId,
      email: invitation.email,
      role: invitation.role,
      status: 'pending',
    });

    await logAudit({
      actorUid: params.actor.uid,
      actorName: params.actor.displayName,
      actorRole: params.actor.role,
      action: 'CREATE_EMPLOYEE_INVITATION',
      targetType: 'employeeInvitations',
      targetId: employeeId,
      details: `Issued permanent ID ${employeeId} for ${invitation.employeeName} (${invitation.role})`,
    });

    const inviteUrl = `${window.location.origin}/?invite=${encodeURIComponent(rawToken)}`;
    return { invitation, rawToken, inviteUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'employeeInvitations');
  }
}

export async function lookupEmailByEmployeeId(employeeId: string): Promise<string | null> {
  const normalized = employeeId.trim().toUpperCase();
  if (!/^SP-EMP-\d{4}$/.test(normalized)) return null;
  try {
    const snap = await getDoc(doc(db, 'employeeDirectory', normalized));
    if (!snap.exists()) return null;
    const data = snap.data() as { email?: string; status?: string };
    if (data.status === 'terminated' || data.status === 'suspended') {
      throw new Error(`Employee account ${normalized} is currently ${data.status}. Contact administration.`);
    }
    return data.email || null;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Employee account')) {
      throw error;
    }
    return null;
  }
}

// --- SUPPORT TICKETS & TASKS ---
export async function createSupportTicket(params: {
  customer: UserProfile;
  subject: string;
  category: string;
  message: string;
}): Promise<SupportTicket> {
  const now = new Date().toISOString();
  const payload: Omit<SupportTicket, 'id'> = {
    customerId: params.customer.uid,
    customerName: params.customer.displayName,
    subject: params.subject.trim().slice(0, 160),
    category: params.category.trim().slice(0, 60),
    message: params.message.trim().slice(0, 3000),
    status: 'Open',
    replies: [],
    createdAt: now,
    updatedAt: now,
  };
  try {
    const created = await addDoc(collection(db, 'supportTickets'), payload);
    return { id: created.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'supportTickets');
  }
}

export async function replySupportTicket(params: {
  ticket: SupportTicket;
  message: string;
  actor: UserProfile;
  nextStatus?: TicketStatus;
}): Promise<void> {
  const now = new Date().toISOString();
  const nextReplies = [
    ...(params.ticket.replies || []),
    {
      senderUid: params.actor.uid,
      senderName: params.actor.displayName,
      senderRole: params.actor.role,
      message: params.message.trim().slice(0, 2000),
      createdAt: now,
    },
  ];
  try {
    await updateDoc(doc(db, 'supportTickets', params.ticket.id), {
      replies: nextReplies,
      status: params.nextStatus || params.ticket.status,
      updatedAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${params.ticket.id}`);
  }
}

export async function createWorkTask(params: {
  title: string;
  description: string;
  department: CompanyDepartmentId;
  assignedToUid?: string;
  assignedToName?: string;
  customerId?: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  deadline?: string;
  actor: UserProfile;
}): Promise<WorkTask> {
  const now = new Date().toISOString();
  const payload: Omit<WorkTask, 'id'> = {
    title: params.title.trim().slice(0, 180),
    description: params.description.trim().slice(0, 2000),
    department: params.department,
    assignedToUid: params.assignedToUid || '',
    assignedToName: params.assignedToName || '',
    customerId: params.customerId || '',
    priority: params.priority,
    status: 'Pending',
    deadline: params.deadline || '',
    createdBy: params.actor.uid,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const created = await addDoc(collection(db, 'tasks'), payload);
    await logAudit({
      actorUid: params.actor.uid,
      actorName: params.actor.displayName,
      actorRole: params.actor.role,
      action: 'CREATE_TASK',
      targetType: 'tasks',
      targetId: created.id,
      details: `Created task "${payload.title}" in ${payload.department}`,
    });
    return { id: created.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'tasks');
  }
}

export async function updateWorkTaskStatus(taskId: string, status: TaskStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      status,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tasks/${taskId}`);
  }
}

// --- OWNER ADMIN USER MANAGEMENT ---
export async function ownerUpdateUser(params: {
  targetUid: string;
  updates: Partial<UserProfile>;
  actor: UserProfile;
  auditSummary: string;
}): Promise<void> {
  if (params.actor.role !== 'owner' && !params.actor.isSuperAdmin) {
    throw new Error('Only the Owner can modify user roles, access status, or Super Admin privileges.');
  }
  try {
    const clean = Object.fromEntries(
      Object.entries({ ...params.updates, updatedAt: new Date().toISOString() }).filter(
        ([, v]) => v !== undefined
      )
    );
    await updateDoc(doc(db, 'users', params.targetUid), clean);

    if (params.updates.accountStatus && params.updates.employeeId) {
      await updateDoc(doc(db, 'employeeDirectory', params.updates.employeeId), {
        status: params.updates.accountStatus,
      }).catch(() => {});
    }

    await logAudit({
      actorUid: params.actor.uid,
      actorName: params.actor.displayName,
      actorRole: params.actor.role,
      action: 'OWNER_UPDATE_USER',
      targetType: 'users',
      targetId: params.targetUid,
      details: params.auditSummary,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.targetUid}`);
  }
}

export async function sendCompanyEmail(params: {
  to: string;
  template:
    | 'employee_invitation'
    | 'joining_letter'
    | 'password_setup'
    | 'account_activation'
    | 'password_reset'
    | 'account_suspension';
  payload: Record<string, string>;
  attachment?: {
    filename: string;
    contentBase64: string;
  };
}): Promise<{
  sent: boolean;
  configured: boolean;
  status: 'sent' | 'failed' | 'config_required';
  providerMessageId?: string | null;
  error?: string;
}> {
  const headers = await getAuthHeader();
  const resp = await fetch('/api/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  const data = (await resp.json()) as {
    sent?: boolean;
    configured?: boolean;
    status?: 'sent' | 'failed' | 'config_required';
    providerMessageId?: string | null;
    error?: string;
  };

  const finalStatus: 'sent' | 'failed' | 'config_required' =
    data.status || (data.sent ? 'sent' : data.configured ? 'failed' : 'config_required');

  // Record email delivery attempt in Firestore emailDeliveryLogs for Owner visibility
  if (auth.currentUser) {
    try {
      await addDoc(collection(db, 'emailDeliveryLogs'), {
        recipientEmail: params.to.trim().toLowerCase(),
        recipientName: params.payload.employeeName || '',
        employeeId: params.payload.employeeId || '',
        template: params.template,
        hasPdfAttachment: Boolean(params.attachment?.contentBase64),
        attachmentFilename: params.attachment?.filename || '',
        status: finalStatus,
        providerMessageId: data.providerMessageId || '',
        errorMessage: data.error || '',
        actorUid: auth.currentUser.uid,
        actorEmail: auth.currentUser.email || '',
        createdAt: new Date().toISOString(),
      });
    } catch {
      // Non-blocking fallback (server also persists .data/email_logs.json)
    }
  }

  return {
    sent: Boolean(data.sent),
    configured: Boolean(data.configured),
    status: finalStatus,
    providerMessageId: data.providerMessageId,
    error: data.error,
  };
}

export async function fetchEmailDeliveryLogs(): Promise<EmailDeliveryLog[]> {
  const combined: EmailDeliveryLog[] = [];
  const seen = new Set<string>();

  try {
    const snap = await getDocs(
      query(collection(db, 'emailDeliveryLogs'), orderBy('createdAt', 'desc'), limit(100))
    );
    snap.docs.forEach((d) => {
      const item = { id: d.id, ...(d.data() as Omit<EmailDeliveryLog, 'id'>) };
      const key = `${item.recipientEmail}|${item.template}|${item.createdAt.slice(0, 19)}`;
      seen.add(key);
      combined.push(item);
    });
  } catch {
    // Firestore log read may be empty or rules pending deployment
  }

  try {
    const headers = await getAuthHeader();
    const resp = await fetch('/api/owner/email-logs', { headers });
    if (resp.ok) {
      const json = (await resp.json()) as { logs?: EmailDeliveryLog[] };
      for (const log of json.logs || []) {
        const key = `${log.recipientEmail}|${log.template}|${log.createdAt.slice(0, 19)}`;
        if (!seen.has(key)) {
          seen.add(key);
          combined.push(log);
        }
      }
    }
  } catch {
    // Non-fatal
  }

  return combined.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// --- PUBLIC STOREFRONT CATALOG, MANUAL UPI CHECKOUT & OWNER QUEUE ---
export async function fetchPublicCatalog(): Promise<CompanySettings> {
  try {
    const resp = await fetch('/api/public/catalog');
    if (resp.ok) {
      const data = (await resp.json()) as Partial<CompanySettings>;
      return { ...DEFAULT_COMPANY_SETTINGS, ...data };
    }
  } catch {
    // Fall back to default catalog
  }
  return DEFAULT_COMPANY_SETTINGS;
}

export async function submitPublicPayment(params: {
  customerName: string;
  customerEmail: string;
  planId: string;
  utrNumber: string;
  paymentDate: string;
  screenshotDataUrl: string;
}): Promise<{ submission: PublicPaymentSubmission; message: string }> {
  const resp = await fetch('/api/public/payments/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await resp.json()) as {
    submission?: PublicPaymentSubmission;
    message?: string;
    error?: string;
  };
  if (!resp.ok || !json.submission) {
    throw new Error(json.error || 'Failed to submit payment proof.');
  }
  return {
    submission: json.submission,
    message: json.message || 'Payment proof submitted for Owner verification.',
  };
}

export async function checkPublicPaymentStatus(
  email: string,
  utr: string
): Promise<{
  found: boolean;
  status?: PaymentStatus;
  planId?: string;
  planName?: string;
  amountInr?: number;
  customerName?: string;
  reviewNotes?: string;
  canCreateAccount?: boolean;
  claimed?: boolean;
  submittedAt?: string;
  reviewedAt?: string;
}> {
  const qs = new URLSearchParams({
    email: email.trim().toLowerCase(),
    utr: utr.trim().toUpperCase(),
  });
  const resp = await fetch(`/api/public/payments/status?${qs.toString()}`);
  const json = await resp.json();
  if (!resp.ok) {
    throw new Error(json.error || 'Could not check payment status.');
  }
  return json;
}

export async function verifyPublicPaymentForActivation(params: {
  email: string;
  utr: string;
}): Promise<{
  submissionId: string;
  customerName: string;
  customerEmail: string;
  planId: string;
  planName: string;
  amountInr: number;
  monthlyAiQuota: number;
  utrNumber: string;
  paymentDate: string;
  claimSecret: string;
}> {
  const resp = await fetch('/api/public/payments/verify-activation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = await resp.json();
  if (!resp.ok) {
    throw new Error(json.error || 'Payment is not verified for account creation.');
  }
  return json;
}

export async function completePublicPaymentClaim(params: {
  submissionId: string;
  claimSecret: string;
}): Promise<void> {
  const headers = await getAuthHeader();
  const resp = await fetch('/api/public/payments/complete-claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  if (!resp.ok) {
    const json = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error || 'Could not finalize verified payment claim.');
  }
}

export async function fetchOwnerPublicPayments(): Promise<PublicPaymentSubmission[]> {
  const headers = await getAuthHeader();
  const resp = await fetch('/api/owner/public-payments', { headers });
  if (!resp.ok) return [];
  const json = (await resp.json()) as { payments?: PublicPaymentSubmission[] };
  return json.payments || [];
}

export async function reviewOwnerPublicPayment(params: {
  id: string;
  status: PaymentStatus;
  reviewNotes: string;
}): Promise<PublicPaymentSubmission> {
  const headers = await getAuthHeader();
  const resp = await fetch(`/api/owner/public-payments/${encodeURIComponent(params.id)}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ status: params.status, reviewNotes: params.reviewNotes }),
  });
  const json = (await resp.json()) as { payment?: PublicPaymentSubmission; error?: string };
  if (!resp.ok || !json.payment) {
    throw new Error(json.error || 'Failed to update public payment status.');
  }
  return json.payment;
}

export async function fetchOwnerPaymentScreenshotBlobUrl(id: string): Promise<string> {
  const headers = await getAuthHeader();
  const resp = await fetch(`/api/owner/public-payments/${encodeURIComponent(id)}/screenshot`, {
    headers,
  });
  if (!resp.ok) {
    throw new Error('Unable to load private payment proof screenshot.');
  }
  const blob = await resp.blob();
  return URL.createObjectURL(blob);
}

export async function submitContactInquiry(params: {
  name: string;
  email: string;
  instagramHandle?: string;
  topic: string;
  message: string;
}): Promise<void> {
  const resp = await fetch('/api/public/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await resp.json().catch(() => ({}))) as { error?: string };
  if (!resp.ok) {
    throw new Error(json.error || 'Could not submit inquiry.');
  }
}

export async function fetchOwnerInquiries(): Promise<ContactInquiry[]> {
  const headers = await getAuthHeader();
  const resp = await fetch('/api/owner/inquiries', { headers });
  if (!resp.ok) return [];
  const json = (await resp.json()) as { inquiries?: ContactInquiry[] };
  return json.inquiries || [];
}

// Scoped query helpers
export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

export async function fetchCustomerAiHistory(customerId: string): Promise<AiGenerationRecord[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'aiGenerations'),
        where('customerId', '==', customerId),
        limit(40)
      )
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AiGenerationRecord, 'id'>) }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'aiGenerations');
  }
}

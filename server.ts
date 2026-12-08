import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

// Public Firebase Web API Key for socialpilot-ai-f2139 (used only to call Firebase Identity Toolkit token lookup)
const FIREBASE_WEB_API_KEY =
  process.env.FIREBASE_WEB_API_KEY || 'AIzaSyBSiiGXVvc9vBPEFmRl7gr8LDt5RNIATAw';

const META_SCOPES = [
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_insights',
  'pages_show_list',
  'pages_read_engagement',
];

const DESIGNATED_OWNER_EMAILS = ['lk2008ksr@gmail.com'];

// Private server-side storage directory (excluded from dist/, public/, and git)
const DATA_DIR = path.resolve(__dirname, '.data');
const SCREENSHOTS_DIR = path.resolve(DATA_DIR, 'screenshots');
const CATALOG_FILE = path.resolve(DATA_DIR, 'catalog.json');
const PUBLIC_PAYMENTS_FILE = path.resolve(DATA_DIR, 'public_payments.json');
const EMAIL_LOGS_FILE = path.resolve(DATA_DIR, 'email_logs.json');
const INQUIRIES_FILE = path.resolve(DATA_DIR, 'inquiries.json');

interface ServerPlan {
  id: string;
  name: string;
  audience: string;
  priceInr: number;
  monthlyAiQuota: number;
  monthlyEdits: number;
  features: string[];
  available?: boolean;
}

interface ServerCatalog {
  companyName: string;
  founderName: string;
  upiQrUrl: string;
  upiReceiverName: string;
  upiId: string;
  qrPaymentsEnabled: boolean;
  plans: ServerPlan[];
  updatedAt: string;
}

interface ServerPublicPayment {
  id: string;
  customerName: string;
  customerEmail: string;
  planId: string;
  planName: string;
  amountInr: number;
  monthlyAiQuota: number;
  utrNumber: string;
  paymentDate: string;
  screenshotFile: string;
  screenshotMime: string;
  status: 'Pending' | 'Under Review' | 'Verified' | 'Rejected' | 'Suspicious';
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  claimSecret?: string;
  claimed: boolean;
  claimedByUid?: string;
  claimedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface ServerEmailLog {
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

interface ServerContactInquiry {
  id: string;
  name: string;
  email: string;
  instagramHandle?: string;
  topic: string;
  message: string;
  createdAt: string;
}

const DEFAULT_SERVER_CATALOG: ServerCatalog = {
  companyName: 'SocialPilot AI',
  founderName: 'Lucky Sir',
  upiQrUrl: '',
  upiReceiverName: 'Lucky Sir — SocialPilot AI',
  upiId: 'socialpilot@upi',
  qrPaymentsEnabled: true,
  plans: [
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
  ],
  updatedAt: new Date().toISOString(),
};

function ensureDataDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile<T>(filePath: string, data: T): void {
  ensureDataDirs();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function sanitizePublicPayment(p: ServerPublicPayment) {
  return {
    id: p.id,
    customerName: p.customerName,
    customerEmail: p.customerEmail,
    planId: p.planId,
    planName: p.planName,
    amountInr: p.amountInr,
    monthlyAiQuota: p.monthlyAiQuota,
    utrNumber: p.utrNumber,
    paymentDate: p.paymentDate,
    hasScreenshot: Boolean(p.screenshotFile),
    screenshotMime: p.screenshotMime,
    status: p.status,
    reviewNotes: p.reviewNotes || '',
    reviewedBy: p.reviewedBy || '',
    reviewedAt: p.reviewedAt || '',
    claimed: p.claimed,
    claimedByUid: p.claimedByUid || '',
    claimedAt: p.claimedAt || '',
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

function recordServerEmailLog(entry: Omit<ServerEmailLog, 'id' | 'createdAt'>): ServerEmailLog {
  const logs = readJsonFile<ServerEmailLog[]>(EMAIL_LOGS_FILE, []);
  const item: ServerEmailLog = {
    id: crypto.randomUUID(),
    ...entry,
    createdAt: new Date().toISOString(),
  };
  logs.unshift(item);
  writeJsonFile(EMAIL_LOGS_FILE, logs.slice(0, 500));
  return item;
}

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAppBaseUrl(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && configured !== 'MY_APP_URL') {
    return configured;
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthedRequest extends Request {
  verifiedUser?: VerifiedUser;
}

async function requireFirebaseAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }
  const idToken = header.slice(7).trim();
  if (!idToken || idToken.length > 8192) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!resp.ok) {
      res.status(401).json({ error: 'Invalid or expired Firebase session token.' });
      return;
    }

    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const account = data.users?.[0];
    if (!account || !account.localId || account.disabled) {
      res.status(401).json({ error: 'Authenticated account not found or disabled.' });
      return;
    }

    req.verifiedUser = {
      uid: account.localId,
      email: account.email || '',
      emailVerified: Boolean(account.emailVerified),
    };
    next();
  } catch (err) {
    console.error('Firebase token verification error:', err);
    res.status(502).json({ error: 'Unable to verify Firebase session token.' });
  }
}

async function requireOwnerAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  await requireFirebaseAuth(req, res, () => {
    const email = (req.verifiedUser?.email || '').toLowerCase();
    if (!DESIGNATED_OWNER_EMAILS.includes(email)) {
      res.status(403).json({ error: 'Owner authorization required.' });
      return;
    }
    next();
  });
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildEmailHtml(
  template: string,
  payload: Record<string, string>
): { subject: string; html: string } {
  const empName = escapeHtml(payload.employeeName || 'Team Member');
  const empId = escapeHtml(payload.employeeId || '');
  const jobTitle = escapeHtml(payload.jobTitle || '');
  const department = escapeHtml(payload.department || '');
  const joiningDate = escapeHtml(payload.joiningDate || '');
  const inviteUrl = escapeHtml(payload.inviteUrl || '');
  const rep = escapeHtml(payload.authorizedRepresentative || 'Lucky Sir');
  const reason = escapeHtml(payload.reason || 'Administrative review');

  const wrap = (title: string, body: string) => `
    <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; background:#080C17; color:#E2E8F0; padding:32px; max-width:620px; margin:0 auto; border-radius:12px;">
      <div style="border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:16px; margin-bottom:24px;">
        <h2 style="margin:0; color:#FFFFFF; font-size:20px;">SocialPilot AI</h2>
        <p style="margin:4px 0 0; color:#94A3B8; font-size:12px;">${title}</p>
      </div>
      ${body}
      <div style="border-top:1px solid rgba(255,255,255,0.1); margin-top:28px; padding-top:16px; color:#64748B; font-size:11px;">
        © 2026 SocialPilot AI. All Rights Reserved. Proprietary Software. Developed &amp; Maintained by TheAegisOne.
      </div>
    </div>
  `;

  switch (template) {
    case 'employee_invitation':
      return {
        subject: `SocialPilot AI — Employee Invitation & Onboarding (${empId})`,
        html: wrap(
          'Employee Onboarding Invitation',
          `<p>Hello ${empName},</p>
           <p>You have been invited to join <strong>SocialPilot AI</strong> as <strong>${jobTitle}</strong> in the <strong>${department}</strong> department.</p>
           <p><strong>Permanent Employee ID:</strong> ${empId}<br/><strong>Joining Date:</strong> ${joiningDate}</p>
           <p>Use your single-use, time-limited link below to set your private password and activate your role-based workspace:</p>
           <p style="margin:20px 0;"><a href="${inviteUrl}" style="background:#3B82F6; color:#FFFFFF; padding:12px 20px; border-radius:8px; text-decoration:none; font-weight:600;">Complete Password Setup</a></p>
           <p style="color:#94A3B8; font-size:12px;">For your security, this link expires in 48 hours and can only be used once. SocialPilot AI never sends default passwords by email.</p>
           <p>Authorized Representative: ${rep}, Founder &amp; Owner</p>`
        ),
      };
    case 'joining_letter':
      return {
        subject: `Official Joining Letter — SocialPilot AI (${empId})`,
        html: wrap(
          'Official Joining Letter',
          `<p>Dear ${empName},</p>
           <p>Please find your confirmed appointment details for SocialPilot AI:</p>
           <ul style="line-height:1.8;">
             <li><strong>Employee ID:</strong> ${empId}</li>
             <li><strong>Designation:</strong> ${jobTitle}</li>
             <li><strong>Department:</strong> ${department}</li>
             <li><strong>Joining Date:</strong> ${joiningDate}</li>
             <li><strong>Authorized Representative:</strong> ${rep} (Founder &amp; Owner)</li>
           </ul>
           ${inviteUrl ? `<p><a href="${inviteUrl}" style="color:#38BDF8;">Activate your employee account</a></p>` : ''}`
        ),
      };
    case 'password_setup':
      return {
        subject: `Set Your Password — SocialPilot AI (${empId})`,
        html: wrap(
          'Secure Password Setup',
          `<p>Hello ${empName},</p>
           <p>Complete your secure password setup using the single-use onboarding link below:</p>
           <p><a href="${inviteUrl}" style="background:#3B82F6; color:#FFFFFF; padding:10px 18px; border-radius:8px; text-decoration:none;">Set Private Password</a></p>`
        ),
      };
    case 'account_activation':
      return {
        subject: `Account Activated — Welcome to SocialPilot AI (${empId})`,
        html: wrap(
          'Account Activation Confirmation',
          `<p>Hello ${empName},</p>
           <p>Your SocialPilot AI employee account (<strong>${empId}</strong>) is now active. You may sign in using your Employee ID or registered official email.</p>`
        ),
      };
    case 'password_reset':
      return {
        subject: 'Password Reset Request — SocialPilot AI',
        html: wrap(
          'Password Reset',
          `<p>Hello ${empName},</p>
           <p>A password reset was requested for your SocialPilot AI account. Use the official Firebase password reset email sent to your registered address to choose a new password.</p>`
        ),
      };
    case 'account_suspension':
      return {
        subject: `Account Status Notice — SocialPilot AI (${empId})`,
        html: wrap(
          'Account Suspension Notice',
          `<p>Hello ${empName},</p>
           <p>Your SocialPilot AI access (${empId}) has been suspended by company administration. Reason: ${reason}. Please contact Lucky Sir or Administration for clarification.</p>`
        ),
      };
    default:
      return {
        subject: 'SocialPilot AI Notification',
        html: wrap('Official Communication', `<p>Hello ${empName},</p><p>${reason}</p>`),
      };
  }
}

async function startServer(): Promise<void> {
  ensureDataDirs();
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  // Larger body parser strictly scoped to screenshot submission and PDF email attachments
  app.use('/api/public/payments/submit', express.json({ limit: '8mb' }));
  app.use('/api/email/send', express.json({ limit: '6mb' }));
  app.use(express.json({ limit: '1mb' }));

  // Rate limiters
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
  });

  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'AI generation rate limit reached. Please try again in a minute.' },
  });

  const publicSubmitLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many submissions. Please wait a minute and try again.' },
  });

  app.use('/api/', apiLimiter);

  // 0. Public Storefront Catalog, Manual UPI Checkout, Verification Status & Contact Inquiries
  app.get('/api/public/catalog', (_req: Request, res: Response) => {
    const catalog = readJsonFile<ServerCatalog>(CATALOG_FILE, DEFAULT_SERVER_CATALOG);
    res.json(catalog);
  });

  app.post('/api/owner/catalog', requireOwnerAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const plans: ServerPlan[] = Array.isArray(body.plans)
      ? body.plans.slice(0, 12).map((p: Record<string, unknown>, idx: number) => ({
          id: String(p.id || `plan_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || `plan_${idx + 1}`,
          name: String(p.name || 'Plan').trim().slice(0, 80),
          audience: String(p.audience || '').trim().slice(0, 180),
          priceInr: Math.max(0, Math.min(1000000, Number(p.priceInr) || 0)),
          monthlyAiQuota: Math.max(0, Math.min(100000, Number(p.monthlyAiQuota) || 0)),
          monthlyEdits: Math.max(0, Math.min(1000, Number(p.monthlyEdits) || 0)),
          available: p.available !== false,
          features: Array.isArray(p.features)
            ? p.features.map((f) => String(f).trim().slice(0, 160)).filter(Boolean).slice(0, 12)
            : [],
        }))
      : DEFAULT_SERVER_CATALOG.plans;

    const updated: ServerCatalog = {
      companyName: 'SocialPilot AI',
      founderName: 'Lucky Sir',
      upiQrUrl: typeof body.upiQrUrl === 'string' ? body.upiQrUrl.trim().slice(0, 2048) : '',
      upiReceiverName:
        typeof body.upiReceiverName === 'string'
          ? body.upiReceiverName.trim().slice(0, 120)
          : DEFAULT_SERVER_CATALOG.upiReceiverName,
      upiId:
        typeof body.upiId === 'string'
          ? body.upiId.trim().slice(0, 120)
          : DEFAULT_SERVER_CATALOG.upiId,
      qrPaymentsEnabled: body.qrPaymentsEnabled !== false,
      plans,
      updatedAt: new Date().toISOString(),
    };
    writeJsonFile(CATALOG_FILE, updated);
    res.json({ ok: true, catalog: updated });
  });

  app.post('/api/public/payments/submit', publicSubmitLimiter, (req: Request, res: Response) => {
    const body = req.body ?? {};
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : '';
    const customerEmail =
      typeof body.customerEmail === 'string' ? body.customerEmail.trim().toLowerCase().slice(0, 160) : '';
    const planId = typeof body.planId === 'string' ? body.planId.trim() : '';
    const rawUtr = typeof body.utrNumber === 'string' ? body.utrNumber : '';
    const utrNumber = rawUtr.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const paymentDate =
      typeof body.paymentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.paymentDate)
        ? body.paymentDate
        : new Date().toISOString().slice(0, 10);
    const screenshotDataUrl =
      typeof body.screenshotDataUrl === 'string' ? body.screenshotDataUrl.trim() : '';

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (utrNumber.length < 6 || utrNumber.length > 48) {
      res.status(400).json({ error: 'UTR / Transaction Reference must be 6 to 48 alphanumeric characters.' });
      return;
    }

    const catalog = readJsonFile<ServerCatalog>(CATALOG_FILE, DEFAULT_SERVER_CATALOG);
    if (!catalog.qrPaymentsEnabled) {
      res.status(503).json({ error: 'Manual UPI QR payments are temporarily paused by administration.' });
      return;
    }
    const plan = catalog.plans.find((p) => p.id === planId && p.available !== false);
    if (!plan) {
      res.status(400).json({ error: 'Selected subscription plan is unavailable.' });
      return;
    }

    const dataUrlMatch = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
      screenshotDataUrl
    );
    if (!dataUrlMatch) {
      res.status(400).json({ error: 'Please upload a valid PNG, JPG, or WEBP payment screenshot.' });
      return;
    }

    const mime = dataUrlMatch[1] === 'image/jpg' ? 'image/jpeg' : dataUrlMatch[1];
    const buffer = Buffer.from(dataUrlMatch[2], 'base64');
    if (buffer.length < 64 || buffer.length > 6 * 1024 * 1024) {
      res.status(400).json({ error: 'Payment screenshot must be under 6 MB.' });
      return;
    }

    // Validate image magic bytes
    const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isWebp =
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isPng && !isJpeg && !isWebp) {
      res.status(400).json({ error: 'Uploaded file is not a valid PNG, JPEG, or WEBP image.' });
      return;
    }

    const payments = readJsonFile<ServerPublicPayment[]>(PUBLIC_PAYMENTS_FILE, []);
    if (payments.some((p) => p.utrNumber === utrNumber)) {
      res.status(409).json({
        error: `Duplicate UTR detected (${utrNumber}). This transaction reference has already been submitted.`,
      });
      return;
    }

    const id = `pay_${crypto.randomBytes(10).toString('hex')}`;
    const ext = isPng ? 'png' : isWebp ? 'webp' : 'jpg';
    const screenshotFile = `${id}.${ext}`;
    const resolvedFile = path.resolve(SCREENSHOTS_DIR, screenshotFile);
    if (!resolvedFile.startsWith(SCREENSHOTS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid storage path.' });
      return;
    }
    ensureDataDirs();
    fs.writeFileSync(resolvedFile, buffer);

    const now = new Date().toISOString();
    const record: ServerPublicPayment = {
      id,
      customerName,
      customerEmail,
      planId: plan.id,
      planName: plan.name,
      amountInr: plan.priceInr,
      monthlyAiQuota: plan.monthlyAiQuota,
      utrNumber,
      paymentDate,
      screenshotFile,
      screenshotMime: mime,
      status: 'Pending',
      claimed: false,
      createdAt: now,
      updatedAt: now,
    };

    payments.unshift(record);
    writeJsonFile(PUBLIC_PAYMENTS_FILE, payments);

    res.status(201).json({
      submission: sanitizePublicPayment(record),
      message:
        'Payment proof received and stored privately. Your plan is NOT active yet — Lucky Sir (Owner) will verify your UTR before enabling customer account creation.',
    });
  });

  app.get('/api/public/payments/status', (req: Request, res: Response) => {
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    const utr =
      typeof req.query.utr === 'string'
        ? req.query.utr.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
        : '';

    if (!email || !utr) {
      res.status(400).json({ error: 'Both email and UTR reference number are required.' });
      return;
    }

    const payments = readJsonFile<ServerPublicPayment[]>(PUBLIC_PAYMENTS_FILE, []);
    const found = payments.find((p) => p.customerEmail === email && p.utrNumber === utr);
    if (!found) {
      res.json({ found: false });
      return;
    }

    res.json({
      found: true,
      status: found.status,
      planId: found.planId,
      planName: found.planName,
      amountInr: found.amountInr,
      customerName: found.customerName,
      reviewNotes: found.reviewNotes || '',
      canCreateAccount: found.status === 'Verified' && !found.claimed,
      claimed: found.claimed,
      submittedAt: found.createdAt,
      reviewedAt: found.reviewedAt || '',
    });
  });

  app.post('/api/public/payments/verify-activation', publicSubmitLimiter, (req: Request, res: Response) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const utr =
      typeof req.body?.utr === 'string'
        ? req.body.utr.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
        : '';

    if (!email || !utr) {
      res.status(400).json({ error: 'Email and verified UTR reference are required.' });
      return;
    }

    const payments = readJsonFile<ServerPublicPayment[]>(PUBLIC_PAYMENTS_FILE, []);
    const idx = payments.findIndex((p) => p.customerEmail === email && p.utrNumber === utr);
    if (idx === -1) {
      res.status(404).json({ error: 'No payment submission matches that email and UTR.' });
      return;
    }

    const found = payments[idx];
    if (found.claimed) {
      res.status(409).json({
        error: 'This verified payment has already been used to activate a customer account. Please Sign In.',
      });
      return;
    }
    if (found.status !== 'Verified') {
      res.status(403).json({
        error: `Payment status is currently "${found.status}". Account creation is enabled only after Owner verification.`,
      });
      return;
    }

    const claimSecret = crypto.randomBytes(24).toString('hex');
    payments[idx] = {
      ...found,
      claimSecret,
      updatedAt: new Date().toISOString(),
    };
    writeJsonFile(PUBLIC_PAYMENTS_FILE, payments);

    res.json({
      submissionId: found.id,
      customerName: found.customerName,
      customerEmail: found.customerEmail,
      planId: found.planId,
      planName: found.planName,
      amountInr: found.amountInr,
      monthlyAiQuota: found.monthlyAiQuota,
      utrNumber: found.utrNumber,
      paymentDate: found.paymentDate,
      claimSecret,
    });
  });

  app.post('/api/public/payments/complete-claim', requireFirebaseAuth, (req: AuthedRequest, res: Response) => {
    const submissionId = typeof req.body?.submissionId === 'string' ? req.body.submissionId.trim() : '';
    const claimSecret = typeof req.body?.claimSecret === 'string' ? req.body.claimSecret.trim() : '';
    const authedEmail = (req.verifiedUser?.email || '').toLowerCase();

    const payments = readJsonFile<ServerPublicPayment[]>(PUBLIC_PAYMENTS_FILE, []);
    const idx = payments.findIndex((p) => p.id === submissionId);
    if (idx === -1) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    const found = payments[idx];
    if (found.customerEmail.toLowerCase() !== authedEmail) {
      res.status(403).json({ error: 'Authenticated email does not match the verified payment email.' });
      return;
    }
    if (!found.claimSecret || found.claimSecret !== claimSecret) {
      res.status(403).json({ error: 'Invalid activation token.' });
      return;
    }
    if (found.status !== 'Verified') {
      res.status(403).json({ error: 'Payment is not verified.' });
      return;
    }

    const now = new Date().toISOString();
    payments[idx] = {
      ...found,
      claimed: true,
      claimedByUid: req.verifiedUser?.uid,
      claimedAt: now,
      claimSecret: undefined,
      updatedAt: now,
    };
    writeJsonFile(PUBLIC_PAYMENTS_FILE, payments);
    res.json({ ok: true });
  });

  app.get('/api/owner/public-payments', requireOwnerAuth, (_req: AuthedRequest, res: Response) => {
    const payments = readJsonFile<ServerPublicPayment[]>(PUBLIC_PAYMENTS_FILE, []);
    res.json({ payments: payments.map(sanitizePublicPayment) });
  });

  app.get('/api/owner/public-payments/:id/screenshot', requireOwnerAuth, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const payments = readJsonFile<ServerPublicPayment[]>(PUBLIC_PAYMENTS_FILE, []);
    const found = payments.find((p) => p.id === id);
    if (!found || !found.screenshotFile) {
      res.status(404).json({ error: 'Payment screenshot not found.' });
      return;
    }
    const safeName = path.basename(found.screenshotFile);
    const resolvedFile = path.resolve(SCREENSHOTS_DIR, safeName);
    if (!resolvedFile.startsWith(SCREENSHOTS_DIR + path.sep) || !fs.existsSync(resolvedFile)) {
      res.status(404).json({ error: 'Payment screenshot file unavailable.' });
      return;
    }
    res.setHeader('Content-Type', found.screenshotMime || 'image/png');
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(resolvedFile);
  });

  app.post('/api/owner/public-payments/:id/review', requireOwnerAuth, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const validStatuses = ['Pending', 'Under Review', 'Verified', 'Rejected', 'Suspicious'] as const;
    const status = req.body?.status;
    if (!validStatuses.includes(status)) {
      res.status(400).json({ error: 'Invalid payment verification status.' });
      return;
    }
    const reviewNotes =
      typeof req.body?.reviewNotes === 'string' ? req.body.reviewNotes.trim().slice(0, 500) : '';

    const payments = readJsonFile<ServerPublicPayment[]>(PUBLIC_PAYMENTS_FILE, []);
    const idx = payments.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Payment submission not found.' });
      return;
    }

    const now = new Date().toISOString();
    payments[idx] = {
      ...payments[idx],
      status,
      reviewNotes,
      reviewedBy: req.verifiedUser?.email || 'Owner',
      reviewedAt: now,
      updatedAt: now,
    };
    writeJsonFile(PUBLIC_PAYMENTS_FILE, payments);
    res.json({ payment: sanitizePublicPayment(payments[idx]) });
  });

  app.post('/api/public/contact', publicSubmitLimiter, (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 160) : '';
    const instagramHandle =
      typeof req.body?.instagramHandle === 'string' ? req.body.instagramHandle.trim().slice(0, 80) : '';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 120) : 'General Inquiry';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';

    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 8) {
      res.status(400).json({ error: 'Please enter your name, valid email, and a message (at least 8 characters).' });
      return;
    }

    const inquiries = readJsonFile<ServerContactInquiry[]>(INQUIRIES_FILE, []);
    const item: ServerContactInquiry = {
      id: `inq_${crypto.randomBytes(8).toString('hex')}`,
      name,
      email,
      instagramHandle,
      topic,
      message,
      createdAt: new Date().toISOString(),
    };
    inquiries.unshift(item);
    writeJsonFile(INQUIRIES_FILE, inquiries.slice(0, 300));
    res.status(201).json({ ok: true, id: item.id });
  });

  app.get('/api/owner/inquiries', requireOwnerAuth, (_req: AuthedRequest, res: Response) => {
    const inquiries = readJsonFile<ServerContactInquiry[]>(INQUIRIES_FILE, []);
    res.json({ inquiries });
  });

  app.get('/api/owner/email-logs', requireOwnerAuth, (_req: AuthedRequest, res: Response) => {
    const logs = readJsonFile<ServerEmailLog[]>(EMAIL_LOGS_FILE, []);
    res.json({ logs });
  });

  // 1. System Health & Integration Configuration Status (never exposes secret values)
  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const fromEmail = (process.env.COMPANY_FROM_EMAIL || '').trim();
    const metaAppId = (process.env.META_APP_ID || '').trim();
    const metaSecret = (process.env.META_APP_SECRET || '').trim();

    res.json({
      status: 'operational',
      projectId: 'socialpilot-ai-f2139',
      integrations: {
        geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
        emailConfigured: Boolean(resendKey && fromEmail),
        metaOAuthConfigured: Boolean(metaAppId && metaSecret),
      },
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Cryptographic Single-Use Invitation Token Generation (Authenticated Owner)
  app.post('/api/invitations/generate', requireFirebaseAuth, (_req: AuthedRequest, res: Response) => {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    res.json({ rawToken, tokenHash, expiresAt });
  });

  // Hash an incoming invitation token so the client can look up employeeInvitations/{tokenHash} without storing raw tokens
  app.post('/api/invitations/hash', (req: Request, res: Response) => {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!token || token.length < 16 || token.length > 256) {
      res.status(400).json({ error: 'Invalid invitation token format.' });
      return;
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    res.json({ tokenHash });
  });

  // 3. Server-Side Gemini AI Content Studio
  app.post(
    '/api/ai/generate',
    aiLimiter,
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      try {
        const body = req.body ?? {};
        const toolType = typeof body.toolType === 'string' ? body.toolType.trim() : '';
        const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 1200) : '';
        const language = ['English', 'Hindi', 'Hinglish'].includes(body.language)
          ? body.language
          : 'English';
        const tone = [
          'Professional',
          'Funny',
          'Cinematic',
          'Educational',
          'Promotional',
          'Storytelling',
        ].includes(body.tone)
          ? body.tone
          : 'Professional';
        const length = ['Short', 'Medium', 'Long'].includes(body.length) ? body.length : 'Medium';
        const onboarding = body.onboarding && typeof body.onboarding === 'object' ? body.onboarding : null;
        const instagram = body.instagram && typeof body.instagram === 'object' ? body.instagram : null;

        const validTools = [
          'reel_ideas',
          'reel_script',
          'caption_writer',
          'hashtag_generator',
          'content_strategist',
          'instagram_analyst',
          'editor_brief',
        ];
        if (!validTools.includes(toolType)) {
          res.status(400).json({ error: 'Unsupported AI Content Studio tool.' });
          return;
        }
        if (!topic && toolType !== 'instagram_analyst') {
          res.status(400).json({ error: 'Please provide a topic, goal, or creative direction.' });
          return;
        }

        // Strict safeguard for Instagram Analyst: never invent metrics!
        if (toolType === 'instagram_analyst' && !instagram?.connected) {
          res.status(400).json({
            error:
              'Official Instagram account is not connected via Meta OAuth. Connect your Instagram Professional account first — SocialPilot AI never invents Instagram metrics.',
          });
          return;
        }

        const profileContext = onboarding
          ? `Saved Customer Onboarding Profile:
- Account Type: ${onboarding.accountType || 'Not specified'}
- Content Type: ${onboarding.contentType || 'Not specified'}
- Niche: ${onboarding.niche || 'Not specified'}
- Main Goal: ${onboarding.mainGoal || 'Not specified'}
- Posting Frequency: ${onboarding.postingFrequency || 'Not specified'}
- Account Age: ${onboarding.accountAge || 'Not specified'}
- Follower Range: ${onboarding.followerRange || 'Not specified'}
- Preferred Language: ${onboarding.preferredLanguage || language}
- Target Audience & Region: ${onboarding.targetAudience || 'Not specified'} (${onboarding.region || 'Not specified'})
- AI Creator Preferences: Topics=${onboarding.aiTopics || 'N/A'}, Voice=${onboarding.aiVoiceStyle || 'N/A'}, Style=${onboarding.aiContentStyle || 'N/A'}`
          : 'Customer has not completed their onboarding profile yet; tailor recommendations cleanly for Instagram growth.';

        const igContext =
          instagram?.connected
            ? `Official Connected Instagram Data (Meta OAuth):
- Username: @${instagram.igUsername || 'unknown'}
- Connected Facebook Page: ${instagram.pageName || 'unknown'}
- Followers: ${instagram.followersCount ?? 'Unavailable'}
- Media Count: ${instagram.mediaCount ?? 'Unavailable'}
- 28-Day Reach: ${instagram.reach28d ?? 'Unavailable'}
- 28-Day Impressions: ${instagram.impressions28d ?? 'Unavailable'}
- 28-Day Profile Views: ${instagram.profileViews28d ?? 'Unavailable'}
- Last Synced: ${instagram.lastSyncedAt || 'Unknown'}`
            : 'Instagram account is not connected. Do NOT invent any follower counts, reach, or engagement metrics.';

        const lengthGuide =
          length === 'Short'
            ? 'Keep the response crisp and compact (~120-200 words).'
            : length === 'Long'
              ? 'Provide a thorough, comprehensive breakdown (~450-700 words).'
              : 'Provide a balanced, practical response (~250-400 words).';

        const toolDirectives: Record<string, string> = {
          reel_ideas:
            'Generate high-retention Instagram Reel concepts with Hook (first 2 seconds), Visual Angle, Core Value, and CTA.',
          reel_script:
            'Write a production-ready Instagram Reel script with timestamped [Visual Cue], [On-Screen Text], and [Voiceover Line] sections.',
          caption_writer:
            'Write engaging Instagram captions with a scroll-stopping opening line, body storytelling/value, and clear CTA.',
          hashtag_generator:
            'Provide categorized, niche-relevant Instagram hashtags (High-Intent Niche, Mid-Volume Discovery, Community/Regional) without spam tags.',
          content_strategist:
            'Build an actionable Instagram content strategy aligned with the customer onboarding profile, weekly pillar cadence, and conversion funnel.',
          instagram_analyst:
            'Analyze ONLY the real connected Instagram metrics provided above. Clearly note any metrics marked Unavailable and provide concrete next actions without fabricating any numbers.',
          editor_brief:
            'Write a structured Manual Video Editing Brief for a human video editor (pacing, cut rhythm, B-roll cues, text overlays, color/audio mood, export spec 9:16 1080x1920). Explicitly clarify that this is a human editor handoff brief — never claim AI has rendered the video.',
        };

        const systemInstruction = [
          'You are the SocialPilot AI Content Studio strategist exclusively focused on Instagram growth (YouTube is outside scope).',
          'CRITICAL POLICY: AI assists strictly with planning, writing, analysis, and editing briefs. Human video editors perform all actual video editing offline. Never claim to have rendered or edited a video.',
          'CRITICAL POLICY: Never invent Instagram analytics, follower counts, or engagement percentages.',
          `Respond in ${language}. Use a ${tone} tone. ${lengthGuide}`,
          'Format cleanly using headings and bullet points without markdown clutter or filler introductions.',
        ].join('\n');

        const prompt = `${toolDirectives[toolType]}\n\n${profileContext}\n\n${igContext}\n\nCustomer Request / Topic:\n${topic || 'Analyze my connected Instagram account insights and suggest next week priorities.'}`;

        const ai = getGeminiClient();
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
          },
        });

        const output = (response.text || '').trim();
        if (!output) {
          res.status(502).json({ error: 'Gemini returned an empty response. Please retry.' });
          return;
        }

        res.json({
          output,
          model: 'gemini-4-hydrogen',
          toolType,
          generatedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'AI generation failed.';
        console.error('AI Content Studio error:', message);
        res.status(500).json({ error: message });
      }
    }
  );

  // 4. Transactional Email Delivery (Resend + automatic PDF attachment + strict delivery logging)
  app.post('/api/email/send', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const fromEmail = (process.env.COMPANY_FROM_EMAIL || '').trim();

    const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
    const template = typeof req.body?.template === 'string' ? req.body.template.trim() : '';
    const payload =
      req.body?.payload && typeof req.body.payload === 'object' ? req.body.payload : {};
    const attachment =
      req.body?.attachment &&
      typeof req.body.attachment === 'object' &&
      typeof req.body.attachment.filename === 'string' &&
      typeof req.body.attachment.contentBase64 === 'string'
        ? {
            filename: req.body.attachment.filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120),
            contentBase64: req.body.attachment.contentBase64,
          }
        : null;

    if (!resendKey || !fromEmail) {
      const errMsg =
        'Email configuration required. Configure RESEND_API_KEY and COMPANY_FROM_EMAIL on the server before sending automated emails.';
      recordServerEmailLog({
        recipientEmail: to || 'unknown',
        recipientName: typeof payload.employeeName === 'string' ? payload.employeeName : '',
        employeeId: typeof payload.employeeId === 'string' ? payload.employeeId : '',
        template: template || 'unknown',
        hasPdfAttachment: Boolean(attachment),
        attachmentFilename: attachment?.filename,
        status: 'config_required',
        errorMessage: errMsg,
        actorUid: req.verifiedUser?.uid,
        actorEmail: req.verifiedUser?.email,
      });
      res.status(503).json({
        sent: false,
        configured: false,
        status: 'config_required',
        error: errMsg,
      });
      return;
    }

    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      res.status(400).json({
        sent: false,
        configured: true,
        status: 'failed',
        error: 'Valid recipient email is required.',
      });
      return;
    }

    const { subject, html } = buildEmailHtml(template, payload);
    const resendBody: Record<string, unknown> = {
      from: fromEmail,
      to: [to],
      subject,
      html,
    };
    if (attachment && attachment.contentBase64.length > 0 && attachment.contentBase64.length <= 5 * 1024 * 1024) {
      resendBody.attachments = [
        {
          filename: attachment.filename.endsWith('.pdf') ? attachment.filename : `${attachment.filename}.pdf`,
          content: attachment.contentBase64,
        },
      ];
    }

    try {
      const resendResp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(resendBody),
      });

      const respJson = (await resendResp.json()) as { id?: string; message?: string };
      if (!resendResp.ok) {
        const errMsg =
          respJson.message || `Email provider rejected delivery (HTTP ${resendResp.status}).`;
        recordServerEmailLog({
          recipientEmail: to,
          recipientName: typeof payload.employeeName === 'string' ? payload.employeeName : '',
          employeeId: typeof payload.employeeId === 'string' ? payload.employeeId : '',
          template,
          hasPdfAttachment: Boolean(attachment),
          attachmentFilename: attachment?.filename,
          status: 'failed',
          errorMessage: errMsg,
          actorUid: req.verifiedUser?.uid,
          actorEmail: req.verifiedUser?.email,
        });
        res.status(502).json({
          sent: false,
          configured: true,
          status: 'failed',
          error: errMsg,
        });
        return;
      }

      recordServerEmailLog({
        recipientEmail: to,
        recipientName: typeof payload.employeeName === 'string' ? payload.employeeName : '',
        employeeId: typeof payload.employeeId === 'string' ? payload.employeeId : '',
        template,
        hasPdfAttachment: Boolean(attachment),
        attachmentFilename: attachment?.filename,
        status: 'sent',
        providerMessageId: respJson.id || null,
        actorUid: req.verifiedUser?.uid,
        actorEmail: req.verifiedUser?.email,
      });

      res.json({
        sent: true,
        configured: true,
        status: 'sent',
        providerMessageId: respJson.id || null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error sending email.';
      recordServerEmailLog({
        recipientEmail: to,
        recipientName: typeof payload.employeeName === 'string' ? payload.employeeName : '',
        employeeId: typeof payload.employeeId === 'string' ? payload.employeeId : '',
        template,
        hasPdfAttachment: Boolean(attachment),
        attachmentFilename: attachment?.filename,
        status: 'failed',
        errorMessage: msg,
        actorUid: req.verifiedUser?.uid,
        actorEmail: req.verifiedUser?.email,
      });
      res.status(502).json({ sent: false, configured: true, status: 'failed', error: msg });
    }
  });

  // 5. Official Meta OAuth for Instagram Professional Accounts (Never collects passwords)
  app.get('/api/instagram/status', (req: Request, res: Response) => {
    const appId = (process.env.META_APP_ID || '').trim();
    const appSecret = (process.env.META_APP_SECRET || '').trim();
    const redirectUri = `${getAppBaseUrl(req)}/api/instagram/callback`;
    res.json({
      configured: Boolean(appId && appSecret),
      redirectUri,
      requiredPermissions: META_SCOPES,
    });
  });

  app.get('/api/instagram/auth-url', requireFirebaseAuth, (req: AuthedRequest, res: Response) => {
    const appId = (process.env.META_APP_ID || '').trim();
    const appSecret = (process.env.META_APP_SECRET || '').trim();
    const redirectUri = `${getAppBaseUrl(req)}/api/instagram/callback`;

    if (!appId || !appSecret) {
      res.status(503).json({
        error:
          'Meta OAuth is not configured on the server. Add META_APP_ID and META_APP_SECRET in Secrets and register the OAuth callback URL in your Meta Developer App.',
        redirectUri,
      });
      return;
    }

    const state = crypto.randomBytes(16).toString('hex');
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: META_SCOPES.join(','),
      state,
    });

    res.json({
      url: `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`,
      redirectUri,
      state,
    });
  });

  const handleMetaCallback = async (req: Request, res: Response): Promise<void> => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const oauthError = typeof req.query.error_description === 'string'
      ? req.query.error_description
      : typeof req.query.error === 'string'
        ? req.query.error
        : '';

    const renderPopupResult = (type: string, data: Record<string, unknown>) => {
      const safeJson = JSON.stringify({ type, payload: data }).replace(/</g, '\\u003c');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(`<!doctype html>
<html>
  <head><title>SocialPilot AI — Instagram Connection</title></head>
  <body style="background:#080C17;color:#F1F5F9;font-family:sans-serif;padding:24px;">
    <p>Completing official Meta Instagram connection...</p>
    <script>
      if (window.opener) {
        window.opener.postMessage(${safeJson}, '*');
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`);
    };

    if (oauthError || !code) {
      renderPopupResult('META_OAUTH_ERROR', {
        error: oauthError || 'Authorization code missing from Meta callback.',
      });
      return;
    }

    const appId = (process.env.META_APP_ID || '').trim();
    const appSecret = (process.env.META_APP_SECRET || '').trim();
    const redirectUri = `${getAppBaseUrl(req)}/api/instagram/callback`;

    if (!appId || !appSecret) {
      renderPopupResult('META_OAUTH_ERROR', { error: 'Meta OAuth credentials are not configured.' });
      return;
    }

    try {
      const tokenParams = new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        redirect_uri: redirectUri,
        code,
      });

      const tokenResp = await fetch(
        `https://graph.facebook.com/v21.0/oauth/access_token?${tokenParams.toString()}`
      );
      const tokenJson = (await tokenResp.json()) as {
        access_token?: string;
        error?: { message?: string };
      };

      if (!tokenResp.ok || !tokenJson.access_token) {
        renderPopupResult('META_OAUTH_ERROR', {
          error: tokenJson.error?.message || 'Failed to exchange Meta authorization code.',
        });
        return;
      }

      const accessToken = tokenJson.access_token;

      // Fetch connected Facebook Pages and linked Instagram Business Account
      const pagesResp = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=name,instagram_business_account{id,username,followers_count,media_count}&access_token=${encodeURIComponent(accessToken)}`
      );
      const pagesJson = (await pagesResp.json()) as {
        data?: Array<{
          name?: string;
          instagram_business_account?: {
            id: string;
            username?: string;
            followers_count?: number;
            media_count?: number;
          };
        }>;
      };

      const linkedPage = pagesJson.data?.find((p) => p.instagram_business_account?.id);
      if (!linkedPage?.instagram_business_account) {
        renderPopupResult('META_OAUTH_ERROR', {
          error:
            'No Instagram Professional account linked to a Facebook Page was found on this Meta login.',
        });
        return;
      }

      const ig = linkedPage.instagram_business_account;
      let reach28d: number | undefined;
      let impressions28d: number | undefined;
      let profileViews28d: number | undefined;

      try {
        const insightsResp = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(ig.id)}/insights?metric=reach,impressions,profile_views&period=days_28&access_token=${encodeURIComponent(accessToken)}`
        );
        if (insightsResp.ok) {
          const insightsJson = (await insightsResp.json()) as {
            data?: Array<{ name: string; values?: Array<{ value?: number }> }>;
          };
          for (const metric of insightsJson.data || []) {
            const latest = metric.values?.[metric.values.length - 1]?.value;
            if (typeof latest === 'number') {
              if (metric.name === 'reach') reach28d = latest;
              if (metric.name === 'impressions') impressions28d = latest;
              if (metric.name === 'profile_views') profileViews28d = latest;
            }
          }
        }
      } catch {
        // Insights optional if permission not yet approved by Meta App Review
      }

      renderPopupResult('META_OAUTH_SUCCESS', {
        connected: true,
        igAccountId: ig.id,
        igUsername: ig.username || '',
        pageName: linkedPage.name || '',
        followersCount: ig.followers_count,
        mediaCount: ig.media_count,
        reach28d,
        impressions28d,
        profileViews28d,
        permissions: META_SCOPES,
        lastSyncedAt: new Date().toISOString(),
      });
    } catch (err) {
      renderPopupResult('META_OAUTH_ERROR', {
        error: err instanceof Error ? err.message : 'Meta OAuth exchange failed.',
      });
    }
  };

  app.get(['/api/instagram/callback', '/api/instagram/callback/'], handleMetaCallback);

  // Mount Vite dev server or production static files
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SocialPilot AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SocialPilot AI server:', err);
  process.exit(1);
});

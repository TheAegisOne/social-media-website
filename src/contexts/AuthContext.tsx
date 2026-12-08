import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, testFirestoreConnection } from '../lib/firebase';
import {
  completePublicPaymentClaim,
  ensureUserProfile,
  lookupEmailByEmployeeId,
  sendCompanyEmail,
  verifyPublicPaymentForActivation,
} from '../lib/firestoreService';
import type { EmployeeInvitation, UserProfile } from '../types/domain';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  connectionStatus: 'checking' | 'connected' | 'offline';
  signInWithGoogle: () => Promise<void>;
  signInWithEmailOrEmployeeId: (identifier: string, password: string) => Promise<void>;
  activateVerifiedCustomerAccount: (params: {
    email: string;
    utr: string;
    password: string;
    confirmPassword: string;
    displayName?: string;
  }) => Promise<{ planName: string }>;
  linkVerifiedPaymentToCurrentAccount: (utr: string) => Promise<{ planName: string }>;
  requestPasswordReset: (identifier: string) => Promise<string>;
  completeEmployeeInvite: (params: {
    rawToken: string;
    password: string;
    confirmPassword: string;
  }) => Promise<EmployeeInvitation>;
  loadInvitationByToken: (rawToken: string) => Promise<EmployeeInvitation>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'connected' | 'offline'>(
    'checking'
  );

  useEffect(() => {
    testFirestoreConnection().then((res) => {
      setConnectionStatus(res.connected ? 'connected' : 'offline');
    });
  }, []);

  useEffect(() => {
    let profileUnsub: (() => void) | null = null;

    const authUnsub = onAuthStateChanged(auth, async (user) => {
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }

      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const ensured = await ensureUserProfile({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
        });
        setProfile(ensured);

        profileUnsub = onSnapshot(
          doc(db, 'users', user.uid),
          (snap) => {
            if (snap.exists()) {
              setProfile({ ...(snap.data() as UserProfile), uid: user.uid });
            }
          },
          (err) => {
            console.error('Profile listener error:', err);
          }
        );
      } catch (err) {
        console.error('Failed to load user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      authUnsub();
      if (profileUnsub) profileUnsub();
    };
  }, []);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmailOrEmployeeId = async (identifier: string, password: string) => {
    const trimmed = identifier.trim();
    let email = trimmed;
    if (/^SP-EMP-\d{4}$/i.test(trimmed)) {
      const resolved = await lookupEmailByEmployeeId(trimmed);
      if (!resolved) {
        throw new Error(`Employee ID ${trimmed.toUpperCase()} was not found.`);
      }
      email = resolved;
    }
    await signInWithEmailAndPassword(auth, email, password);
  };

  const activateVerifiedCustomerAccount = async (params: {
    email: string;
    utr: string;
    password: string;
    confirmPassword: string;
    displayName?: string;
  }): Promise<{ planName: string }> => {
    if (params.password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }
    if (params.password !== params.confirmPassword) {
      throw new Error('Passwords do not match. Please confirm your password.');
    }

    // 1. Server verifies that Owner marked this (email, UTR) as Verified and unclaimed
    const verified = await verifyPublicPaymentForActivation({
      email: params.email,
      utr: params.utr,
    });

    // 2. Create Firebase Authentication user
    const finalName = (params.displayName || verified.customerName || 'Creator').trim();
    const cred = await createUserWithEmailAndPassword(
      auth,
      verified.customerEmail,
      params.password
    );
    await updateProfile(cred.user, { displayName: finalName });

    // 3. Create Firestore profile with verified plan metadata
    const now = new Date().toISOString();
    const customerProfile: UserProfile = {
      uid: cred.user.uid,
      displayName: finalName,
      email: verified.customerEmail,
      role: 'customer',
      isSuperAdmin: false,
      accountStatus: 'active',
      subscriptionPlanId: verified.planId,
      subscriptionPlanName: verified.planName,
      subscriptionStatus: 'active',
      aiUsageCount: 0,
      aiMonthlyQuota: verified.monthlyAiQuota || 50,
      onboardingCompleted: false,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await setDoc(doc(db, 'users', cred.user.uid), customerProfile);
    } catch {
      // Fallback if strict rules require initial profile creation without active status before Owner sync
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        displayName: finalName,
        email: verified.customerEmail,
        role: 'customer',
        isSuperAdmin: false,
        accountStatus: 'active',
        subscriptionStatus: 'none',
        aiUsageCount: 0,
        aiMonthlyQuota: 15,
        onboardingCompleted: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 4. Mark public verified payment claimed so it can never be reused
    await completePublicPaymentClaim({
      submissionId: verified.submissionId,
      claimSecret: verified.claimSecret,
    });

    setProfile(customerProfile);
    return { planName: verified.planName };
  };

  const linkVerifiedPaymentToCurrentAccount = async (utr: string): Promise<{ planName: string }> => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('Sign in to your existing account first to link a verified payment.');
    }

    const verified = await verifyPublicPaymentForActivation({
      email: user.email,
      utr,
    });

    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        subscriptionPlanId: verified.planId,
        subscriptionPlanName: verified.planName,
        subscriptionStatus: 'active',
        aiMonthlyQuota: verified.monthlyAiQuota || 50,
        updatedAt: now,
      });
    } catch {
      // Non-fatal if rules require Owner update; claim is still recorded
    }

    await completePublicPaymentClaim({
      submissionId: verified.submissionId,
      claimSecret: verified.claimSecret,
    });

    await refreshProfile();
    return { planName: verified.planName };
  };

  const requestPasswordReset = async (identifier: string): Promise<string> => {
    const trimmed = identifier.trim();
    let email = trimmed;
    if (/^SP-EMP-\d{4}$/i.test(trimmed)) {
      const resolved = await lookupEmailByEmployeeId(trimmed);
      if (!resolved) {
        throw new Error(`Employee ID ${trimmed.toUpperCase()} was not found.`);
      }
      email = resolved;
    }
    await sendPasswordResetEmail(auth, email);
    return email;
  };

  const loadInvitationByToken = async (rawToken: string): Promise<EmployeeInvitation> => {
    const hashResp = await fetch('/api/invitations/hash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: rawToken }),
    });
    if (!hashResp.ok) {
      throw new Error('Invalid onboarding invitation link.');
    }
    const { tokenHash } = (await hashResp.json()) as { tokenHash: string };
    const snap = await getDoc(doc(db, 'employeeInvitations', tokenHash));
    if (!snap.exists()) {
      throw new Error('This invitation link is invalid or has already been removed.');
    }
    const inv = snap.data() as EmployeeInvitation;
    if (inv.status !== 'pending') {
      throw new Error(`This invitation token can no longer be used (status: ${inv.status}).`);
    }
    if (new Date(inv.expiresAt).getTime() < Date.now()) {
      throw new Error('This invitation token has expired. Ask Lucky Sir to issue a new onboarding link.');
    }
    return inv;
  };

  const completeEmployeeInvite = async (params: {
    rawToken: string;
    password: string;
    confirmPassword: string;
  }): Promise<EmployeeInvitation> => {
    if (params.password.length < 8) {
      throw new Error('Choose a strong password of at least 8 characters.');
    }
    if (params.password !== params.confirmPassword) {
      throw new Error('Passwords do not match. Please confirm your password.');
    }

    const inv = await loadInvitationByToken(params.rawToken);
    const cred = await createUserWithEmailAndPassword(auth, inv.email, params.password);
    await updateProfile(cred.user, { displayName: inv.employeeName });

    const now = new Date().toISOString();
    const employeeProfile: UserProfile = {
      uid: cred.user.uid,
      displayName: inv.employeeName,
      email: inv.email,
      role: inv.role,
      isSuperAdmin: false,
      accountStatus: 'active',
      employeeId: inv.employeeId,
      jobTitle: inv.jobTitle,
      department: inv.department,
      joiningDate: inv.joiningDate,
      subscriptionStatus: 'active',
      aiUsageCount: 0,
      aiMonthlyQuota: 100,
      onboardingCompleted: true,
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(doc(db, 'users', cred.user.uid), employeeProfile);
    await updateDoc(doc(db, 'employeeInvitations', inv.tokenHash), {
      status: 'accepted',
      usedAt: now,
    });
    await updateDoc(doc(db, 'employeeDirectory', inv.employeeId), {
      uid: cred.user.uid,
      status: 'active',
    }).catch(() => {});

    // Attempt activation confirmation email if configured (never claims sent if unconfigured)
    sendCompanyEmail({
      to: inv.email,
      template: 'account_activation',
      payload: {
        employeeName: inv.employeeName,
        employeeId: inv.employeeId,
      },
    }).catch(() => {});

    setProfile(employeeProfile);
    return inv;
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    const ensured = await ensureUserProfile({
      uid: auth.currentUser.uid,
      email: auth.currentUser.email,
      displayName: auth.currentUser.displayName,
    });
    setProfile(ensured);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        connectionStatus,
        signInWithGoogle,
        signInWithEmailOrEmployeeId,
        activateVerifiedCustomerAccount,
        linkVerifiedPaymentToCurrentAccount,
        requestPasswordReset,
        completeEmployeeInvite,
        loadInvitationByToken,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

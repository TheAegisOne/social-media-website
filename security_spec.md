# SocialPilot AI Security Specification

## Data Invariants
1. Customers can only read and modify their own isolated records (`users/{uid}`, `editingRequests`, `paymentRequests`, `supportTickets`, `aiGenerations`).
2. Customers cannot self-elevate `role`, `isSuperAdmin`, `accountStatus`, `aiMonthlyQuota`, or set `subscriptionStatus` to `active`.
3. Only the authenticated Owner (`lk2008ksr@gmail.com` with `email_verified == true` or verified Owner record) can approve `paymentRequests`, activate subscriptions, assign Super Admin privileges, issue `employeeInvitations`, or read `auditLogs`.
4. Duplicate UTR submissions are blocked atomically via `utrRegistry/{utrKey}` with `allow update, delete: if false`.
5. Employee invitation tokens are single-use SHA-256 hashed records; `status` transitions only from `pending` to `accepted` by the invited email address.
6. Payment screenshots in Firebase Storage (`private/payments/{uid}/...`) are readable only by the uploading customer and the Owner.
7. Secrets (`GEMINI_API_KEY`, `META_APP_SECRET`, `RESEND_API_KEY`) stay exclusively on the Node/Express backend and are never exposed to the browser bundle.
8. Production source maps are disabled in `vite.config.ts`.

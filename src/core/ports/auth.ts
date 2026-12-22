export type LearnerStatus = "active" | "suspended";

export interface AuthenticatedIdentity {
  workosUserId: string;
  email: string;
  emailVerified: boolean;
  sessionId?: string;
}

export interface LearnerRecord {
  learnerId: string;
  workosUserId: string;
  status: LearnerStatus;
  emailVerifiedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type VerifiedSessionResult =
  | { ok: true; identity: AuthenticatedIdentity }
  | {
      ok: false;
      code: "unauthenticated" | "email_verification_required";
      status: 401;
    };

export interface AuthPort {
  getAuthenticatedIdentity(): Promise<AuthenticatedIdentity | null>;
  getSignInUrl(returnPathname?: string): Promise<string>;
}

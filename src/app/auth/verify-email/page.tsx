import { MailCheck } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";

export default function VerifyEmailPage() {
  return (
    <AppShell breadcrumb="Verify Email" showSignOut>
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--status-amber)]">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-[30px] leading-[1.1] text-[var(--ink-primary)]">
            Verify your email to enter Intercept
          </h1>
          <p className="text-sm leading-[1.6] text-[var(--ink-secondary)]">
            Intercept requires a verified email address through WorkOS AuthKit before provisioning
            your private Learner record and Learner Memory ledger.
          </p>
          <p className="text-xs leading-[1.6] text-[var(--ink-muted)]">
            Complete the verification link sent to your inbox, then sign in again to open the
            six-Topic CCAR-F v1.2 roadmap.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[38px] rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-4 text-sm font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)] transition-colors"
            >
              Continue after verification
            </Link>
            <a
              href="/logout"
              className="inline-flex items-center justify-center min-h-[38px] rounded-[var(--radius-md)] border border-[var(--border-interactive)] px-4 text-sm text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            >
              Sign out
            </a>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

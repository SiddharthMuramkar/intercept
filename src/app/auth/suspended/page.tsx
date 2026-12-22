import { ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export default function SuspendedPage() {
  return (
    <AppShell breadcrumb="Access Suspended" showSignOut>
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--status-coral)]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-[30px] leading-[1.1] text-[var(--ink-primary)]">
            Learner access is currently suspended
          </h1>
          <p className="text-sm leading-[1.6] text-[var(--ink-secondary)]">
            Your Learner record is currently marked as suspended and cannot access protected
            coaching routes or APIs.
          </p>
          <div className="pt-2">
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

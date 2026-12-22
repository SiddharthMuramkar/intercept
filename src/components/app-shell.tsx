import { ArrowUpRight, Brain, Compass, LogOut, Target, Timer } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CCAR_F_BLUEPRINT_VERSION, CCAR_F_EXAM_GUIDE_PDF_URL } from "@/core/roadmap/topics";

interface AppShellProps {
  children: ReactNode;
  breadcrumb?: string;
  showSignOut?: boolean;
}

export function AppShell({ children, breadcrumb, showSignOut = true }: AppShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-40 h-[52px] border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 min-h-[36px] px-1 rounded-[var(--radius-sm)] text-[var(--ink-primary)] hover:text-[var(--accent-sand)] transition-colors"
            >
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent-sand)]"
              />
              <span className="font-display text-[22px] leading-none tracking-[-0.01em]">
                Intercept
              </span>
            </Link>
            <span className="font-metrics inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
              CCAR-F v{CCAR_F_BLUEPRINT_VERSION}
            </span>
            {breadcrumb ? (
              <span className="hidden sm:inline-flex items-center gap-2 text-xs text-[var(--ink-muted)] truncate">
                <span aria-hidden="true">/</span>
                <span className="truncate text-[var(--ink-secondary)]">{breadcrumb}</span>
              </span>
            ) : null}
          </div>

          <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 min-h-[36px] rounded-[var(--radius-md)] px-2.5 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Compass className="h-4 w-4 text-[var(--accent-sand-dim)]" aria-hidden="true" />
              <span>Roadmap</span>
            </Link>
            <Link
              href="/drills"
              className="inline-flex items-center gap-1.5 min-h-[36px] rounded-[var(--radius-md)] px-2.5 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Target className="h-4 w-4 text-[var(--accent-sand-dim)]" aria-hidden="true" />
              <span>Drills</span>
            </Link>
            <Link
              href="/mocks"
              className="inline-flex items-center gap-1.5 min-h-[36px] rounded-[var(--radius-md)] px-2.5 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Timer className="h-4 w-4 text-[var(--accent-sand-dim)]" aria-hidden="true" />
              <span>Mock Exams</span>
            </Link>
            <Link
              href="/memory"
              className="inline-flex items-center gap-1.5 min-h-[36px] rounded-[var(--radius-md)] px-2.5 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Brain className="h-4 w-4 text-[var(--accent-sand-dim)]" aria-hidden="true" />
              <span>Memory</span>
            </Link>
            <a
              href={CCAR_F_EXAM_GUIDE_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 min-h-[36px] rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--status-cobalt)] hover:border-[var(--border-default)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <span>Exam Guide v1.2 PDF</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            {showSignOut ? (
              <a
                href="/logout"
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-[var(--radius-md)] border border-[var(--border-interactive)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-sand-dim)] hover:text-[var(--ink-primary)] transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </a>
            ) : null}
          </nav>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>
    </div>
  );
}

import type { MDXComponents } from "mdx/types";
import type { ComponentPropsWithoutRef } from "react";
import { WidgetRef } from "@/features/lesson/components/widget-ref";

/** Styled MDX element map for Lesson prose; `WidgetRef` is the cross-link pill. */
export const lessonProseComponents: MDXComponents = {
  h2: (props: ComponentPropsWithoutRef<"h2">) => (
    <h2
      {...props}
      className="font-display mt-8 scroll-mt-[68px] text-[24px] leading-[1.2] text-[var(--ink-primary)] first:mt-0"
    />
  ),
  h3: (props: ComponentPropsWithoutRef<"h3">) => (
    <h3
      {...props}
      className="mt-6 scroll-mt-[68px] text-[15px] font-medium leading-[1.4] text-[var(--ink-primary)]"
    />
  ),
  p: (props: ComponentPropsWithoutRef<"p">) => (
    <p {...props} className="my-3 text-[15px] leading-[1.7] text-[var(--ink-secondary)]" />
  ),
  ul: (props: ComponentPropsWithoutRef<"ul">) => (
    <ul
      {...props}
      className="my-3 list-disc space-y-2 pl-5 text-[15px] leading-[1.7] text-[var(--ink-secondary)] marker:text-[var(--accent-sand-dim)]"
    />
  ),
  ol: (props: ComponentPropsWithoutRef<"ol">) => (
    <ol
      {...props}
      className="my-3 list-decimal space-y-2 pl-5 text-[15px] leading-[1.7] text-[var(--ink-secondary)] marker:text-[var(--accent-sand-dim)]"
    />
  ),
  strong: (props: ComponentPropsWithoutRef<"strong">) => (
    <strong {...props} className="font-semibold text-[var(--ink-primary)]" />
  ),
  code: (props: ComponentPropsWithoutRef<"code">) => (
    <code
      {...props}
      className="font-metrics rounded-[var(--radius-sm)] bg-[var(--bg-terminal)] px-1 py-0.5 text-[0.88em] text-[var(--ink-primary)]"
    />
  ),
  WidgetRef,
};

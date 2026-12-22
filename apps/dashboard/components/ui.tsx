import Link from "next/link";
import type { ReactNode } from "react";
import { statusLabel } from "@/lib/labels";

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
        {description && <p className="mt-1 text-muted">{description}</p>}
      </div>
      {children}
    </header>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="mt-8 min-w-0 first:mt-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children, href, cta }: { children: ReactNode; href?: string; cta?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-line p-5 text-sm text-muted">
      <p>{children}</p>
      {href && <Link href={href} className="link mt-2 inline-block">{cta}</Link>}
    </div>
  );
}

const TONES: Record<string, string> = {
  completed: "text-success", APPROVED: "text-success", working: "text-accent", in_progress: "text-accent",
  reviewing: "text-warning", review: "text-warning", waiting: "text-warning", CHANGES_REQUIRED: "text-warning",
  requested: "text-warning", report_received: "text-warning", blocked: "text-danger", failed: "text-danger", BLOCKED: "text-danger",
};

export function Status({ value }: { value: string }) {
  return <span className={`badge ${TONES[value] ?? "text-muted"}`}>{statusLabel(value)}</span>;
}

export function Stat({ label, value, href }: { label: string; value: ReactNode; href?: string }) {
  const body = (
    <>
      <span className="block text-sm text-muted">{label}</span>
      <span className="mt-1 block text-2xl font-semibold tabular-nums">{value}</span>
    </>
  );
  return href ? <Link href={href} className="stat hover:border-primary">{body}</Link> : <div className="stat">{body}</div>;
}

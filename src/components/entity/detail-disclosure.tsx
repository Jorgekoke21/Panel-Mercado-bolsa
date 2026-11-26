import type { ReactNode } from "react";

export function DetailDisclosure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="border-t border-border text-xs text-fg-secondary">
      <summary className="cursor-pointer px-3 py-2 font-semibold text-link focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-link">
        {label}
      </summary>
      <div className="px-3 pb-3 leading-relaxed">{children}</div>
    </details>
  );
}

export function DetailGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="min-w-0 rounded-card border border-border-strong bg-surface">
      <summary className="cursor-pointer px-3 py-2.5 text-sm font-semibold text-link focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-link">{label}</summary>
      <div className="grid min-w-0 gap-2 border-t border-border p-2">{children}</div>
    </details>
  );
}

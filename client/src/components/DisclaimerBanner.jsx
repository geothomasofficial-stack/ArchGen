import { AlertTriangle } from 'lucide-react';

export function DisclaimerBanner({ compact = false }) {
  return (
    <div
      role="note"
      className={`inline-flex items-center gap-2 rounded-md border border-warm-border bg-surface/95 text-warm-slate font-mono shadow-xs ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-[12px]'
      }`}
    >
      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
      <span>Visualisation only. Not for construction or approval.</span>
    </div>
  );
}

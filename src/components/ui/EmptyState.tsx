import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5D0] dark:border-[#2A3530] bg-white/60 dark:bg-[#101513]/60 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#064E3B]/10 dark:bg-[#064E3B]/35 text-[#064E3B] dark:text-[#D4AF37]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#080B0A] dark:text-[#F1F5F3]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{action}</div>}
    </div>
  );
}

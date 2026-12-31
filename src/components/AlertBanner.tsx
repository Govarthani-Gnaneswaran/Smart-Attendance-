import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

export type AlertTone = 'success' | 'error' | 'warning' | 'info';

interface AlertBannerProps {
  tone: AlertTone;
  children: React.ReactNode;
  className?: string;
}

const STYLES: Record<AlertTone, string> = {
  success: 'bg-[#e7f7f2] border-[#b6e5d6] text-[#0b7a5d]',
  error: 'bg-[#fdedf0] border-[#f5c2ca] text-[#b42336]',
  warning: 'bg-[#fef6e4] border-[#f5dfa8] text-[#9a5f04]',
  info: 'bg-[#e6f4fa] border-[#b5deee] text-[#0c6280]',
};

const ICONS: Record<AlertTone, typeof Info> = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export function AlertBanner({ tone, children, className = '' }: AlertBannerProps) {
  const Icon = ICONS[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${STYLES[tone]} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

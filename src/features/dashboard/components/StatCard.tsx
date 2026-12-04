import { cn } from '@/lib/cn';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  iconBg?: string;
  trend?: { value: number; label: string };
}

export function StatCard({ title, value, subtitle, icon, iconBg = 'var(--color-primary-subtle)', trend }: StatCardProps) {
  const isUp = trend ? trend.value >= 0 : null;

  return (
    <div className="bg-card-bg border border-card-border rounded-lg p-5 shadow-(--color-card-shadow) flex items-start gap-4">
      <div className="w-11 h-11 rounded-md flex items-center justify-center shrink-0" style={{ background: iconBg }}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-text-tertiary uppercase tracking-wider mb-1">{title}</p>
        <p className="text-2xl font-bold text-text-primary leading-tight m-0">{value}</p>
        {subtitle && <p className="text-xs text-text-tertiary mt-1">{subtitle}</p>}
        {trend && (
          <div className={cn('flex items-center gap-1 mt-1 text-xs font-medium', isUp ? 'text-success' : 'text-error')}>
            {isUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            <span>{Math.abs(trend.value)}% {trend.label}</span>
          </div>
        )}
      </div>
    </div>
  );
}

import type { ReactElement } from 'react';

interface Item {
  name?: string | number;
  value?: number | string | null;
  color?: string;
  dataKey?: string | number;
}

interface ChartTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: Item[];
  formatValue?: (v: number, key: string) => string;
  labelFormatter?: (label: string) => string;
}

/** Shared hover card for every chart — tokens for ink and surface, series colour only on the swatch. */
export function ChartTooltip({ active, label, payload, formatValue, labelFormatter }: ChartTooltipProps): ReactElement | null {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-elevated border border-border-default rounded-md py-2 px-3 shadow-(--shadow-md) text-xs text-text-primary">
      <div className="font-semibold mb-1">{labelFormatter ? labelFormatter(String(label)) : label}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-[2px]" style={{ background: p.color }} aria-hidden="true" />
          <span>{p.name}:</span>
          <strong>
            {p.value === null || p.value === undefined
              ? '—'
              : formatValue
                ? formatValue(Number(p.value), String(p.dataKey))
                : p.value}
          </strong>
        </div>
      ))}
    </div>
  );
}

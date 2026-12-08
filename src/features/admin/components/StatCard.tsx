type Tone = 'neutral' | 'positive' | 'negative';

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
}

const TONE_CLASS: Record<Tone, string> = {
  neutral: 'text-ink',
  positive: 'text-wa',
  negative: 'text-danger',
};

export function StatCard({ label, value, hint, tone = 'neutral' }: StatCardProps) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-line bg-white p-5 dark:bg-slate-900">
      <span className="text-[13px] font-medium text-muted">{label}</span>
      <span className={`font-display text-2xl font-bold ${TONE_CLASS[tone]}`}>{value}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

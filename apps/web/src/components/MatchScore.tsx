export function MatchScore({ score, stale = false, compact = false }: {
  score: number | null | undefined;
  stale?: boolean;
  compact?: boolean;
}) {
  if (score == null) return <span className="text-muted-foreground">—</span>;

  const value = Math.max(0, Math.min(100, score));
  const barColor = value >= 85
    ? 'bg-success'
    : value >= 70
      ? 'bg-warning'
      : value >= 60
        ? 'bg-orange-500'
        : 'bg-destructive';
  const label = `Job match: ${value} out of 100${stale ? ', stale' : ''}`;

  return (
    <span className={`inline-flex items-center gap-2 tabular-nums ${compact ? 'text-xs' : 'text-sm font-medium'}`} title={label} aria-label={label}>
      <span className="shrink-0">{value}</span>
      <span
        className={`block h-1.5 shrink-0 overflow-hidden rounded-full bg-muted ${compact ? 'w-10' : 'w-16'}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <span className={`block h-full rounded-full ${barColor}`} style={{ width: `${value}%` }} />
      </span>
      {stale && <span className="text-muted-foreground">stale</span>}
    </span>
  );
}

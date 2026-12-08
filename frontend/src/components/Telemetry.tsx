interface StateCardProps {
  title: string;
  value: string | number;
  state?: "good" | "bad" | "neutral";
  subtitle?: string;
}

export function StateCard({
  title,
  value,
  state = "neutral",
  subtitle,
}: StateCardProps) {
  return (
    <article className={`telemetry-card ${state}`}>
      <div className="telemetry-title">{title}</div>
      <div className="telemetry-value">{value}</div>
      {subtitle && (
        <div className="telemetry-subtitle">
          {subtitle}
        </div>
      )}
    </article>
  );
}

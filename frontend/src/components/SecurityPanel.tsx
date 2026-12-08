import { StateCard } from "./Telemetry";


type SecurityMetricState =
  | "good"
  | "bad"
  | "neutral";


export interface SecurityMetric {
  id: string;
  label: string;

  value:
    string | number | null;

  state?: SecurityMetricState;
  subtitle?: string | null;
}


export interface SecurityEvent {
  timestamp: string | null;
  title: string;
  message: string | null;

  detector?: string | null;
  category?: string | null;

  source?: string | null;
  destination?: string | null;
}


export interface SecurityState {
  status: string;

  metrics: SecurityMetric[];

  latest_event:
    SecurityEvent | null;

  recent_window_seconds?:
    number | null;
}


function formatDate(
  value: string | null,
): string {

  if (!value) {
    return "—";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return value;
  }

  return date.toLocaleString(
    undefined,
    {
      timeZoneName: "short",
    },
  );
}


export function SecurityPanel({
  data,
}: {
  data: SecurityState;
}) {

  const event =
    data.latest_event;

  const windowMinutes =
    data.recent_window_seconds
      ? Math.round(
          data.recent_window_seconds
          / 60
        )
      : null;


  return (
    <section className="live-section">

      <div className="section-heading">
        <div>

          <div className="section-kicker">
            LIVE TELEMETRY
          </div>

          <h2>
            Security State
          </h2>

        </div>


        <span
          className={
            data.status === "healthy"
              ? "overall-state healthy-state"
              : "overall-state degraded-state"
          }
        >
          {data.status.toUpperCase()}
        </span>

      </div>


      <div className="telemetry-grid">

        {data.metrics.map(
          (metric) => (

            <StateCard
              key={metric.id}
              title={metric.label}
              value={
                metric.value ?? "-"
              }
              state={
                metric.state
                ?? "neutral"
              }
              subtitle={
                metric.subtitle
                ?? undefined
              }
            />

          )
        )}

      </div>


      {event ? (

        <article className="latest-event">

          <div className="latest-event-title">
            {event.title
              || "Latest Security Event"}
          </div>


          <div className="latest-event-message">
            {event.message
              ?? "Security event observed"}
          </div>


          <div className="latest-event-meta">

            <span>
              Time:{" "}
              {formatDate(
                event.timestamp
              )}
            </span>


            {event.detector && (
              <span>
                Detector:{" "}
                {event.detector}
              </span>
            )}


            {event.category && (
              <span>
                Category:{" "}
                {event.category}
              </span>
            )}


            {event.source && (
              <span>
                Source:{" "}
                {event.source}
              </span>
            )}


            {event.destination && (
              <span>
                Destination:{" "}
                {event.destination}
              </span>
            )}

          </div>

        </article>

      ) : (

        <article className="latest-event">

          <div className="latest-event-title">
            No Recent Security Events
          </div>


          <div className="latest-event-message">

            {windowMinutes !== null
              ? (
                  `No security events in the last `
                  + `${windowMinutes} minutes.`
                )
              : "No recent security events reported."}

          </div>

        </article>

      )}

    </section>
  );
}

import {
  useCallback,
  useEffect,
  useState,
} from "react";


type PortalHealth =
  | "healthy"
  | "degraded"
  | "unreachable"
  | "unknown";


interface Portal {
  id: string;
  label: string;
  description: string;

  mode: "embed" | "open";

  open_url: string | null;
  embed_url: string | null;

  status: PortalHealth;
  detail: string;
  latency_ms: number | null;
}


interface PortalResponse {
  checked_at: string;
  portals: Portal[];
}


function statusLabel(
  value: PortalHealth,
): string {
  switch (value) {
    case "healthy":
      return "REACHABLE";

    case "degraded":
      return "DEGRADED";

    case "unreachable":
      return "UNREACHABLE";

    default:
      return "UNKNOWN";
  }
}


export function PortalPanel() {
  const [data, setData] =
    useState<PortalResponse | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);


  const refresh =
    useCallback(async () => {
      setLoading(true);

      try {
        const response = await fetch(
          "/api/portals",
          {
            cache: "no-store",
          },
        );

        if (!response.ok) {
          throw new Error(
            `HTTP ${response.status}`
          );
        }

        const payload:
          PortalResponse =
            await response.json();

        setData(payload);
        setError(null);

      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Portal status unavailable",
        );

      } finally {
        setLoading(false);
      }
    }, []);


  useEffect(() => {
    refresh();

    const timer =
      window.setInterval(
        refresh,
        15000,
      );

    return () =>
      window.clearInterval(timer);

  }, [refresh]);


  return (
    <section className="live-section portal-section">

      <div className="section-heading">
        <div>
          <div className="section-kicker">
            OPERATIONS ACCESS
          </div>

          <h2>
            Integrated Portals
          </h2>
        </div>

        <button
          className="portal-refresh"
          disabled={loading}
          onClick={refresh}
        >
          {loading
            ? "REFRESHING..."
            : "REFRESH PORTALS"}
        </button>
      </div>


      {error && (
        <div className="scenario-error">
          Portal API: {error}
        </div>
      )}


      <div className="portal-grid">

        {data?.portals.map(
          (portal) => (
            <article
              className="portal-card"
              key={portal.id}
            >

              <div className="portal-card-header">

                <div>
                  <div className="portal-title">
                    {portal.label}
                  </div>

                  <div className="portal-description">
                    {portal.description}
                  </div>
                </div>

                <span
                  className={
                    `portal-state portal-${portal.status}`
                  }
                >
                  {statusLabel(
                    portal.status
                  )}
                </span>

              </div>


              <div className="portal-meta">
                <span>
                  {portal.detail}
                </span>

                {portal.latency_ms !== null && (
                  <span>
                    {portal.latency_ms} ms
                  </span>
                )}

                <span>
                  {portal.mode === "embed"
                    ? "EMBED ENABLED"
                    : "OPEN ONLY"}
                </span>
              </div>


              {portal.mode === "embed" &&
                portal.embed_url && (
                <div className="portal-frame-wrap">
                  <iframe
                    className="portal-frame"
                    src={portal.embed_url}
                    title={`${portal.label} portal`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}


              <div className="portal-actions">

                {portal.open_url && (
                  <a
                    className="portal-open"
                    href={portal.open_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    OPEN PORTAL
                  </a>
                )}

              </div>

            </article>
          )
        )}

      </div>

    </section>
  );
}

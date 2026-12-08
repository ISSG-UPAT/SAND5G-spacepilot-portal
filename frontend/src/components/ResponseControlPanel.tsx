import {
  useCallback,
  useEffect,
  useState,
} from "react";


interface BlockedEntry {
  ip: string;
  timeout_seconds: number | null;
}


interface BlockedResponse {
  status: string;
  count: number;
  entries: BlockedEntry[];
  checked_at: string;
}


function formatRemaining(
  seconds: number | null,
): string {
  if (seconds === null) {
    return "No expiry reported";
  }

  if (seconds < 60) {
    return `${seconds}s`;
  }

  const minutes =
    Math.floor(seconds / 60);

  if (minutes < 60) {
    return `${minutes}m`;
  }

  const hours =
    Math.floor(minutes / 60);

  const remainingMinutes =
    minutes % 60;

  if (hours < 24) {
    return remainingMinutes
      ? `${hours}h ${remainingMinutes}m`
      : `${hours}h`;
  }

  const days =
    Math.floor(hours / 24);

  const remainingHours =
    hours % 24;

  return remainingHours
    ? `${days}d ${remainingHours}h`
    : `${days}d`;
}


async function responseError(
  response: Response,
): Promise<string> {
  try {
    const payload =
      await response.json();

    if (
      payload
      && typeof payload.detail === "string"
    ) {
      return payload.detail;
    }
  } catch {
    // Use HTTP status below.
  }

  return `HTTP ${response.status}`;
}


export function ResponseControlPanel() {
  const [data, setData] =
    useState<BlockedResponse | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [busyIp, setBusyIp] =
    useState<string | null>(null);


  const refresh =
    useCallback(async () => {
      setLoading(true);

      try {
        const response = await fetch(
          "/api/response/blocked",
          {
            cache: "no-store",
          },
        );

        if (!response.ok) {
          throw new Error(
            await responseError(
              response
            )
          );
        }

        const payload:
          BlockedResponse =
            await response.json();

        setData(payload);
        setError(null);

      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Response state unavailable"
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
        10000,
      );

    return () =>
      window.clearInterval(timer);

  }, [refresh]);


  const unblock =
    useCallback(
      async (ip: string) => {
        if (
          !window.confirm(
            `Unblock ${ip}?`
          )
        ) {
          return;
        }

        setBusyIp(ip);
        setError(null);

        try {
          const response = await fetch(
            "/api/response/unblock",
            {
              method: "POST",
              headers: {
                "Content-Type":
                  "application/json",
              },
              body: JSON.stringify({
                ip,
              }),
            },
          );

          if (!response.ok) {
            throw new Error(
              await responseError(
                response
              )
            );
          }

          await refresh();

        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to unblock IP"
          );

        } finally {
          setBusyIp(null);
        }
      },
      [refresh],
    );


  const count =
    data?.count ?? 0;


  return (
    <section className="live-section response-section">

      <div className="section-heading">
        <div>
          <div className="section-kicker">
            AUTOMATED RESPONSE
          </div>

          <h2>
            Response Control
          </h2>

          <div className="response-subtitle">
            Sources under active response containment.
            Enforcement details are supplied by the connected
            response backend.
          </div>
        </div>

        <div className="response-heading-actions">

          <span
            className={
              count > 0
                ? "response-count response-count-active"
                : "response-count response-count-clear"
            }
          >
            {count > 0
              ? `${count} ACTIVE`
              : "CLEAR"}
          </span>

          <button
            className="response-refresh"
            disabled={loading}
            onClick={refresh}
          >
            {loading
              ? "REFRESHING..."
              : "REFRESH"}
          </button>

        </div>
      </div>


      {error && (
        <div className="scenario-error">
          Response Control: {error}
        </div>
      )}


      {data && data.entries.length === 0 && (
        <div className="response-empty">
          No IP addresses are currently
          under response containment.
        </div>
      )}


      {data && data.entries.length > 0 && (
        <div className="response-table-wrap">

          <div className="response-table response-table-header">
            <span>IP ADDRESS</span>
            <span>REMAINING</span>
            <span>ACTION</span>
          </div>

          {data.entries.map(
            (entry) => (
              <div
                className="response-table response-table-row"
                key={entry.ip}
              >
                <code>
                  {entry.ip}
                </code>

                <span>
                  {formatRemaining(
                    entry.timeout_seconds
                  )}
                </span>

                <button
                  className="response-unblock"
                  disabled={
                    busyIp !== null
                  }
                  onClick={() =>
                    unblock(
                      entry.ip
                    )
                  }
                >
                  {busyIp === entry.ip
                    ? "UNBLOCKING..."
                    : "UNBLOCK"}
                </button>
              </div>
            )
          )}

        </div>
      )}

    </section>
  );
}

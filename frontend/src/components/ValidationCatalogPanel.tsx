import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";


interface ValidationEntry {
  id: string;
  label: string;
  type: string;
}


interface RunnerState {
  available: boolean;
  status: string;
  active_run_id: string | null;
}


interface CatalogResponse {
  scenarios: ValidationEntry[];
  runner: RunnerState;
}


interface RunMetric {
  label: string;
  value: number | string | null;
}


interface RunState {
  run_id: string;

  scenario_id: string;
  scenario_label: string;
  scenario_type: string;

  status: string;
  started_at: string;
  finished_at: string | null;

  exit_code: number | null;
  arg_count?: number;
  log_bytes?: number;

  evidence_stages: EvidenceStage[];
  metrics?: RunMetric[];

  summary?: string | null;
}


type EvidenceStatus =
  | "pass"
  | "fail"
  | "waiting"
  | "unknown"
  | "not-observable"
  | "not-applicable";


interface EvidenceStage {
  id: string;
  label: string;
  status: EvidenceStatus;

  value?:
    number | string | null;

  detail?: string | null;
}


const API_BASE = "/api/validation";

const RUN_SESSION_KEY =
  "sand5g.validation.latestRun";

const EVENTS_SESSION_KEY =
  "sand5g.validation.latestEvents";


function storedRun(): RunState | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw =
      window.sessionStorage.getItem(
        RUN_SESSION_KEY
      );

    if (!raw) {
      return null;
    }

    const parsed =
      normalizeRun(
        JSON.parse(raw)
      );

    if (
      typeof parsed.run_id !== "string" ||
      !parsed.run_id
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}


function storedEvents(): string[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw =
      window.sessionStorage.getItem(
        EVENTS_SESSION_KEY
      );

    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter(
        (item): item is string =>
          typeof item === "string"
      )
      .slice(-250);
  } catch {
    return [];
  }
}


function scenarioDisplayName(
  label: string,
  index: number,
): string {
  const scenarioNumber =
    index >= 0
      ? `Scenario ${index + 1}`
      : "Scenario";

  const friendly = label
    .replace(/\.[^.]+$/, "")
    .replace(/^\d+[_\-\s]*/, "")
    .replace(/[_-]+/g, " ")
    .replace(
      /([a-z0-9])([A-Z])/g,
      "$1 $2",
    )
    .replace(/\s+/g, " ")
    .trim();

  return friendly
    ? `${scenarioNumber} — ${friendly}`
    : scenarioNumber;
}


function statusText(value?: string): string {
  if (!value) return "UNKNOWN";

  return value
    .replace(/[_-]/g, " ")
    .toUpperCase();
}


function terminalStatus(status?: string): boolean {
  return [
    "completed",
    "failed",
    "stopped",
    "timeout",
    "timed_out",
  ].includes(
    String(status ?? "").toLowerCase()
  );
}


function runBadgeClass(status?: string): string {
  switch (
    String(status ?? "").toLowerCase()
  ) {
    case "completed":
      return "run-complete";

    case "running":
    case "starting":
      return "run-observing";

    case "failed":
    case "timeout":
    case "timed_out":
      return "run-failed";

    default:
      return "";
  }
}


function parseArguments(input: string): string[] {
  const result: string[] = [];

  let current = "";
  let quote: "'" | '"' | null = null;
  let escaped = false;

  for (const char of input) {
    if (escaped) {
      current += char;
      escaped = false;
      continue;
    }

    if (char === "\\") {
      escaped = true;
      continue;
    }

    if (quote) {
      if (char === quote) {
        quote = null;
      } else {
        current += char;
      }

      continue;
    }

    if (
      char === "'" ||
      char === '"'
    ) {
      quote = char;
      continue;
    }

    if (/\s/.test(char)) {
      if (current) {
        result.push(current);
        current = "";
      }

      continue;
    }

    current += char;
  }

  if (escaped) {
    current += "\\";
  }

  if (current) {
    result.push(current);
  }

  return result;
}


function normalizeRun(
  payload: unknown,
): RunState {
  if (
    payload &&
    typeof payload === "object"
  ) {
    const object =
      payload as Record<string, unknown>;

    if (
      object.run &&
      typeof object.run === "object"
    ) {
      return object.run as RunState;
    }

    return object as unknown as RunState;
  }

  throw new Error(
    "Invalid run response"
  );
}


async function responseError(
  response: Response,
): Promise<string> {
  try {
    const payload = await response.json();

    if (
      payload &&
      typeof payload.detail === "string"
    ) {
      return payload.detail;
    }
  } catch {
    // Fall through.
  }

  return `HTTP ${response.status}`;
}


function observedStatus(
  value: number,
  runStatus: string,
): EvidenceStatus {
  if (value > 0) {
    return "pass";
  }

  if (!terminalStatus(runStatus)) {
    return "waiting";
  }

  return "unknown";
}


export function ValidationCatalogPanel() {
  const [catalog, setCatalog] =
    useState<CatalogResponse | null>(null);

  const [selectedId, setSelectedId] =
    useState("");

  const [argumentText, setArgumentText] =
    useState("");

  const [run, setRun] =
    useState<RunState | null>(
      () => storedRun()
    );

  const [events, setEvents] =
    useState<string[]>(
      () => storedEvents()
    );

  const [starting, setStarting] =
    useState(false);

  const [stopping, setStopping] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [selectorOpen, setSelectorOpen] =
    useState(false);

  const eventSourceRef =
    useRef<EventSource | null>(null);

  const selectorRef =
    useRef<HTMLDivElement | null>(null);


  useEffect(() => {
    try {
      if (run) {
        window.sessionStorage.setItem(
          RUN_SESSION_KEY,
          JSON.stringify(run),
        );
      } else {
        window.sessionStorage.removeItem(
          RUN_SESSION_KEY
        );
      }
    } catch {
      // Session persistence is best-effort.
    }
  }, [run]);


  useEffect(() => {
    try {
      if (events.length > 0) {
        window.sessionStorage.setItem(
          EVENTS_SESSION_KEY,
          JSON.stringify(events),
        );
      } else {
        window.sessionStorage.removeItem(
          EVENTS_SESSION_KEY
        );
      }
    } catch {
      // Session persistence is best-effort.
    }
  }, [events]);


  const entries =
    catalog?.scenarios ?? [];


  const selected = useMemo(
    () =>
      entries.find(
        (entry) =>
          entry.id === selectedId
      ) ?? null,
    [entries, selectedId],
  );


  const stages =
    useMemo(
      () =>
        run?.evidence_stages ?? [],
      [run],
    );


  const loadCatalog =
    useCallback(async (
      manual = false,
    ) => {
      if (manual) {
        setRefreshing(true);
      }

      try {
        const response = await fetch(
          API_BASE,
          {
            cache: "no-store",
          },
        );

        if (!response.ok) {
          throw new Error(
            await responseError(response),
          );
        }

        const payload:
          CatalogResponse =
            await response.json();

        setCatalog(payload);
        setError(null);

        setSelectedId((current) => {
          if (
            current &&
            payload.scenarios.some(
              (item) =>
                item.id === current
            )
          ) {
            return current;
          }

          return (
            payload.scenarios[0]?.id ?? ""
          );
        });

      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Catalog unavailable",
        );

      } finally {
        if (manual) {
          setRefreshing(false);
        }
      }
    }, []);


  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);


  useEffect(() => {
    const closeOnPointerDown = (
      event: MouseEvent,
    ) => {
      if (
        selectorRef.current &&
        !selectorRef.current.contains(
          event.target as Node
        )
      ) {
        setSelectorOpen(false);
      }
    };

    const closeOnEscape = (
      event: KeyboardEvent,
    ) => {
      if (event.key === "Escape") {
        setSelectorOpen(false);
      }
    };

    document.addEventListener(
      "mousedown",
      closeOnPointerDown,
    );

    document.addEventListener(
      "keydown",
      closeOnEscape,
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        closeOnPointerDown,
      );

      document.removeEventListener(
        "keydown",
        closeOnEscape,
      );
    };
  }, []);


  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);


  const appendEvent =
    useCallback((text: string) => {
      if (!text) return;

      setEvents((current) =>
        [...current, text].slice(-250)
      );
    }, []);


  const startEventStream =
    useCallback(
      (runId: string) => {
        eventSourceRef.current?.close();

        const source = new EventSource(
          `${API_BASE}/runs/${
            encodeURIComponent(runId)
          }/events`,
        );

        eventSourceRef.current = source;

        source.onmessage = (event) => {
          let line = event.data;

          try {
            const payload =
              JSON.parse(event.data);

            if (
              payload &&
              typeof payload === "object"
            ) {
              line =
                payload.message ??
                payload.line ??
                payload.data ??
                JSON.stringify(payload);
            }
          } catch {
            // Plain text.
          }

          appendEvent(
            String(line)
          );
        };
      },
      [appendEvent],
    );


  const startValidation =
    useCallback(async () => {
      if (
        !selected ||
        starting
      ) {
        return;
      }

      setStarting(true);
      setError(null);
      setEvents([]);
      setRun(null);

      try {
        const response = await fetch(
          `${API_BASE}/run`,
          {
            method: "POST",
            headers: {
              "Content-Type":
                "application/json",
            },
            body: JSON.stringify({
              scenario_id: selected.id,
              args: parseArguments(
                argumentText
              ),
            }),
          },
        );

        if (!response.ok) {
          throw new Error(
            await responseError(response),
          );
        }

        const payload =
          normalizeRun(
            await response.json()
          );

        if (!payload.run_id) {
          throw new Error(
            "Runner did not return a run ID"
          );
        }

        setRun(payload);

        startEventStream(
          payload.run_id
        );

        await loadCatalog();

      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Scenario could not be started",
        );

      } finally {
        setStarting(false);
      }
    }, [
      selected,
      starting,
      argumentText,
      startEventStream,
      loadCatalog,
    ]);


  useEffect(() => {
    if (!run?.run_id) {
      return;
    }

    const runId = run.run_id;

    const timer =
      window.setInterval(
        async () => {
          try {
            const response =
              await fetch(
                `${API_BASE}/runs/${
                  encodeURIComponent(
                    runId
                  )
                }`,
                {
                  cache: "no-store",
                },
              );

            if (!response.ok) {
              return;
            }

            const payload =
              normalizeRun(
                await response.json()
              );

            setRun(payload);

            if (
              terminalStatus(
                payload.status
              )
            ) {
              eventSourceRef.current
                ?.close();

              eventSourceRef.current =
                null;

              await loadCatalog();
            }

          } catch {
            // Keep last displayed state.
          }
        },
        1000,
      );

    return () =>
      window.clearInterval(timer);

  }, [
    run?.run_id,
    loadCatalog,
  ]);


  const stopValidation =
    useCallback(async () => {
      if (
        !run?.run_id ||
        stopping
      ) {
        return;
      }

      setStopping(true);
      setError(null);

      try {
        const response = await fetch(
          `${API_BASE}/runs/${
            encodeURIComponent(
              run.run_id
            )
          }/stop`,
          {
            method: "POST",
          },
        );

        if (!response.ok) {
          throw new Error(
            await responseError(response),
          );
        }

        eventSourceRef.current?.close();
        eventSourceRef.current = null;

        await loadCatalog();

      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Scenario could not be stopped",
        );

      } finally {
        setStopping(false);
      }
    }, [
      run?.run_id,
      stopping,
      loadCatalog,
    ]);


  const runnerReady =
    catalog?.runner.available === true;

  const activeRun =
    catalog?.runner.active_run_id ??
    null;

  const thisRunActive =
    Boolean(
      activeRun &&
      run?.run_id === activeRun
    );


  return (
    <section
      className="live-section validation-section"
    >

      <div className="section-heading">
        <div>
          <div className="section-kicker">
            VALIDATION CONTROL
          </div>

          <h2>
            Validation Scenario Catalog
          </h2>
        </div>

        <div className="validation-heading-actions">
          <button
            className="validation-refresh-button"
            disabled={refreshing}
            onClick={() =>
              loadCatalog(true)
            }
          >
            {refreshing
              ? "REFRESHING..."
              : "REFRESH SCENARIOS"}
          </button>

          <span
            className={
              runnerReady
                ? "overall-state healthy-state"
                : "overall-state degraded-state"
            }
          >
            {runnerReady
              ? `${entries.length} SCENARIOS READY`
              : "RUNNER UNAVAILABLE"}
          </span>
        </div>
      </div>


      {error && (
        <div className="scenario-error">
          {error}
        </div>
      )}


      <div className="validation-layout">

        <div className="validation-selector-panel">

          <label className="validation-label">
            Select scenario
          </label>

          <div
            className="validation-dropdown"
            ref={selectorRef}
          >
            <button
              type="button"
              className={
                `validation-select validation-select-button${
                  selectorOpen
                    ? " validation-select-open"
                    : ""
                }`
              }
              aria-haspopup="listbox"
              aria-expanded={selectorOpen}
              disabled={
                !runnerReady ||
                Boolean(activeRun) ||
                starting
              }
              onClick={() =>
                setSelectorOpen(
                  (current) => !current
                )
              }
            >
              <span>
                {selected
                  ? scenarioDisplayName(
                      selected.label,
                      entries.findIndex(
                        (entry) =>
                          entry.id === selected.id
                      ),
                    )
                  : "Select scenario"}
              </span>

              <span
                className="validation-select-chevron"
                aria-hidden="true"
              >
                ▾
              </span>
            </button>

            {selectorOpen && (
              <div
                className="validation-select-menu"
                role="listbox"
                aria-label="Validation scenarios"
              >
                {entries.map(
                  (entry, index) => {
                    const active =
                      entry.id === selectedId;

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={
                          `validation-select-option${
                            active
                              ? " validation-select-option-active"
                              : ""
                          }`
                        }
                        onClick={() => {
                          setSelectedId(entry.id);
                          setSelectorOpen(false);
                        }}
                      >
                        {scenarioDisplayName(
                          entry.label,
                          index,
                        )}
                      </button>
                    );
                  }
                )}
              </div>
            )}
          </div>


          {selected && (
            <div className="validation-selected">
              <div>
                <span className="validation-selected-label">
                  Selected scenario
                </span>

                <strong>
                    {scenarioDisplayName(
                      selected.label,
                      entries.findIndex(
                        (entry) =>
                          entry.id === selected.id
                      ),
                    )}
                  </strong>
              </div>
            </div>
          )}


          <label className="validation-label validation-args-label">
            Parameters (optional)
          </label>

          <input
            className="validation-args"
            type="text"
            value={argumentText}
            disabled={
              !runnerReady ||
              Boolean(activeRun) ||
              starting
            }
            placeholder="Optional scenario parameters"
            onChange={(event) =>
              setArgumentText(
                event.target.value
              )
            }
          />

          <div className="validation-help">
              Quoted values containing spaces are
              treated as one parameter.
            </div>


          <div className="validation-actions">

            <button
              className="scenario-run-button"
              disabled={
                !runnerReady ||
                !selected ||
                Boolean(activeRun) ||
                starting
              }
              onClick={startValidation}
            >
              {starting
                ? "STARTING..."
                : activeRun
                  ? "RUN ACTIVE"
                  : "RUN SELECTED SCENARIO"}
            </button>


            <button
              className="validation-stop-button"
              disabled={
                !thisRunActive ||
                stopping
              }
              onClick={stopValidation}
            >
              {stopping
                ? "STOPPING..."
                : "STOP"}
            </button>

          </div>

        </div>


        <div className="validation-runtime">

          <div className="validation-runtime-header">
            <div>
              <div className="pipeline-title">
                Live Execution
              </div>

              <div className="pipeline-subtitle">
                {run?.run_id
                  ? `Run ${run.run_id}`
                  : "No active run"}
              </div>
            </div>

            {run?.status && (
              <span
                className={
                  `run-state ${
                    runBadgeClass(
                      run.status
                    )
                  }`
                }
              >
                {statusText(
                  run.status
                )}
              </span>
            )}
          </div>


          <div className="validation-console">
            {events.length === 0 ? (
              <div className="validation-console-empty">
                Select a scenario and start a run
                to view live execution events.
              </div>
            ) : (
              events.map(
                (line, index) => (
                  <div
                    className="validation-console-line"
                    key={index}
                  >
                    {line}
                  </div>
                )
              )
            )}
          </div>

        </div>

      </div>


      <div className="pipeline-panel">

        <div className="pipeline-header">
          <div>
            <div className="pipeline-title">
              Evidence Pipeline
            </div>

            <div className="pipeline-subtitle">
              {run
                ? `Run ${run.run_id}`
                : "No validation run recorded"}
            </div>
          </div>

          {run && (
            <span
              className={
                `run-state ${
                  runBadgeClass(
                    run.status
                  )
                }`
              }
            >
              {statusText(
                run.status
              )}
            </span>
          )}
        </div>


        {!run ? (
          <div className="pipeline-empty">
            Run a selected validation scenario
            to populate pipeline evidence.
          </div>
        ) : (
          <>
            <div className="pipeline-stages">
              {stages.map(
                (stage, index) => (
                  <div
                    className="pipeline-stage-wrap"
                    key={stage.id}
                  >
                    <article
                      className={
                        `pipeline-stage stage-${stage.status}`
                      }
                    >
                      <div className="pipeline-stage-top">
                        <span className="pipeline-dot" />

                        <span className="pipeline-stage-status">
                          {statusText(
                            stage.status
                          )}
                        </span>
                      </div>

                      <div className="pipeline-stage-label">
                        {stage.label}
                      </div>

                      {stage.value !== undefined &&
                        stage.value !== null && (
                        <div className="pipeline-stage-delta">
                          {stage.value}
                        </div>
                      )}

                      {stage.detail && (
                        <div className="pipeline-stage-detail">
                          {stage.detail}
                        </div>
                      )}
                    </article>

                    {index <
                      stages.length - 1 && (
                      <div className="pipeline-arrow">
                        →
                      </div>
                    )}
                  </div>
                ),
              )}
            </div>


            {run.metrics &&
              run.metrics.length > 0 && (
              <div className="run-metrics">
                {run.metrics.map(
                  (metric, index) => (
                    <span
                      key={
                        `${metric.label}-${index}`
                      }
                    >
                      {metric.label}:{" "}
                      <strong>
                        {metric.value ?? "—"}
                      </strong>
                    </span>
                  )
                )}
              </div>
            )}

            <div className="pipeline-subtitle">
              {run.summary ??
                (
                  "Evidence stages are reported "
                  + "by the connected validation backend."
                )}
            </div>
          </>
        )}

      </div>

    </section>
  );
}

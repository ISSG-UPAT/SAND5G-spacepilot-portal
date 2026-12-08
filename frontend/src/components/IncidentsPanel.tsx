import {
  useCallback,
  useEffect,
  useState,
} from "react";


interface DescriptionItem {
  name: string | null;
  description: string;
}


interface InvestigationLog {
  id: string;
  message: string;
  user: string | null;
  start_date: number | null;
  status: string | null;
}


interface InvestigationTask {
  id: string;
  title: string;
  status: string;
  owner: string | null;
  flag: boolean;
  start_date: number | null;
  end_date: number | null;
  logs: InvestigationLog[];
  log_count: number;
}


type IncidentCategory =
  | "detection"
  | "vulnerability"
  | "other";


interface IncidentCase {
  id: string | null;
  number: number | null;

  title: string;
  status: string | null;
  category: IncidentCategory;

  severity: number | null;
  severity_label: string;

  tlp: number | null;
  tlp_label: string;

  pap: number | null;
  pap_label: string;

  assignee: string | null;
  owner: string | null;

  start_date: number | null;
  end_date: number | null;

  resolution_status:
    string | null;

  impact_status:
    string | null;

  summary:
    string | null;

  flag: boolean;

  tags: string[];

  additional_information:
    string | null;

  description:
    DescriptionItem[];

  description_count:
    number;

  investigation_task:
    InvestigationTask | null;
}


interface IncidentResponse {
  status: string;
  checked_at: string;
  count: number;
  cases: IncidentCase[];

  total_count?: number;

  vulnerability_count?: number;
  vulnerability_cases?: IncidentCase[];

  priority_count?: number;
  priority_findings?: IncidentCase[];
}


function extractCves(
  descriptions: DescriptionItem[],
): string[] {

  const found = new Set<string>();

  for (const item of descriptions) {

    const source = [
      item.name ?? "",
      item.description ?? "",
    ].join("\n");

    const pattern =
      /\bCVE-\d{4}-\d{4,}\b/gi;

    let match:
      RegExpExecArray | null = null;

    while (
      (
        match =
          pattern.exec(source)
      ) !== null
    ) {
      found.add(
        match[0].toUpperCase()
      );
    }
  }

  return Array.from(found);
}


function caseIdentity(
  item: IncidentCase,
): string {

  if (item.id) {
    return `id:${item.id}`;
  }

  if (item.number !== null) {
    return `number:${item.number}`;
  }

  return (
    `fallback:${item.title}:`
    + String(
      item.start_date ?? 0
    )
  );
}


function isCveFinding(
  item: IncidentCase,
): boolean {

  return (
    item.category === "vulnerability"
    && extractCaseCves(item).length > 0
  );
}


function extractCaseCves(
  item: IncidentCase,
): string[] {

  return extractCves([
    {
      name: "title",
      description:
        item.title,
    },
    ...item.description,
  ]);
}


type ReportFilter =
  | "all"
  | "detection"
  | "vulnerability";


function reportCategory(
  item: IncidentCase,
): IncidentCategory {

  return item.category
    ?? "other";
}


function reportCategoryLabel(
  item: IncidentCase,
): string {

  const category =
    reportCategory(item);

  if (category === "detection") {
    return "DETECTION";
  }

  if (category === "vulnerability") {
    return "VULNERABILITY";
  }

  return "OTHER";
}


function formatDate(
  value: number | null,
): string {

  if (!value) {
    return "—";
  }

  return new Date(
    value
  ).toLocaleString(
    undefined,
    { timeZoneName: "short" },
  );
}


async function apiError(
  response: Response,
): Promise<string> {

  try {
    const payload =
      await response.json();

    if (
      payload
      && typeof payload.detail
        === "string"
    ) {
      return payload.detail;
    }

  } catch {
    // Use HTTP status.
  }

  return `HTTP ${response.status}`;
}


export function IncidentsPanel() {

  const [data, setData] =
    useState<
      IncidentResponse | null
    >(null);

  const [error, setError] =
    useState<string | null>(
      null
    );

  const [loading, setLoading] =
    useState(false);

  const [
    reportFilter,
    setReportFilter,
  ] = useState<ReportFilter>("all");

  const [busyCase, setBusyCase] =
    useState<string | null>(null);

  const [
    commentDrafts,
    setCommentDrafts,
  ] = useState<
    Record<string, string>
  >({});

  const [
    actionMessages,
    setActionMessages,
  ] = useState<
    Record<string, string>
  >({});


  const [
    closeDrafts,
    setCloseDrafts,
  ] = useState<
    Record<
      string,
      {
        resolution_status: string;
        impact_status: string;
        summary: string;
      }
    >
  >({});


  const refresh =
    useCallback(async () => {

      setLoading(true);

      try {
        const response =
          await fetch(
            "/api/incidents",
            {
              cache: "no-store",
            },
          );

        if (!response.ok) {
          throw new Error(
            await apiError(
              response
            )
          );
        }

        const payload:
          IncidentResponse =
            await response.json();

        setData(payload);
        setError(null);

      } catch (err) {

        setError(
          err instanceof Error
            ? err.message
            : "Threat reports unavailable"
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
      window.clearInterval(
        timer
      );

  }, [refresh]);


  const updateCase =
    useCallback(
      async (
        caseId: string,
        payload: Record<
          string,
          unknown
        >,
      ) => {

        setBusyCase(
          caseId
        );

        try {
          const response =
            await fetch(
              "/api/incidents/"
              + encodeURIComponent(
                  caseId
                ),
              {
                method: "PATCH",

                headers: {
                  "Content-Type":
                    "application/json",
                },

                body:
                  JSON.stringify(
                    payload
                  ),
              },
            );


          if (!response.ok) {
            throw new Error(
              await apiError(
                response
              )
            );
          }


          await refresh();


        } catch (err) {

          window.alert(
            err instanceof Error
              ? err.message
              : (
                  "Unable to update incident"
                )
          );


        } finally {
          setBusyCase(
            null
          );
        }

      },
      [refresh],
    );


  const updateTask =
    useCallback(
      async (
        taskId: string,
        update: {
          status?: string;
          flag?: boolean;
        },
      ) => {

        if (
          update.status
            === "Completed"
          && !window.confirm(
            "Complete this investigation task?"
          )
        ) {
          return;
        }


        setBusyCase(taskId);

        try {
          const response =
            await fetch(
              "/api/incidents/tasks/"
              + encodeURIComponent(
                  taskId
                ),
              {
                method: "PATCH",

                headers: {
                  "Content-Type":
                    "application/json",
                },

                body: JSON.stringify(
                  update
                ),
              },
            );


          if (!response.ok) {
            throw new Error(
              await apiError(
                response
              )
            );
          }


          await refresh();


        } catch (err) {

          window.alert(
            err instanceof Error
              ? err.message
              : (
                  "Unable to update investigation task"
                )
          );


        } finally {
          setBusyCase(null);
        }

      },
      [refresh],
    );


  const submitComment =
    useCallback(
      async (
        caseId: string,
      ) => {

        const message =
          (
            commentDrafts[
              caseId
            ] ?? ""
          ).trim();

        if (!message) {
          setActionMessages(
            (previous) => ({
              ...previous,
              [caseId]:
                "Enter an investigation note first.",
            })
          );

          return;
        }


        setBusyCase(caseId);

        setActionMessages(
          (previous) => ({
            ...previous,
            [caseId]: "",
          })
        );


        try {
          const response =
            await fetch(
              "/api/incidents/"
              + encodeURIComponent(
                  caseId
                )
              + "/notes",
              {
                method: "POST",

                headers: {
                  "Content-Type":
                    "application/json",
                },

                body: JSON.stringify({
                  message,
                }),
              },
            );


          if (!response.ok) {
            throw new Error(
              await apiError(
                response
              )
            );
          }


          setCommentDrafts(
            (previous) => ({
              ...previous,
              [caseId]: "",
            })
          );


          setActionMessages(
            (previous) => ({
              ...previous,
              [caseId]:
                "Investigation note added.",
            })
          );


          await refresh();


        } catch (err) {

          setActionMessages(
            (previous) => ({
              ...previous,

              [caseId]:
                err instanceof Error
                  ? err.message
                  : (
                      "Unable to add "
                      + "comment"
                    ),
            })
          );


        } finally {
          setBusyCase(null);
        }

      },
      [
        commentDrafts,
        refresh,
      ],
    );


  const recentCases =
    data?.cases ?? [];

  const vulnerabilityCases =
    data?.vulnerability_cases
    ?? recentCases.filter(
      (item) =>
        reportCategory(item)
        === "vulnerability"
    );

  const reportPool =
    reportFilter === "vulnerability"
      ? vulnerabilityCases
      : recentCases;

  const filteredCases =
    reportPool.filter(
      (item) =>
        reportFilter === "all"
        || reportCategory(item)
          === reportFilter
    );

  const priorityFindings =
    (
      data?.priority_findings
      ?? []
    ).filter(
      (item) =>
        reportFilter === "all"
        || reportCategory(item)
          === reportFilter
    );

  const priorityCaseKeys =
    new Set(
      priorityFindings.map(
        caseIdentity
      )
    );

  const displayCases:
    IncidentCase[] = [
      ...priorityFindings,
    ];

  const displayKeys =
    new Set(
      displayCases.map(
        caseIdentity
      )
    );

  for (const item of filteredCases) {

    const identity =
      caseIdentity(item);

    if (displayKeys.has(identity)) {
      continue;
    }

    displayKeys.add(identity);
    displayCases.push(item);
  }

  const featuredCases =
    displayCases.slice(0, 4);

  const compactCases =
    displayCases.slice(4, 14);


  const cveCases =
    new Map<string, Set<string>>();

  for (
    const item
    of vulnerabilityCases
  ) {

    const caseLabel =
      item.number
        ? `CASE ${item.number}`
        : item.title;

    for (
      const cve
      of extractCaseCves(item)
    ) {

      const relatedCases =
        cveCases.get(cve)
        ?? new Set<string>();

      relatedCases.add(
        caseLabel
      );

      cveCases.set(
        cve,
        relatedCases,
      );
    }
  }

  const cveSummary =
    Array.from(
      cveCases.entries()
    )
      .map(
        ([cve, relatedCases]) => ({
          cve,
          cases:
            Array.from(
              relatedCases
            ),
        })
      )
      .sort(
        (left, right) =>
          left.cve.localeCompare(
            right.cve
          )
      );

  return (
    <div className="incidents-page">

      <section className="live-section incidents-section">

        <div className="section-heading">

          <div>
            <div className="section-kicker">
              THREAT REPORTING
            </div>

            <h2>
              Recent Threat Reports
            </h2>

            <div className="incidents-subtitle">
              Open CVE findings are pinned when applicable;
              four reports are expanded, followed by up to
              ten compact report entries.
            </div>
          </div>


          <div className="incident-heading-actions">

            <span className="incident-count">
              {data
                ? `${displayCases.length} MATCHING`
                : "—"}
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


          <div className="incident-report-filters">

            <span className="incident-filter-label">
              FILTER
            </span>

            <button
              className={
                reportFilter === "all"
                  ? "incident-filter-button active"
                  : "incident-filter-button"
              }
              onClick={() =>
                setReportFilter("all")
              }
            >
              ALL
            </button>

            <button
              className={
                reportFilter === "detection"
                  ? "incident-filter-button active"
                  : "incident-filter-button"
              }
              onClick={() =>
                setReportFilter("detection")
              }
            >
              DETECTIONS
            </button>

            <button
              className={
                reportFilter === "vulnerability"
                  ? "incident-filter-button active"
                  : "incident-filter-button"
              }
              onClick={() =>
                setReportFilter(
                  "vulnerability"
                )
              }
            >
              VULNERABILITY ASSESSMENTS
            </button>

          </div>


        {error && (
          <div className="scenario-error">
            {error}
          </div>
        )}


        {data
          && filteredCases.length === 0
          && (
            <div className="response-empty">
                No threat reports match
                the selected filter.
              </div>
          )}


        <div className="incident-list">

          {featuredCases.map(
            (item) => (

              <article
                className={
                    "incident-card "
                    + "incident-card-"
                    + (
                      item.status
                      ?? "unknown"
                    ).toLowerCase()
                  }
                key={
                  item.id
                  ?? String(
                    item.number
                  )
                }
              >

                {isCveFinding(item) && (
                    <div
                      className="incident-cve-alert"
                      role="status"
                    >
                      <span aria-hidden="true">⚠</span>
                      {priorityCaseKeys.has(
                        caseIdentity(item)
                      )
                        ? "OPEN FINDING · CVE IDENTIFIED"
                        : "CVE IDENTIFIED"}
                    </div>
                  )}

                <div className="incident-card-header">

                  <div>
                    <div className="incident-case-number">
                      {item.number
                        ? `CASE ${item.number}`
                        : "INCIDENT"}
                    </div>

                    <h3>
                      {item.title}
                    </h3>
                  </div>


                  <div className="incident-card-badges">

                      <span className="incident-severity">
                        {item.severity_label}
                      </span>

                      <span
                        className={
                          "incident-status "
                          + "incident-status-"
                          + (
                            item.status
                            ?? "unknown"
                          ).toLowerCase()
                        }
                      >
                        {item.status ?? "UNKNOWN"}
                      </span>

                    </div>

                </div>


                <div className="incident-meta-grid">


                  <div>
                    <span>
                      TLP
                    </span>

                    <strong>
                      {item.tlp_label}
                    </strong>
                  </div>


                  <div>
                    <span>
                      PAP
                    </span>

                    <strong>
                      {item.pap_label}
                    </strong>
                  </div>


                  <div>
                    <span>
                      Assignee
                    </span>

                    <strong>
                      {item.assignee
                        ?? "—"}
                    </strong>
                  </div>


                  <div>
                    <span>
                      Date
                    </span>

                    <strong>
                      {formatDate(
                        item.start_date
                      )}
                    </strong>
                  </div>

                </div>


                {item.tags.length > 0 && (

                    <div className="incident-field">

                      <span className="incident-field-label">
                        Tags
                      </span>

                      <div className="incident-tags">

                        {item.tags.map(
                          (tag) => (
                            <span
                              className="incident-tag"
                              key={tag}
                            >
                              {tag}
                            </span>
                          )
                        )}

                      </div>

                    </div>

                  )}

                  {item.additional_information && (

                    <div className="incident-field">

                      <span className="incident-field-label">
                        Additional information
                      </span>

                      <div className="incident-additional">
                        {item.additional_information}
                      </div>

                    </div>

                  )}

                  <details className="incident-description">

                  <summary>
                    Description
                    {" "}
                    ({item.description_count})
                  </summary>


                  {item.description.length === 0 && (
                    <div className="incident-muted incident-description-empty">
                      No description entries.
                    </div>
                  )}


                  {item.description.map(
                    (
                      description,
                      index,
                    ) => (

                      <div
                        className="incident-description-item"
                        key={
                          `${description.name ?? "item"}-${index}`
                        }
                      >

                        {description.name && (
                          <strong>
                            {description.name}
                          </strong>
                        )}

                        <p>
                          {description.description
                            || "No description provided."}
                        </p>

                      </div>

                    )
                  )}

                </details>


                <details className="incident-actions">

                  <summary>
                    Actions
                  </summary>


                  {item.id ? (
                    <div className="incident-action-body">

                      {item.investigation_task && (
                        <div className="incident-task-control">

                          <div className="incident-task-heading">

                            <div>
                              <span className="incident-action-label">
                                Investigation task
                              </span>

                              <strong>
                                {
                                  item.investigation_task
                                    .title
                                }
                              </strong>
                            </div>


                            <span className="incident-task-state">
                              {
                                item.investigation_task
                                  .status
                              }
                            </span>

                          </div>


                          <div className="incident-task-meta">

                            <span>
                              Owner:{" "}
                              <strong>
                                {
                                  item.investigation_task
                                    .owner
                                  ?? "—"
                                }
                              </strong>
                            </span>

                            <span>
                              Flagged:{" "}
                              <strong>
                                {
                                  item.investigation_task
                                    .flag
                                  ? "YES"
                                  : "NO"
                                }
                              </strong>
                            </span>

                          </div>


                          <div className="incident-task-actions">

                            <button
                              disabled={
                                busyCase !== null
                                || item.investigation_task
                                     .status
                                   === "Waiting"
                              }
                              onClick={() =>
                                updateTask(
                                  item.investigation_task!.id,
                                  {
                                    status:
                                      "Waiting",
                                  },
                                )
                              }
                            >
                              WAIT
                            </button>


                            <button
                              disabled={
                                busyCase !== null
                                || item.investigation_task
                                     .status
                                   === "InProgress"
                              }
                              onClick={() =>
                                updateTask(
                                  item.investigation_task!.id,
                                  {
                                    status:
                                      "InProgress",
                                  },
                                )
                              }
                            >
                              START / RESUME
                            </button>


                            <button
                              disabled={
                                busyCase !== null
                                || item.investigation_task
                                     .status
                                   === "Completed"
                              }
                              onClick={() =>
                                updateTask(
                                  item.investigation_task!.id,
                                  {
                                    status:
                                      "Completed",
                                  },
                                )
                              }
                            >
                              COMPLETE
                            </button>


                            <button
                              disabled={
                                busyCase !== null
                              }
                              onClick={() =>
                                updateTask(
                                  item.investigation_task!.id,
                                  {
                                    flag:
                                      !item.investigation_task!
                                        .flag,
                                  },
                                )
                              }
                            >
                              {
                                item.investigation_task
                                  .flag
                                ? "UNFLAG"
                                : "FLAG"
                              }
                            </button>

                          </div>


                          <div className="incident-task-log-section">

                            <div className="incident-task-log-heading">
                              Investigation notes
                              <span>
                                {
                                  item.investigation_task
                                    .log_count
                                }
                              </span>
                            </div>


                            {
                              item.investigation_task
                                .logs.length === 0
                              ? (
                                  <div className="incident-muted">
                                    No investigation notes yet.
                                  </div>
                                )
                              : (
                                  <div className="incident-task-logs">

                                    {
                                      item.investigation_task
                                        .logs.map(
                                          (log) => (

                                            <div
                                              className="incident-task-log"
                                              key={
                                                log.id
                                                || String(
                                                  log.start_date
                                                )
                                              }
                                            >

                                              <div className="incident-task-log-meta">

                                                <strong>
                                                  {
                                                    log.user
                                                    ?? "Unknown user"
                                                  }
                                                </strong>

                                                <span>
                                                  {
                                                    formatDate(
                                                      log.start_date
                                                    )
                                                  }
                                                </span>

                                              </div>


                                              <div className="incident-task-log-message">
                                                {
                                                  log.message
                                                  || "—"
                                                }
                                              </div>

                                            </div>

                                          )
                                        )
                                    }

                                  </div>
                                )
                            }

                          </div>

                        </div>
                      )}


                      <div className="incident-case-control">

                        <div className="incident-case-control-heading">

                          <div>
                            <span className="incident-action-label">
                              Case control
                            </span>

                            <strong>
                              {
                                item.status
                                ?? "UNKNOWN"
                              }
                            </strong>
                          </div>


                          <span className="incident-task-state">
                            {
                              item.flag
                              ? "FLAGGED"
                              : "NOT FLAGGED"
                            }
                          </span>

                        </div>


                        <div className="incident-task-meta">

                          <span>
                            Owner:{" "}
                            <strong>
                              {
                                item.owner
                                ?? item.assignee
                                ?? "—"
                              }
                            </strong>
                          </span>

                        </div>


                        <div className="incident-task-actions">

                          <button
                            disabled={
                              busyCase !== null
                            }
                            onClick={() =>
                              updateCase(
                                item.id!,
                                {
                                  action:
                                    "flag",

                                  value:
                                    !item.flag,
                                },
                              )
                            }
                          >
                            {
                              item.flag
                              ? "UNFLAG CASE"
                              : "FLAG CASE"
                            }
                          </button>

                        </div>


                        {
                          item.status
                            === "Resolved"
                          ? (
                              <div className="incident-resolution">

                                <div className="incident-resolution-grid">

                                  <div>
                                    <span>
                                      Resolution
                                    </span>

                                    <strong>
                                      {
                                        item.resolution_status
                                        ?? "—"
                                      }
                                    </strong>
                                  </div>


                                  <div>
                                    <span>
                                      Impact
                                    </span>

                                    <strong>
                                      {
                                        item.impact_status
                                        ?? "—"
                                      }
                                    </strong>
                                  </div>


                                  <div>
                                    <span>
                                      Closed
                                    </span>

                                    <strong>
                                      {
                                        formatDate(
                                          item.end_date
                                        )
                                      }
                                    </strong>
                                  </div>

                                </div>


                                <div className="incident-field">

                                  <span className="incident-field-label">
                                    Closing summary
                                  </span>

                                  <div className="incident-additional">
                                    {
                                      item.summary
                                      || "—"
                                    }
                                  </div>

                                </div>

                              </div>
                            )
                          : (
                              <details className="incident-close-case">

                                <summary>
                                  Close case
                                </summary>


                                <div className="incident-close-grid">

                                  <label>
                                    <span>
                                      Resolution
                                    </span>

                                    <select
                                      value={
                                        (
                                          closeDrafts[
                                            item.id!
                                          ]
                                          ?.resolution_status
                                        )
                                        ?? "Indeterminate"
                                      }
                                      onChange={
                                        (event) =>
                                          setCloseDrafts(
                                            (previous) => ({
                                              ...previous,

                                              [item.id!]: {
                                                resolution_status:
                                                  event.target.value,

                                                impact_status:
                                                  previous[
                                                    item.id!
                                                  ]
                                                  ?.impact_status
                                                  ?? "NotApplicable",

                                                summary:
                                                  previous[
                                                    item.id!
                                                  ]
                                                  ?.summary
                                                  ?? "",
                                              },
                                            })
                                          )
                                      }
                                    >
                                      <option value="Indeterminate">
                                        Indeterminate
                                      </option>

                                      <option value="TruePositive">
                                        True Positive
                                      </option>

                                      <option value="FalsePositive">
                                        False Positive
                                      </option>

                                      <option value="Duplicated">
                                        Duplicated
                                      </option>

                                      <option value="Other">
                                        Other
                                      </option>
                                    </select>
                                  </label>


                                  <label>
                                    <span>
                                      Impact
                                    </span>

                                    <select
                                      value={
                                        (
                                          closeDrafts[
                                            item.id!
                                          ]
                                          ?.impact_status
                                        )
                                        ?? "NotApplicable"
                                      }
                                      onChange={
                                        (event) =>
                                          setCloseDrafts(
                                            (previous) => ({
                                              ...previous,

                                              [item.id!]: {
                                                resolution_status:
                                                  previous[
                                                    item.id!
                                                  ]
                                                  ?.resolution_status
                                                  ?? "Indeterminate",

                                                impact_status:
                                                  event.target.value,

                                                summary:
                                                  previous[
                                                    item.id!
                                                  ]
                                                  ?.summary
                                                  ?? "",
                                              },
                                            })
                                          )
                                      }
                                    >
                                      <option value="NotApplicable">
                                        Not Applicable
                                      </option>

                                      <option value="NoImpact">
                                        No Impact
                                      </option>

                                      <option value="WithImpact">
                                        With Impact
                                      </option>
                                    </select>
                                  </label>

                                </div>


                                <label className="incident-close-summary">

                                  <span>
                                    Closing summary
                                  </span>

                                  <textarea
                                    rows={3}
                                    maxLength={10000}
                                    placeholder={
                                      "Required closing summary..."
                                    }
                                    value={
                                      (
                                        closeDrafts[
                                          item.id!
                                        ]
                                        ?.summary
                                      )
                                      ?? ""
                                    }
                                    onChange={
                                      (event) =>
                                        setCloseDrafts(
                                          (previous) => ({
                                            ...previous,

                                            [item.id!]: {
                                              resolution_status:
                                                previous[
                                                  item.id!
                                                ]
                                                ?.resolution_status
                                                ?? "Indeterminate",

                                              impact_status:
                                                previous[
                                                  item.id!
                                                ]
                                                ?.impact_status
                                                ?? "NotApplicable",

                                              summary:
                                                event.target.value,
                                            },
                                          })
                                        )
                                    }
                                  />

                                </label>


                                <div className="incident-close-footer">

                                  <span>
                                    Closing the case also records
                                    the resolution timestamp.
                                  </span>


                                  <button
                                    className="incident-close-button"
                                    disabled={
                                      busyCase !== null
                                      || !(
                                        closeDrafts[
                                          item.id!
                                        ]
                                        ?.summary
                                        ?? ""
                                      ).trim()
                                    }
                                    onClick={() => {

                                      const draft =
                                        closeDrafts[
                                          item.id!
                                        ] ?? {
                                          resolution_status:
                                            "Indeterminate",

                                          impact_status:
                                            "NotApplicable",

                                          summary: "",
                                        };


                                      if (
                                        !window.confirm(
                                          "Close this incident? "
                                          + "The case will be marked Resolved."
                                        )
                                      ) {
                                        return;
                                      }


                                      updateCase(
                                        item.id!,
                                        {
                                          action:
                                            "close",

                                          ...draft,
                                        },
                                      );

                                    }}
                                  >
                                    CLOSE CASE
                                  </button>

                                </div>

                              </details>
                            )
                        }

                      </div>


                      <label
                        className="incident-action-label"
                        htmlFor={
                          `comment-${item.id}`
                        }
                      >
                        Add investigation note
                      </label>


                      <textarea
                        id={
                          `comment-${item.id}`
                        }
                        className="incident-comment-input"
                        rows={3}
                        maxLength={10000}
                        placeholder={
                          "Add an investigation "
                          + "note or response update..."
                        }
                        value={
                          commentDrafts[
                            item.id
                          ] ?? ""
                        }
                        disabled={
                          busyCase !== null
                        }
                        onChange={
                          (event) =>
                            setCommentDrafts(
                              (previous) => ({
                                ...previous,

                                [item.id!]:
                                  event.target.value,
                              })
                            )
                        }
                      />


                      <div className="incident-action-footer">

                        <span className="incident-action-message">
                          {
                            actionMessages[
                              item.id
                            ] ?? ""
                          }
                        </span>


                        <button
                          className="incident-action-button"
                          disabled={
                            busyCase !== null
                            || !(
                              commentDrafts[
                                item.id
                              ] ?? ""
                            ).trim()
                          }
                          onClick={() =>
                            submitComment(
                              item.id!
                            )
                          }
                        >
                          {
                            busyCase
                              === item.id
                              ? "ADDING..."
                              : "ADD NOTE"
                          }
                        </button>

                      </div>

                    </div>

                  ) : (

                    <div className="incident-muted">
                      Case actions unavailable:
                      no incident identifier.
                    </div>

                  )}

                </details>

              </article>

            )
          )}

        </div>

                {compactCases.length > 0 && (

            <div className="incident-compact-history">

              <div className="incident-compact-heading">
                RECENT REPORT HISTORY
              </div>

              <div className="incident-compact-list">

                {compactCases.map(
                  (item) => (

                    <div
                      className="incident-compact-row"
                      key={
                        item.id
                        ?? String(item.number)
                      }
                    >

                      <span className="incident-compact-case">
                        {item.number
                          ? `CASE ${item.number}`
                          : "CASE —"}
                      </span>

                      <span
                        className={
                          "incident-compact-kind "
                          + "incident-compact-kind-"
                          + reportCategory(item)
                        }
                      >
                        {reportCategoryLabel(item)}
                      </span>

                      <strong className="incident-compact-title">
                        {item.title}
                      </strong>

                      <span className="incident-compact-severity">
                        {item.severity_label}
                      </span>

                      <span className="incident-compact-date">
                        {formatDate(
                          item.start_date
                        )}
                      </span>

                      <span className="incident-compact-status">
                        {(item.status ?? "—")
                          .toUpperCase()}
                      </span>

                    </div>
                  )
                )}

              </div>

            </div>
          )}


</section>


      <section className="live-section sand5g-response-section">

        <div className="section-heading">

          <div>
            <div className="section-kicker">
              INCIDENT RESPONSE
            </div>

            <h2>
              Identified CVEs from Vulnerability Assessments
            </h2>

            <div className="incidents-subtitle">
              CVE identifiers returned through the
              vulnerability-assessment workflow,
              independent of the recent report window.
            </div>
          </div>


          <span className="incident-count">
            {data
              ? `${cveSummary.length} IDENTIFIED`
              : "—"}
          </span>

        </div>


        {data
          && cveSummary.length === 0
          && (
            <div className="response-empty">
              No CVE identifiers are currently present
              in the vulnerability-assessment case history.
            </div>
          )}


        {data
          && cveSummary.length > 0
          && (
            <div className="cve-summary-list">

              {cveSummary.map(
                (entry) => (

                  <div
                    className="cve-summary-row"
                    key={entry.cve}
                  >

                    <code className="cve-summary-id">
                      {entry.cve}
                    </code>


                    <div className="cve-summary-details">

                      <strong>
                        {entry.cases.length === 1
                          ? "1 case"
                          : `${entry.cases.length} cases`}
                      </strong>

                      <span>
                        {entry.cases.join(" · ")}
                      </span>

                    </div>

                  </div>
                )
              )}

            </div>
          )}

      </section>

    </div>
  );
}

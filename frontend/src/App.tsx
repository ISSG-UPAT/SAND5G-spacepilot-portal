import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  FiveGPanel,
  type FiveGState,
} from "./components/FiveGPanel";

import {
  SecurityPanel,
  type SecurityState,
} from "./components/SecurityPanel";

import {
  ValidationCatalogPanel,
} from "./components/ValidationCatalogPanel";

import {
  ResponseControlPanel,
} from "./components/ResponseControlPanel";

import {
  PortalPanel,
} from "./components/PortalPanel";

import {
  IncidentsPanel,
} from "./components/IncidentsPanel";

import {
  VulnerabilityAssessmentPanel,
} from "./components/VulnerabilityAssessmentPanel";


type HealthState =
  | "healthy"
  | "degraded"
  | "unreachable"
  | "unknown";


type DashboardPage =
  | "overview"
  | "5g"
  | "validation"
  | "vulnerability"
  | "security"
  | "incidents"
  | "integrations";


interface ServiceStatus {
  id: string;
  label: string;
  group: string;
  status: HealthState;
  detail: string;
  latency_ms: number | null;
}


interface StatusResponse {
  title: string;
  refresh_seconds: number;
  checked_at: string;
  services: ServiceStatus[];
}


interface PilotOverview {
  checked_at: string;
  fiveg: FiveGState;
  security: SecurityState;
}


interface PageDefinition {
  id: DashboardPage;
  label: string;
  title: string;
  description: string;
  hash: string;
}


interface DashboardCapabilities {
  pages: Record<DashboardPage, boolean>;

  features: {
    responseControl: boolean;
  };
}


interface BrandingConfig {
  title: string;
  subtitle: string;
  partnerName: string;

  logos: {
    sand5g: string;
    partner: string;
  };

  colors: {
    primary: string;
    accent: string;
    signal: string;
    sage: string;
    deep: string;
    light: string;
  };

  capabilities: DashboardCapabilities;
}


const DEFAULT_BRANDING: BrandingConfig = {
  title: "SAND5G Vertical Dashboard",
  subtitle: "Security Operations Dashboard",
  partnerName: "",

  logos: {
    sand5g: "",
    partner: "",
  },

  colors: {
    primary: "#3E79CC",
    accent: "#F0A300",
    signal: "#FF1E1E",
    sage: "#CCD0B6",
    deep: "#240018",
    light: "#F3F3F3",
  },

  capabilities: {
    pages: {
      overview: true,
      "5g": true,
      validation: true,
      vulnerability: true,
      security: true,
      incidents: true,
      integrations: false,
    },

    features: {
      responseControl: false,
    },
  },
};


const PAGES: PageDefinition[] = [
  {
    id: "overview",
    label: "Overview",
    title: "System Overview",
    description:
      "Pilot-wide health, connectivity and operational status.",
    hash: "#/overview",
  },
  {
    id: "5g",
    label: "5G System",
    title: "5G System",
    description:
      "Core, radio, subscriber and user-plane state.",
    hash: "#/5g",
  },
  {
    id: "validation",
    label: "Threat Mitigation",
    title: "Threat Mitigation",
    description:
      "Mitigation of threats specific to the space and ground segments.",
    hash: "#/validation",
  },
  {
    id: "security",
    label: "Threat Identification & Response",
    title: "Real-Time Threat Identification & Response",
    description:
      "Real-time security threat identification and response for NTN telecommunications.",
    hash: "#/security",
  },
  {
    id: "incidents",
    label: "Threat Reporting",
    title: "Threat Reporting",
    description:
      "Security reporting, investigation state and response records.",
    hash: "#/incidents",
  },
  {
    id: "vulnerability",
    label: "Vulnerability Assessment",
    title: "Vulnerability Assessment",
    description:
      "Core-network vulnerability assessment input, submission and reporting.",
    hash: "#/vulnerability",
  },
  {
    id: "integrations",
    label: "Integrations",
    title: "Integrations",
    description:
      "Operational access to connected pilot systems.",
    hash: "#/integrations",
  },
];


function statusLabel(
  status: HealthState,
): string {
  return status.toUpperCase();
}


function pageFromHash(): DashboardPage {
  const value =
    window.location.hash
      .replace(/^#\/?/, "")
      .trim()
      .toLowerCase();

  const match = PAGES.find(
    (page) => page.id === value
  );

  return match?.id ?? "overview";
}


export default function App() {
  const [data, setData] =
    useState<StatusResponse | null>(null);

  const [pilot, setPilot] =
    useState<PilotOverview | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const [page, setPage] =
    useState<DashboardPage>(
      pageFromHash()
    );

  const [branding, setBranding] =
    useState<BrandingConfig>(
      DEFAULT_BRANDING
    );


  const refresh =
    useCallback(async () => {
      try {
        const [
          statusResponse,
          pilotResponse,
        ] = await Promise.all([
          fetch(
            "/api/status",
            {
              cache: "no-store",
            },
          ),
          fetch(
            "/api/pilot/overview",
            {
              cache: "no-store",
            },
          ),
        ]);

        if (!statusResponse.ok) {
          throw new Error(
            `Status API HTTP ${statusResponse.status}`
          );
        }

        if (!pilotResponse.ok) {
          throw new Error(
            `Pilot API HTTP ${pilotResponse.status}`
          );
        }

        const statusPayload:
          StatusResponse =
            await statusResponse.json();

        const pilotPayload:
          PilotOverview =
            await pilotResponse.json();

        setData(statusPayload);
        setPilot(pilotPayload);
        setError(null);

      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Dashboard API unavailable"
        );
      }
    }, []);


  useEffect(() => {
    refresh();

    const timer =
      window.setInterval(
        refresh,
        (
          data?.refresh_seconds
          ?? 3
        ) * 1000,
      );

    return () =>
      window.clearInterval(timer);

  }, [
    refresh,
    data?.refresh_seconds,
  ]);


  useEffect(() => {
    let cancelled = false;

    const loadBranding = async () => {
      try {
        const response = await fetch(
          "/dashboard-config.json",
          {
            cache: "no-store",
          },
        );

        if (!response.ok) {
          return;
        }

        const payload =
          (await response.json()) as Partial<BrandingConfig>;

        if (cancelled) {
          return;
        }

        const merged: BrandingConfig = {
          ...DEFAULT_BRANDING,
          ...payload,

          logos: {
            ...DEFAULT_BRANDING.logos,
            ...(payload.logos ?? {}),
          },

          colors: {
            ...DEFAULT_BRANDING.colors,
            ...(payload.colors ?? {}),
          },

          capabilities: {
            pages: {
              ...DEFAULT_BRANDING.capabilities.pages,
              ...(payload.capabilities?.pages ?? {}),
            },

            features: {
              ...DEFAULT_BRANDING.capabilities.features,
              ...(payload.capabilities?.features ?? {}),
            },
          },
        };

        setBranding(merged);

        const root =
          document.documentElement;

        root.style.setProperty(
          "--brand-primary",
          merged.colors.primary,
        );

        root.style.setProperty(
          "--brand-accent",
          merged.colors.accent,
        );

        root.style.setProperty(
          "--brand-signal",
          merged.colors.signal,
        );

        root.style.setProperty(
          "--brand-sage",
          merged.colors.sage,
        );

        root.style.setProperty(
          "--brand-deep",
          merged.colors.deep,
        );

        root.style.setProperty(
          "--brand-light",
          merged.colors.light,
        );

        document.title =
          merged.title;

      } catch {
        // Keep compiled branding defaults.
      }
    };

    loadBranding();

    return () => {
      cancelled = true;
    };

  }, []);


  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(
        null,
        "",
        "#/overview",
      );
    }

    const onHashChange = () => {
      setPage(
        pageFromHash()
      );
    };

    window.addEventListener(
      "hashchange",
      onHashChange,
    );

    onHashChange();

    return () => {
      window.removeEventListener(
        "hashchange",
        onHashChange,
      );
    };
  }, []);


  useEffect(() => {
    if (
      branding.capabilities.pages[
        page
      ]
    ) {
      return;
    }

    const fallback =
      PAGES.find(
        (item) =>
          branding.capabilities.pages[
            item.id
          ]
      ) ?? PAGES[0];

    window.history.replaceState(
      null,
      "",
      fallback.hash,
    );

    setPage(fallback.id);

  }, [
    branding.capabilities.pages,
    page,
  ]);


  const groups =
    useMemo(() => {
      if (!data) {
        return [];
      }

      const grouped =
        new Map<
          string,
          ServiceStatus[]
        >();

      for (
        const service
        of data.services
      ) {
        const list =
          grouped.get(
            service.group
          ) ?? [];

        list.push(service);

        grouped.set(
          service.group,
          list,
        );
      }

      return Array.from(
        grouped.entries()
      );

    }, [data]);


  const enabledPages =
    useMemo(
      () =>
        PAGES.filter(
          (item) =>
            branding.capabilities.pages[
              item.id
            ]
        ),
      [branding.capabilities.pages],
    );


  const currentPage =
    enabledPages.find(
      (item) =>
        item.id === page
    )
    ?? enabledPages[0]
    ?? PAGES[0];


  const healthyCount =
    data
      ? data.services.filter(
          (service) =>
            service.status
            === "healthy"
        ).length
      : null;


  return (
    <main className="app">

      <header className="topbar brand-header">

        <div className="brand-side brand-side-left">
          <div className="sand5g-logo-frame">
            {branding.logos.sand5g ? (
              <img
                className="brand-logo brand-logo-sand5g"
                src={branding.logos.sand5g}
                alt="SAND5G"
              />
            ) : (
              <div className="brand-wordmark">
                SAND5G
              </div>
            )}
          </div>
        </div>


        <div className="brand-title">
          <h1>
            {branding.title}
          </h1>

          <div className="brand-subtitle">
            {branding.subtitle}
          </div>
        </div>


        <div className="brand-side brand-side-right">

          {branding.logos.partner ? (
            <img
              className="brand-logo brand-logo-partner"
              src={branding.logos.partner}
              alt={
                branding.partnerName
                || "Partner"
              }
            />
          ) : null}

          <button
            className="brand-refresh"
            onClick={refresh}
          >
            Refresh
          </button>

        </div>

      </header>


      <nav
        className="page-nav"
        aria-label="Dashboard sections"
      >
        {enabledPages.map(
          (item) => (
            <a
              key={item.id}
              href={item.hash}
              className={
                item.id === page
                  ? "page-nav-link active"
                  : "page-nav-link"
              }
            >
              {item.label}
            </a>
          )
        )}
      </nav>


      {error && (
        <div className="error">
          Dashboard API: {error}
        </div>
      )}


      <header className="page-heading">
        <div className="page-heading-kicker">
          {currentPage.label.toUpperCase()}
        </div>

        <h2>
          {currentPage.title}
        </h2>

        <p>
          {currentPage.description}
        </p>
      </header>


      {page === "overview" && (
        <>
          <section className="summary">

            <div>
              <span className="summary-label">
                Components
              </span>

              <strong>
                {data?.services.length ?? "-"}
              </strong>
            </div>

            <div>
              <span className="summary-label">
                Healthy
              </span>

              <strong>
                {healthyCount ?? "-"}
              </strong>
            </div>

            <div>
              <span className="summary-label">
                Last update
              </span>

              <strong>
                {data
                  ? new Date(
                      data.checked_at
                    ).toLocaleTimeString()
                  : "-"}
              </strong>
            </div>

          </section>


          <section className="service-health">

            <div className="section-heading">
              <div>
                <div className="section-kicker">
                  CONNECTIVITY
                </div>

                <h2>
                  Service Health
                </h2>
              </div>
            </div>


            {groups.map(
              ([group, services]) => (
                <section
                  className="group"
                  key={group}
                >
                  <h3 className="group-title">
                    {group}
                  </h3>

                  <div className="grid">

                    {services.map(
                      (service) => (
                        <article
                          className={
                            `card ${service.status}`
                          }
                          key={service.id}
                        >
                          <div className="card-header">

                            <h3>
                              {service.label}
                            </h3>

                            <span className="state">
                              <span className="dot" />

                              {statusLabel(
                                service.status
                              )}
                            </span>

                          </div>

                          <div className="detail">
                            {service.detail}
                          </div>

                          <div className="latency">
                            {service.latency_ms
                              !== null
                              ? `${service.latency_ms} ms`
                              : ""}
                          </div>

                        </article>
                      )
                    )}

                  </div>
                </section>
              )
            )}

          </section>
        </>
      )}


      {page === "5g" && (
        <div className="page-content">
          {pilot ? (
            <FiveGPanel
              data={pilot.fiveg}
            />
          ) : (
            <div className="page-loading">
              Loading 5G state...
            </div>
          )}

        </div>
      )}


      {page === "security" && (
        <div className="page-content">

          {pilot ? (
            <SecurityPanel
              data={pilot.security}
            />
          ) : (
            <div className="page-loading">
              Loading security state...
            </div>
          )}



        </div>
      )}


      {page === "validation" && (
        <div className="page-content">

          <ValidationCatalogPanel />

          {branding.capabilities.features
            .responseControl && (
              <ResponseControlPanel />
            )}

        </div>
      )}


        {page === "incidents" && (
          <IncidentsPanel />
        )}


      {page === "vulnerability" && (
        <div className="page-content">
          <VulnerabilityAssessmentPanel />
        </div>
      )}


      {page === "integrations" && (
        <div className="page-content">
          <PortalPanel />
        </div>
      )}

    </main>
  );
}

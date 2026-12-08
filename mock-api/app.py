import asyncio
import time
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel


app = FastAPI(
    title="SAND5G Vertical Dashboard Mock API",
    version="0.2.0",
    description=(
        "Synthetic public-demo data only. "
        "No live systems are accessed."
    ),
)


def now_iso() -> str:
    return (
        datetime.now(timezone.utc)
        .isoformat()
        .replace("+00:00", "Z")
    )


# =========================================================
# Demo validation state
# =========================================================

SCENARIOS = [
    {
        "id": "demo-auth-anomaly",
        "label": "Authentication Behaviour Anomaly",
        "type": "behavioral",
    },
    {
        "id": "demo-traffic-burst",
        "label": "Unexpected User-Plane Traffic Burst",
        "type": "traffic",
    },
    {
        "id": "demo-policy-event",
        "label": "Policy Enforcement Validation",
        "type": "response",
    },
]


class ValidationRequest(BaseModel):
    scenario_id: str
    args: list[str] = []


RUNS: dict[str, dict[str, Any]] = {}
ACTIVE_RUN_ID: str | None = None


def waiting_evidence() -> list[dict[str, Any]]:
    return [
        {
            "id": "execution",
            "label": "Validation Action",
            "status": "waiting",
        },
        {
            "id": "detection",
            "label": "Detection",
            "status": "waiting",
        },
        {
            "id": "transport",
            "label": "Security Event Transport",
            "status": "waiting",
        },
        {
            "id": "platform",
            "label": "SAND5G",
            "status": "waiting",
        },
    ]


def completed_evidence() -> list[dict[str, Any]]:
    return [
        {
            "id": "execution",
            "label": "Validation Action",
            "status": "pass",
            "detail":
                "Synthetic scenario completed successfully.",
        },
        {
            "id": "detection",
            "label": "Detection",
            "status": "pass",
            "value": 1,
            "detail":
                "Synthetic security event observed.",
        },
        {
            "id": "transport",
            "label": "Security Event Transport",
            "status": "pass",
            "value": 1,
            "detail":
                "Synthetic event delivered to the platform boundary.",
        },
        {
            "id": "platform",
            "label": "SAND5G",
            "status": "not-observable",
            "detail":
                "Downstream platform processing is outside "
                "the demo adapter boundary.",
        },
    ]


def refresh_run(run: dict[str, Any]) -> dict[str, Any]:
    global ACTIVE_RUN_ID

    if run["status"] != "running":
        return run

    elapsed = time.monotonic() - run["_started_monotonic"]

    if elapsed < 3.0:
        return run

    run["status"] = "completed"
    run["finished_at"] = now_iso()
    run["exit_code"] = 0
    run["evidence_stages"] = completed_evidence()
    run["metrics"] = [
        {
            "label": "Events observed",
            "value": 1,
        },
        {
            "label": "Events delivered",
            "value": 1,
        },
        {
            "label": "Processing errors",
            "value": 0,
        },
    ]
    run["summary"] = (
        "Synthetic validation completed. "
        "The connected backend supplied all evidence stages."
    )

    if ACTIVE_RUN_ID == run["run_id"]:
        ACTIVE_RUN_ID = None

    return run


def public_run(
    run: dict[str, Any],
) -> dict[str, Any]:
    refresh_run(run)

    return {
        key: value
        for key, value in run.items()
        if not key.startswith("_")
    }


# =========================================================
# General
# =========================================================

@app.get("/api/health")
def health() -> dict[str, str]:
    return {
        "status": "healthy",
        "mode": "synthetic-demo",
    }


@app.get("/api/status")
def status() -> dict[str, Any]:
    return {
        "title":
            "SAND5G Vertical Dashboard Demo",

        "refresh_seconds": 5,

        "checked_at": now_iso(),

        "services": [
            {
                "id": "core",
                "label": "5G Core",
                "group": "5G SYSTEM",
                "status": "healthy",
                "detail":
                    "Synthetic core-network state",
                "latency_ms": 8,
            },
            {
                "id": "ran",
                "label": "Radio Access",
                "group": "5G SYSTEM",
                "status": "healthy",
                "detail":
                    "Synthetic gNB and UE state",
                "latency_ms": 12,
            },
            {
                "id": "security",
                "label": "Security Telemetry",
                "group": "SECURITY",
                "status": "healthy",
                "detail":
                    "Synthetic security-event telemetry",
                "latency_ms": 16,
            },
            {
                "id": "validation",
                "label": "Validation Runner",
                "group": "VALIDATION",
                "status": "healthy",
                "detail":
                    "Synthetic validation service",
                "latency_ms": 5,
            },
            {
                "id": "assessment",
                "label": "Assessment Interface",
                "group": "SAND5G",
                "status": "healthy",
                "detail":
                    "Synthetic assessment exchange",
                "latency_ms": 21,
            },
        ],
    }


@app.get("/api/pilot/overview")
def overview() -> dict[str, Any]:
    return {
        "checked_at": now_iso(),

        "fiveg": {
            "status": "healthy",

            "core": {
                "amf": "up",
                "smf": "up",
                "upf": "up",
            },

            "radio": {
                "gnb_connected": True,
                "gnb_count": 1,
                "ran_ues": 2,
            },

            "subscriber": {
                "registered": True,
                "registered_ues": 2,
                "amf_sessions": 2,
            },

            "session": {
                "pdu_active": True,
                "smf_sessions": 2,
                "upf_sessions": 2,
            },

            "traffic": {
                "n3_rx_packets": 18420,
                "n3_tx_packets": 17655,
            },
        },

        "security": {
            "status": "healthy",

            "metrics": [
                {
                    "id": "detections",
                    "label": "Detections",
                    "value": 3,
                    "state": "neutral",
                    "subtitle":
                        "Synthetic demo telemetry",
                },
                {
                    "id": "events",
                    "label": "Security Events",
                    "value": 12,
                    "state": "neutral",
                },
                {
                    "id": "transport",
                    "label": "Event Transport",
                    "value": "HEALTHY",
                    "state": "good",
                },
                {
                    "id": "response",
                    "label": "Response Service",
                    "value": "READY",
                    "state": "good",
                },
            ],

            "latest_event": {
                "timestamp": now_iso(),

                "title":
                    "Synthetic authentication anomaly",

                "message":
                    "Demonstration event generated "
                    "by the public mock API.",

                "detector":
                    "Synthetic detector",

                "category":
                    "behavioral",

                "source":
                    "198.51.100.23",

                "destination":
                    "203.0.113.10",
            },

            "recent_window_seconds": 900,
        },
    }


# =========================================================
# Validation
# =========================================================

@app.get("/api/validation")
def validation_catalog() -> dict[str, Any]:
    global ACTIVE_RUN_ID

    if ACTIVE_RUN_ID:
        run = RUNS.get(ACTIVE_RUN_ID)

        if run:
            refresh_run(run)

        if (
            not run
            or run["status"] != "running"
        ):
            ACTIVE_RUN_ID = None

    return {
        "scenarios": SCENARIOS,
        "runner": {
            "available": True,
            "status":
                "running"
                if ACTIVE_RUN_ID
                else "ready",
            "active_run_id":
                ACTIVE_RUN_ID,
        },
    }


@app.post("/api/validation/run")
def validation_start(
    request: ValidationRequest,
) -> dict[str, Any]:
    global ACTIVE_RUN_ID

    if ACTIVE_RUN_ID:
        active = RUNS.get(
            ACTIVE_RUN_ID
        )

        if active:
            refresh_run(active)

        if (
            active
            and active["status"]
            == "running"
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    "A validation run "
                    "is already active."
                ),
            )

        ACTIVE_RUN_ID = None

    scenario = next(
        (
            item
            for item in SCENARIOS
            if item["id"]
            == request.scenario_id
        ),
        None,
    )

    if scenario is None:
        raise HTTPException(
            status_code=404,
            detail="Unknown scenario.",
        )

    run_id = (
        "demo-"
        + uuid4().hex[:12]
    )

    run = {
        "run_id": run_id,

        "scenario_id":
            scenario["id"],

        "scenario_label":
            scenario["label"],

        "scenario_type":
            scenario["type"],

        "status": "running",

        "started_at": now_iso(),
        "finished_at": None,

        "exit_code": None,

        "arg_count":
            len(request.args),

        "log_bytes": 0,

        "evidence_stages":
            waiting_evidence(),

        "metrics": [
            {
                "label": "Events observed",
                "value": 0,
            },
            {
                "label": "Events delivered",
                "value": 0,
            },
            {
                "label": "Processing errors",
                "value": 0,
            },
        ],

        "summary":
            "Synthetic validation is running.",

        "_started_monotonic":
            time.monotonic(),
    }

    RUNS[run_id] = run
    ACTIVE_RUN_ID = run_id

    return public_run(run)


@app.get(
    "/api/validation/runs/{run_id}"
)
def validation_run(
    run_id: str,
) -> dict[str, Any]:
    run = RUNS.get(run_id)

    if run is None:
        raise HTTPException(
            status_code=404,
            detail="Run not found.",
        )

    return public_run(run)


@app.post(
    "/api/validation/runs/{run_id}/stop"
)
def validation_stop(
    run_id: str,
) -> dict[str, Any]:
    global ACTIVE_RUN_ID

    run = RUNS.get(run_id)

    if run is None:
        raise HTTPException(
            status_code=404,
            detail="Run not found.",
        )

    refresh_run(run)

    if run["status"] == "running":
        run["status"] = "stopped"
        run["finished_at"] = now_iso()
        run["exit_code"] = None

        run["evidence_stages"] = [
            {
                "id": "execution",
                "label": "Validation Action",
                "status": "fail",
                "detail":
                    "Synthetic run stopped by user.",
            },
            {
                "id": "detection",
                "label": "Detection",
                "status": "not-applicable",
            },
            {
                "id": "transport",
                "label": "Security Event Transport",
                "status": "not-applicable",
            },
            {
                "id": "platform",
                "label": "SAND5G",
                "status": "not-applicable",
            },
        ]

        run["summary"] = (
            "Synthetic validation was stopped "
            "before completion."
        )

    if ACTIVE_RUN_ID == run_id:
        ACTIVE_RUN_ID = None

    return public_run(run)


@app.get(
    "/api/validation/runs/{run_id}/events"
)
async def validation_events(
    run_id: str,
) -> StreamingResponse:
    if run_id not in RUNS:
        raise HTTPException(
            status_code=404,
            detail="Run not found.",
        )

    async def stream():
        messages = [
            "Synthetic validation started.",
            "Generating demonstration traffic.",
            "Security event observed.",
            "Forwarding evidence to the platform boundary.",
            "Synthetic validation complete.",
        ]

        for message in messages:
            run = RUNS.get(run_id)

            if (
                run is None
                or run["status"]
                == "stopped"
            ):
                break

            yield (
                "data: "
                + message
                + "\n\n"
            )

            await asyncio.sleep(0.6)

        run = RUNS.get(run_id)

        if run:
            refresh_run(run)

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


# =========================================================
# Threat Reporting
# =========================================================

def epoch_ms(
    seconds_ago: int = 0,
) -> int:
    return int(
        (
            time.time()
            - seconds_ago
        )
        * 1000
    )


INCIDENTS: list[dict[str, Any]] = [
    {
        "id": "demo-incident-101",
        "number": 101,

        "title":
            "Synthetic authentication anomaly",

        "status": "Open",
        "category": "detection",

        "severity": 2,
        "severity_label": "MEDIUM",

        "tlp": 1,
        "tlp_label": "TLP:CLEAR",

        "pap": 1,
        "pap_label": "PAP:CLEAR",

        "assignee": "demo-analyst",
        "owner": "demo-team",

        "start_date":
            epoch_ms(8 * 60),

        "end_date": None,

        "resolution_status": None,
        "impact_status": None,
        "summary": None,

        "flag": True,

        "tags": [
            "synthetic",
            "authentication",
            "demo",
        ],

        "additional_information":
            "Synthetic public-demo incident. "
            "No live system is represented.",

        "description": [
            {
                "name": "Observation",
                "description":
                    "A synthetic authentication "
                    "behaviour anomaly was generated "
                    "for dashboard demonstration.",
            },
            {
                "name": "Scope",
                "description":
                    "Documentation-only source and "
                    "destination addresses are used.",
            },
        ],

        "description_count": 2,

        "investigation_task": {
            "id": "demo-task-101",
            "title":
                "Review authentication anomaly",

            "status": "InProgress",
            "owner": "demo-analyst",
            "flag": False,

            "start_date":
                epoch_ms(7 * 60),

            "end_date": None,

            "logs": [
                {
                    "id": "demo-log-101-a",
                    "message":
                        "Synthetic investigation opened.",

                    "user": "demo-analyst",

                    "start_date":
                        epoch_ms(6 * 60),

                    "status": "InProgress",
                },
            ],

            "log_count": 1,
        },
    },

    {
        "id": "demo-incident-102",
        "number": 102,

        "title":
            "Synthetic software vulnerability finding",

        "status": "Open",
        "category": "vulnerability",

        "severity": 3,
        "severity_label": "HIGH",

        "tlp": 1,
        "tlp_label": "TLP:CLEAR",

        "pap": 1,
        "pap_label": "PAP:CLEAR",

        "assignee": "demo-analyst",
        "owner": "demo-team",

        "start_date":
            epoch_ms(25 * 60),

        "end_date": None,

        "resolution_status": None,
        "impact_status": None,
        "summary": None,

        "flag": True,

        "tags": [
            "synthetic",
            "vulnerability",
            "sbom",
        ],

        "additional_information":
            "Synthetic vulnerability-assessment result.",

        "description": [
            {
                "name": "Finding",
                "description":
                    "Synthetic identifier "
                    "CVE-2099-10001 is used solely "
                    "for public demonstration.",
            },
            {
                "name": "Component",
                "description":
                    "demo-network-service 1.0",
            },
        ],

        "description_count": 2,

        "investigation_task": {
            "id": "demo-task-102",

            "title":
                "Review synthetic vulnerability",

            "status": "Waiting",
            "owner": "demo-analyst",
            "flag": True,

            "start_date":
                epoch_ms(20 * 60),

            "end_date": None,

            "logs": [],

            "log_count": 0,
        },
    },

    {
        "id": "demo-incident-103",
        "number": 103,

        "title":
            "Synthetic service-policy observation",

        "status": "Resolved",
        "category": "other",

        "severity": 1,
        "severity_label": "LOW",

        "tlp": 1,
        "tlp_label": "TLP:CLEAR",

        "pap": 1,
        "pap_label": "PAP:CLEAR",

        "assignee": "demo-analyst",
        "owner": "demo-team",

        "start_date":
            epoch_ms(90 * 60),

        "end_date":
            epoch_ms(45 * 60),

        "resolution_status":
            "Resolved",

        "impact_status":
            "NoImpact",

        "summary":
            "Synthetic observation reviewed "
            "and closed.",

        "flag": False,

        "tags": [
            "synthetic",
            "policy",
        ],

        "additional_information":
            "Historical synthetic example.",

        "description": [
            {
                "name": "Observation",
                "description":
                    "A synthetic policy-state "
                    "observation was reviewed.",
            },
        ],

        "description_count": 1,

        "investigation_task": {
            "id": "demo-task-103",

            "title":
                "Review synthetic policy event",

            "status": "Completed",
            "owner": "demo-analyst",
            "flag": False,

            "start_date":
                epoch_ms(85 * 60),

            "end_date":
                epoch_ms(50 * 60),

            "logs": [
                {
                    "id": "demo-log-103-a",

                    "message":
                        "Synthetic review completed.",

                    "user": "demo-analyst",

                    "start_date":
                        epoch_ms(50 * 60),

                    "status": "Completed",
                },
            ],

            "log_count": 1,
        },
    },
]


def incident_by_id(
    incident_id: str,
) -> dict[str, Any]:

    for incident in INCIDENTS:
        if incident["id"] == incident_id:
            return incident

    raise HTTPException(
        status_code=404,
        detail="Incident not found.",
    )


def task_by_id(
    task_id: str,
) -> dict[str, Any]:

    for incident in INCIDENTS:
        task = incident.get(
            "investigation_task"
        )

        if (
            task
            and task["id"] == task_id
        ):
            return task

    raise HTTPException(
        status_code=404,
        detail="Investigation task not found.",
    )


def incident_response() -> dict[str, Any]:

    vulnerability_cases = [
        incident
        for incident in INCIDENTS
        if incident["category"]
        == "vulnerability"
    ]

    priority_findings = [
        incident
        for incident in vulnerability_cases
        if (
            incident["flag"] is True
            and incident["status"]
            != "Resolved"
        )
    ]

    return {
        "status": "healthy",
        "checked_at": now_iso(),

        "count": len(INCIDENTS),
        "total_count": len(INCIDENTS),

        "cases": INCIDENTS,

        "vulnerability_count":
            len(vulnerability_cases),

        "vulnerability_cases":
            vulnerability_cases,

        "priority_count":
            len(priority_findings),

        "priority_findings":
            priority_findings,
    }


class CaseUpdate(BaseModel):
    action: str
    flag: bool | None = None

    resolution_status: str | None = None
    impact_status: str | None = None
    summary: str | None = None


class TaskUpdate(BaseModel):
    status: str | None = None
    flag: bool | None = None


class IncidentNote(BaseModel):
    message: str


@app.get("/api/incidents")
def incidents_get() -> dict[str, Any]:
    return incident_response()


@app.patch(
    "/api/incidents/{incident_id}"
)
def incident_update(
    incident_id: str,
    update: CaseUpdate,
) -> dict[str, Any]:

    incident = incident_by_id(incident_id)

    if update.action == "flag":

        if update.flag is None:
            incident["flag"] = (
                not incident["flag"]
            )
        else:
            incident["flag"] = (
                update.flag
            )

    elif update.action == "close":

        incident["status"] = "Resolved"

        incident["end_date"] = (
            epoch_ms()
        )

        incident["resolution_status"] = (
            update.resolution_status
            or "Resolved"
        )

        incident["impact_status"] = (
            update.impact_status
        )

        incident["summary"] = (
            update.summary
        )

    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported incident action.",
        )

    return {
        "status": "ok",
        "incident": incident,
    }


@app.patch(
    "/api/incidents/tasks/{task_id}"
)
def investigation_task_update(
    task_id: str,
    update: TaskUpdate,
) -> dict[str, Any]:

    task = task_by_id(task_id)

    if update.status is not None:

        allowed = {
            "Waiting",
            "InProgress",
            "Completed",
        }

        if update.status not in allowed:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Unsupported task status."
                ),
            )

        task["status"] = update.status

        if update.status == "Completed":
            task["end_date"] = epoch_ms()

        else:
            task["end_date"] = None

    if update.flag is not None:
        task["flag"] = update.flag

    return {
        "status": "ok",
        "task": task,
    }


@app.post(
    "/api/incidents/{incident_id}/notes"
)
def incident_add_note(
    incident_id: str,
    note: IncidentNote,
) -> dict[str, Any]:

    incident = incident_by_id(incident_id)

    message = note.message.strip()

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Note must not be empty.",
        )

    task = incident.get(
        "investigation_task"
    )

    if task is None:
        raise HTTPException(
            status_code=409,
            detail=(
                "Incident has no "
                "investigation task."
            ),
        )

    log = {
        "id":
            "demo-log-"
            + uuid4().hex[:10],

        "message": message,

        "user": "demo-user",

        "start_date":
            epoch_ms(),

        "status":
            task["status"],
    }

    task["logs"].append(log)

    task["log_count"] = len(
        task["logs"]
    )

    return {
        "status": "ok",
        "note": log,
    }


# =========================================================
# Vulnerability Assessment
# =========================================================

ASSESSMENT_REVISION = 1

ASSESSMENT_STATE: dict[str, Any] = {
    "status": "healthy",

    "inventory": {
        "artifact_exists": True,

        "artifact":
            "demo-sbom-revision-1.cdx.json",

        "artifact_created_at":
            now_iso(),

        "bom_format":
            "CycloneDX",

        "spec_version":
            "1.6",

        "component_count":
            42,

        "dependency_count":
            67,

        "software_images":
            4,

        "hardware":
            3,

        "security_configuration":
            6,

        "software_configuration":
            9,

        "material_hash":
            f"{1:064x}",

        "last_check_state":
            "UNCHANGED",
    },

    "assessment_control": {
        "revision": 1,
    },

    "submission": {
        "state": "pending",
        "submitted": False,

        "uploaded_material_hash":
            None,

        "uploaded_artifact":
            None,

        "last_successful_submission_at":
            None,
    },

    "checked_at":
        now_iso(),

    "operation":
        "initial-state",

    "message":
        "Synthetic assessment material is ready.",
}


def assessment_snapshot() -> dict[str, Any]:
    ASSESSMENT_STATE["checked_at"] = now_iso()

    return {
        "status":
            ASSESSMENT_STATE["status"],

        "inventory":
            dict(
                ASSESSMENT_STATE[
                    "inventory"
                ]
            ),

        "assessment_control":
            dict(
                ASSESSMENT_STATE[
                    "assessment_control"
                ]
            ),

        "submission":
            dict(
                ASSESSMENT_STATE[
                    "submission"
                ]
            ),

        "checked_at":
            ASSESSMENT_STATE["checked_at"],

        "operation":
            ASSESSMENT_STATE.get(
                "operation"
            ),

        "message":
            ASSESSMENT_STATE.get(
                "message"
            ),
    }


@app.get(
    "/api/vulnerability-assessment"
)
def vulnerability_assessment_get(
) -> dict[str, Any]:
    return assessment_snapshot()


@app.post(
    "/api/vulnerability-assessment/check"
)
def vulnerability_assessment_check(
) -> dict[str, Any]:

    inventory = ASSESSMENT_STATE[
        "inventory"
    ]

    submission = ASSESSMENT_STATE[
        "submission"
    ]

    current_hash = inventory[
        "material_hash"
    ]

    uploaded_hash = submission[
        "uploaded_material_hash"
    ]

    if (
        submission["submitted"]
        and current_hash
        == uploaded_hash
    ):
        inventory[
            "last_check_state"
        ] = "UNCHANGED"

    elif uploaded_hash is None:
        inventory[
            "last_check_state"
        ] = "CHANGED"

    else:
        inventory[
            "last_check_state"
        ] = "CHANGED"

        submission[
            "submitted"
        ] = False

        submission[
            "state"
        ] = "pending"

    ASSESSMENT_STATE[
        "operation"
    ] = "check"

    ASSESSMENT_STATE[
        "message"
    ] = (
        "Synthetic inventory check completed."
    )

    return assessment_snapshot()


@app.post(
    "/api/vulnerability-assessment/revision"
)
def vulnerability_assessment_revision(
) -> dict[str, Any]:

    global ASSESSMENT_REVISION

    ASSESSMENT_REVISION += 1

    revision = ASSESSMENT_REVISION

    inventory = ASSESSMENT_STATE[
        "inventory"
    ]

    submission = ASSESSMENT_STATE[
        "submission"
    ]

    inventory[
        "artifact_exists"
    ] = True

    inventory[
        "artifact"
    ] = (
        "demo-sbom-revision-"
        + str(revision)
        + ".cdx.json"
    )

    inventory[
        "artifact_created_at"
    ] = now_iso()

    inventory[
        "material_hash"
    ] = f"{revision:064x}"

    inventory[
        "last_check_state"
    ] = "CHANGED"

    ASSESSMENT_STATE[
        "assessment_control"
    ]["revision"] = revision

    submission[
        "state"
    ] = "pending"

    submission[
        "submitted"
    ] = False

    ASSESSMENT_STATE[
        "operation"
    ] = "revision"

    ASSESSMENT_STATE[
        "message"
    ] = (
        "New synthetic assessment revision "
        f"{revision} created. "
        "Submission remains a separate action."
    )

    return assessment_snapshot()


@app.post(
    "/api/vulnerability-assessment/submit"
)
def vulnerability_assessment_submit(
) -> dict[str, Any]:

    inventory = ASSESSMENT_STATE[
        "inventory"
    ]

    submission = ASSESSMENT_STATE[
        "submission"
    ]

    if not inventory[
        "artifact_exists"
    ]:
        raise HTTPException(
            status_code=409,
            detail=(
                "Assessment material "
                "is not available."
            ),
        )

    submission[
        "state"
    ] = "submitted"

    submission[
        "submitted"
    ] = True

    submission[
        "uploaded_material_hash"
    ] = inventory[
        "material_hash"
    ]

    submission[
        "uploaded_artifact"
    ] = inventory[
        "artifact"
    ]

    submission[
        "last_successful_submission_at"
    ] = now_iso()

    inventory[
        "last_check_state"
    ] = "UNCHANGED"

    ASSESSMENT_STATE[
        "operation"
    ] = "submit"

    ASSESSMENT_STATE[
        "message"
    ] = (
        "Synthetic assessment material "
        "was delivered successfully."
    )

    return assessment_snapshot()

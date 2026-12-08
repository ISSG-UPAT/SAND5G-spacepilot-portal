# SAND5G Vertical Dashboard

Reusable frontend dashboard and reference API for SAND5G vertical
testbeds.

The project separates the dashboard user interface from the
testbed-specific backend implementation. Partners can provide an API
adapter implementing the documented contract without modifying the
frontend.

## Architecture

    Browser
       |
       v
    Dashboard / nginx
       |
       | /api/*
       v
    Configurable API upstream
       |
       +-- mock-api         Synthetic demonstration mode
       |
       +-- partner adapter  Live testbed integration

The frontend image selects its backend at runtime using `API_UPSTREAM`.

## Public demo

The repository includes a synthetic FastAPI backend under `mock-api/`.

The demo provides:

- service and platform status;
- 5G core, radio, subscriber, session and traffic state;
- generic security telemetry;
- validation scenarios and live SSE execution events;
- backend-defined validation evidence stages and metrics;
- threat reports, investigation tasks and notes;
- vulnerability-assessment inventory, revision and submission workflow.

All bundled demo data is synthetic. See `PUBLIC_DEMO_NOTICE.md`.

## Quick start

Requirements:

- Docker
- Docker Compose v2

Start the complete demo:

    docker compose up --build

The dashboard container listens internally on port 8080.

The provided development Compose configuration publishes it only on
localhost:

    http://127.0.0.1:18083

## Runtime backend configuration

The dashboard image accepts:

    API_UPSTREAM

Demo default:

    http://mock-api:8080

For a live adapter:

    http://partner-adapter:9000

The browser continues to use relative `/api/...` paths. nginx proxies
those requests to the configured backend, so the frontend does not need
to be rebuilt for each testbed.

## Runtime dashboard configuration

Frontend branding and capabilities are read from:

    /dashboard-config.json

The supplied configuration enables the reusable dashboard pages and
disables optional integration and response-control features by default.

The configuration can define:

- dashboard title and subtitle;
- partner name;
- optional SAND5G and partner logos;
- theme colors;
- enabled pages;
- enabled optional features.

## Validation contract

Validation evidence is backend-defined.

The frontend does not assume a particular IDS, event shipper, message
broker, incident platform, or response implementation. The adapter
supplies:

- scenario metadata;
- run state;
- evidence-stage labels and statuses;
- optional evidence values/details;
- generic run metrics;
- optional run summary;
- execution events over Server-Sent Events.

This allows different vertical testbeds to expose different security
pipelines through the same frontend.

## API

The public dashboard API contract is documented in:

    api/openapi.yaml

The bundled mock implementation is under:

    mock-api/

Optional frontend capabilities may reference additional API endpoints
when explicitly enabled by a deployment. They are not part of the
default public demo contract.

## Project structure

    .
    ├── api/
    │   └── openapi.yaml
    ├── frontend/
    │   ├── public/
    │   │   └── dashboard-config.json
    │   ├── src/
    │   ├── Dockerfile
    │   └── nginx.conf.template
    ├── mock-api/
    │   ├── app.py
    │   ├── Dockerfile
    │   └── requirements.txt
    ├── compose.yaml
    ├── PUBLIC_DEMO_NOTICE.md
    └── README.md

## Security and deployment notes

Do not place credentials, API keys, private certificates, internal
configuration, operational logs, or partner-specific network data in
the public repository.

A live deployment should keep partner-specific adapters and credentials
outside this public frontend project unless they are separately approved
for publication.

## License

This project is released under the MIT License.

See `LICENSE` for the license terms.

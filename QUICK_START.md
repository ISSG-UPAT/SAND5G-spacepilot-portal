# SAND5G Vertical Dashboard - Quick Start

## What this package contains

This package provides a reusable SAND5G Vertical Dashboard with:

- React/Vite frontend
- nginx runtime API proxy
- synthetic FastAPI demo backend
- Docker Compose deployment
- validation scenario demonstration
- security telemetry demonstration
- threat reporting workflow
- vulnerability-assessment workflow
- OpenAPI interface specification

The bundled demo backend uses synthetic data only. It does not connect to
or reproduce a live testbed or operational network.

## Requirements

Only the following are required:

- Docker
- Docker Compose v2

Node.js and Python do not need to be installed on the host.

## Start the demo

Extract the archive and enter the project directory.

Run:

    docker compose up --build

When the containers are ready, open:

    http://127.0.0.1:18083

## Dashboard areas

### Overview

Shows synthetic service state, 5G state and security telemetry.

### 5G

Shows synthetic core, radio, subscriber, session and traffic information.

### Validation

Select one of the demonstration scenarios and start a validation run.

The dashboard displays:

- execution state
- streamed execution events
- detection evidence
- event transport evidence
- SAND5G boundary status
- generic validation metrics

Evidence stages are supplied by the backend rather than hard-coded into
the frontend.

### Security

Shows generic security metrics and the latest synthetic security event.

The frontend does not require a particular IDS, event shipper or message
broker implementation.

### Threat Reporting

Provides demonstration threat reports and investigation workflow.

The demo supports:

- detection and vulnerability reports
- flag/unflag
- investigation task status
- investigation notes
- incident closure

All cases and findings in the bundled backend are synthetic.

### Vulnerability Assessment

The demonstration workflow supports:

1. Check Current Inventory
2. Create New Assessment Revision
3. Submit Assessment Material

A successful submission means that delivery has been acknowledged. It
does not mean that vulnerability analysis has completed or that findings
have been produced.

## Stop the demo

Run:

    docker compose down

## Connecting a real testbed

The dashboard communicates only through `/api/*`.

nginx forwards those requests to a configurable backend using:

    API_UPSTREAM

A partner may replace the bundled mock API with its own adapter without
rebuilding the frontend.

The adapter contract is documented in:

    api/openapi.yaml

## Branding and capabilities

Runtime frontend configuration is stored in:

    frontend/public/dashboard-config.json

It controls:

- title and subtitle
- partner name
- optional logos
- theme colors
- enabled pages
- optional features

Integration and response-control extensions are disabled in the default
public configuration.

## Important

Do not place credentials, API keys, certificates, internal network
configuration or operational data in the public project.

See:

    README.md
    PUBLIC_DEMO_NOTICE.md
    api/openapi.yaml
    LICENSE

License: MIT
Copyright (c) 2026 SAND5G

# Digital Twin Berlin
### A Geospatial Platform for Urban Tree Data, Protection Regulations, and Spatial Analysis

**Digital Twin Berlin** is a geospatial digital twin project focused on integrating Berlin's urban tree inventory, spatial data infrastructure, and tree protection regulations into an interactive platform.

The project combines geospatial data processing, database management, regulatory analysis, and web-based visualization to support the exploration and assessment of urban trees.

It is designed as a modular platform that connects urban tree records with spatial information and structured regulatory knowledge.

---

## Core Capabilities

- **Urban Tree Data Integration:** Importing and synchronizing Berlin's public tree inventory.
- **Geospatial Database:** Managing spatial records and relationships using PostgreSQL/PostGIS.
- **Interactive Web Map:** Exploring individual trees and their associated spatial information.
- **Tree Protection Analysis:** Connecting tree locations with relevant protection regulations.
- **Regulatory Knowledge Base:** Structuring BaumSchVO rules into machine-readable records.
- **Spatial Analysis:** Supporting location-based assessment and identification of relevant spatial conditions.
- **Evaluation Framework:** Testing regulatory interpretation and system outputs against curated evaluation datasets.

## Technology Stack

| Component | Technologies |
|---|---|
| Backend | Python, FastAPI |
| Database | PostgreSQL, PostGIS |
| Frontend | HTML, CSS, JavaScript |
| Geospatial Data | GIS, spatial datasets, WFS |
| Regulatory Intelligence | Structured rules, validation scripts |
| Data Processing | Python, SQL |
| Evaluation | Golden datasets, evaluation scripts |

---

## Project Structure

The repository is organized into separate modules for application development, data processing, regulatory knowledge, database management, and evaluation.

```text
digital-twin-berlin/
│
├── api/
│   ├── static/
│   ├── templates/
│   └── routes_protection.py
│
├── law_library/
│   └── berlin/
│       ├── rules/
│       └── registers/
│
├── data_pipeline/
│   └── upsert.sql
│
├── db/
│   └── migrations/
│
├── eval/
│
├── scripts/
│
├── data/
│
├── START_EVERYTHING.bat
└── import_to_db.bat
```

**Note:** Some directories contain additional files and subdirectories. Downloaded datasets and temporary development files are excluded from Git where appropriate.

The `law_library` directory contains the structured regulatory knowledge base. It has a separate Git history and is excluded from the main repository's version control.

---

## Development Guide

### 1. Web Application

Main frontend files:

```text
api/static/app.js
api/static/style.css
api/templates/index.html
```

Backend protection routes:

```text
api/routes_protection.py
```

### 2. Regulatory Knowledge Base

The Berlin tree protection rules are maintained in:

```text
law_library/berlin/rules/
law_library/berlin/registers/
```

After adding or modifying a rule, validate the regulatory records using:

```text
law_library/src/validate_rules.py
```

**Important:** New regulatory rules should first be defined and validated in the knowledge base before being used by the web application.

### 3. Data Pipeline

Data acquisition and database import workflows are maintained in:

```text
data_pipeline/
import_to_db.bat
```

SQL upsert operations are used to insert or update imported records.

### 4. Database

Database migration files are maintained in:

```text
db/
```

### 5. Evaluation

Evaluation scripts and reference datasets are organized in:

```text
eval/
scripts/
```

These components support testing and assessment of the system's regulatory analysis workflows.

---

## Running the Project

On Windows, start the application using:

```bat
START_EVERYTHING.bat
```

Database credentials are provided through the `DB_PASSWORD` environment variable.

If the variable is not configured, some scripts may request the password interactively using `getpass`.

For database imports, use:

```bat
import_to_db.bat
```

---

## Regulatory Data Workflow

The regulatory workflow follows a structured sequence:

1. Define or update a regulatory rule.
2. Store the rule in the Berlin regulatory knowledge base.
3. Validate the rule using the validation script.
4. Make the validated rule available to the application.
5. Evaluate the resulting system output against reference scenarios.

This separation helps maintain consistency between regulatory source material, machine-readable rules, and application-level analysis.

---

## Research and Development Direction

The project provides a practical foundation for research into:

- Urban Digital Twins
- Geospatial data integration
- Urban tree inventory management
- Spatial decision-support systems
- Digital representation of environmental assets
- Rule-based and AI-assisted regulatory analysis
- Urban green infrastructure and tree protection

Future development can extend the platform toward richer temporal data integration, environmental monitoring, and climate-adaptive urban tree management.

---

## Project Scope

This repository represents an ongoing research and development project.

Its analytical outputs should be interpreted in the context of the available datasets, implemented rules, and validation procedures. Regulatory or management-related outputs are intended to support assessment and should not replace professional or legally authoritative decisions.

---

**Developed by [Roman Fard](https://github.com/RomanFard)**

Portfolio: https://roman-fard.vercel.app/en

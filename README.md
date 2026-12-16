# BhoomiSetu

**A National Land Acquisition Management and GIS-Based Decision-Support Platform**

BhoomiSetu is a full-stack land acquisition management and GIS decision-support project. It provides a foundation for managing infrastructure projects, land parcels, acquisition workflows, user roles and permissions, and geographic parcel visualisation.

The project is aligned with two Smart India Hackathon problem statements:

- **SIH 26016:** Real-Time National Land Acquisition & Management System for End-to-End Digital Monitoring and Decision Support.
- **SIH 25017:** Predictive Analytics System for Early Detection of Land Acquisition Delays.

The long-term objective is to digitize the land acquisition lifecycle and support early identification of project and parcel-level delays through GIS and validated predictive analytics.

The repository contains a React frontend and a FastAPI backend connected to PostgreSQL with PostGIS.

## Current features

### Backend
- FastAPI REST API.
- PostgreSQL and PostGIS integration.
- JWT-based authentication and password hashing.
- Role-based access control (RBAC).
- Project creation and listing.
- Parcel records with geographic geometry.
- Configurable workflow transition rules.
- Workflow history foundations.
- Database migrations using Alembic.

### Frontend
- React and TypeScript application.
- Project dashboard and project portfolio.
- Project intake interface.
- User sign-in.
- Interactive parcel map using Leaflet.
- Parcel boundaries and map popups.

## Important development status

BhoomiSetu is an initial development implementation, not a production-ready government platform.

The following features are not yet implemented:
- Trained AI/ML delay prediction.
- Validated parcel-level or project-level risk probabilities.
- Government system integrations.
- Complete landowner and affected-family management.
- Compensation disbursement.
- Legal case and grievance management.
- Secure document storage and notifications.
- Complete state and district reference-data ingestion.

The application currently supports parcel geometry and map visualisation. Future AI/ML predictions must be developed and validated using suitable real-world data before being used for decisions.

Any sample project or parcel records used for demonstration are synthetic and must not be treated as actual land records or surveyed boundaries.

## Technology stack

- Frontend: React, TypeScript, Vite, Tailwind CSS, Leaflet.
- Backend: Python, FastAPI, SQLAlchemy.
- Database: PostgreSQL and PostGIS.
- Authentication: JWT.
- Migrations: Alembic.

## Requirements

- Python 3.13 or a compatible version supported by the dependencies.
- Node.js 22.12 or newer.
- npm.
- PostgreSQL with the PostGIS extension.
- Git.

The project was locally tested with Python 3.15.3, Node.js 26.15.0, PostgreSQL 19 and PostGIS 3.7.

## 1. Clone the repository

```powershell
git clone https://github.com/KaisPeerzade/Land-Acquisition-AI-System.git
cd Land-Acquisition-AI-System
```

## 2. Set up PostgreSQL and PostGIS

Install PostgreSQL and PostGIS, then create a database and a database user.

For example, using PostgreSQL's SQL interface:

```sql
CREATE ROLE bhoomisetu_user WITH LOGIN PASSWORD 'YOUR_STRONG_DATABASE_PASSWORD';
CREATE DATABASE land_acquisition OWNER bhoomisetu_user;
```

Connect to the `land_acquisition` database and enable PostGIS:

```sql
CREATE EXTENSION postgis;
```

Keep your database password private. If it contains special characters, URL-encode them when placing the password in the database connection URL.

## 3. Configure the backend

From the repository root, create a local environment file:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and configure:

- `DATABASE_URL`: your PostgreSQL connection URL.
- `JWT_SECRET_KEY`: a strong, randomly generated secret.
- `JWT_ACCESS_TOKEN_MINUTES`: access-token lifetime.
- `CORS_ORIGINS`: frontend development origins.

Generate a JWT secret using Python:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Never commit `.env` or share its contents. The `.env.example` file is provided as a safe configuration template.

Create and activate a Python virtual environment:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install backend dependencies:

```powershell
python -m pip install -r requirements.txt
```

If PowerShell blocks script activation, use the virtual environment's Python executable directly:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## 4. Initialise the database

Run these commands from the `backend` directory:

```powershell
python -m alembic upgrade head
python -m app.seed_rbac
python -m app.create_admin
```

The administrator creation command asks for an email, name and password interactively. Password input is hidden.

## 5. Start the backend

From the `backend` directory:

```powershell
python -m uvicorn app.main:app --reload
```

The API will be available at:

- API: http://127.0.0.1:8000
- Swagger documentation: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health/live

Keep this terminal running.

## 6. Start the frontend

Open a second PowerShell terminal and navigate to the frontend directory:

```powershell
cd frontend
npm install
```

The default API URL is:

```text
http://localhost:8000/api
```

If you need a different API URL, copy the frontend environment template:

```powershell
Copy-Item .env.example .env.local
```

Then edit `VITE_API_BASE_URL` in `frontend/.env.local`.

Start the frontend:

```powershell
npm run dev
```

Open the local development URL shown in the terminal, usually:

http://localhost:5173

## 7. Production build

From the `frontend` directory:

```powershell
npm run build
```

Vite generates the production frontend bundle in `frontend/dist`.

## Security and data guidance

- Never commit `.env`, passwords, JWT secrets, access tokens or other credentials.
- Use strong database passwords and JWT secrets.
- Do not upload real landowner personal information or confidential government records to an unsecured development environment.
- Restrict database and API access appropriately before deployment.
- OpenStreetMap tiles require an internet connection and are subject to the tile provider's usage policy.
- The sample workflow rules are generic development defaults, not legal advice or validated statutory timelines.

## Project structure

```text
Land-Acquisition-AI-System/
+-- backend/
¦   +-- app/
¦   ¦   +-- core/
¦   ¦   +-- routers/
¦   ¦   +-- create_admin.py
¦   ¦   +-- seed_rbac.py
¦   ¦   +-- main.py
¦   +-- migrations/
¦   +-- alembic.ini
¦   +-- requirements.txt
+-- frontend/
¦   +-- src/
¦   ¦   +-- App.tsx
¦   ¦   +-- ParcelMap.tsx
¦   ¦   +-- api.ts
¦   +-- package.json
¦   +-- vite.config.ts
+-- .env.example
+-- .gitignore
+-- README.md
```

## License

No open-source license has been added yet. Until a license is included, all rights remain with the copyright holder.

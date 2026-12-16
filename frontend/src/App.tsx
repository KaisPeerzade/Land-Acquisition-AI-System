import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { api, ApiError } from "./api";
import { ParcelMap } from "./ParcelMap";
import type { Parcel, Project, ProjectInput, User } from "./types";

type View = "overview" | "projects" | "parcels";

const statuses = ["proposal", "scrutiny", "approval", "notification", "survey", "award", "compensation", "possession", "rr", "closed"];

function numberValue(value: string | number | null | undefined): number {
  return Number(value ?? 0);
}

function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }).format(value);
}

function Login({ onLogin }: { onLogin: (email: string, password: string) => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onLogin(email, password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="brand-mark">B</div>
        <p className="eyebrow">NATIONAL LAND ACQUISITION PLATFORM</p>
        <h1>Sign in to BhoomiSetu</h1>
        <p className="muted">Use an account provisioned by your system administrator.</p>
        <form className="form-stack" onSubmit={submit}>
          <label>Email<input autoComplete="username" type="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
          <label>Password<input autoComplete="current-password" type="password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
          {error && <div className="error-box" role="alert">{error}</div>}
          <button className="button primary" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
        </form>
        <small className="muted">Access token is kept in memory and cleared when this page is refreshed or signed out.</small>
      </section>
    </main>
  );
}

function ProjectForm({ onSave, onCancel }: { onSave: (input: ProjectInput) => Promise<void>; onCancel: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = event.currentTarget;
    const values = new FormData(form);
    const input: ProjectInput = {
      project_code: String(values.get("project_code")).trim().toUpperCase(),
      name: String(values.get("name")).trim(),
      project_type: String(values.get("project_type")),
      state_code: String(values.get("state_code")).trim().toUpperCase(),
      state_name: String(values.get("state_name")).trim(),
      district_code: String(values.get("district_code")).trim().toUpperCase(),
      district_name: String(values.get("district_name")).trim(),
      land_proposed_ha: Number(values.get("land_proposed_ha")),
      description: String(values.get("description")).trim() || undefined,
      department_code: String(values.get("department_code")).trim().toUpperCase() || undefined,
      estimated_budget: values.get("estimated_budget") ? Number(values.get("estimated_budget")) : undefined,
      start_date: String(values.get("start_date")) || undefined,
      target_completion_date: String(values.get("target_completion_date")) || undefined,
    };
    try {
      await onSave(input);
      form.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save project.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-grid" onSubmit={submit}>
      <label>Project code<input name="project_code" minLength={3} maxLength={40} required /></label>
      <label>Project name<input name="name" minLength={2} maxLength={200} required /></label>
      <label>Project type<input name="project_type" maxLength={80} required placeholder="Highway, rail, irrigation..." /></label>
      <label>Department code<input name="department_code" maxLength={40} /></label>
      <label>State code<input name="state_code" maxLength={12} required placeholder="Use approved reference code" /></label>
      <label>State name<input name="state_name" maxLength={100} required /></label>
      <label>District code<input name="district_code" maxLength={24} required /></label>
      <label>District name<input name="district_name" maxLength={100} required /></label>
      <label>Land proposed (ha)<input name="land_proposed_ha" type="number" min="0.001" step="0.001" required /></label>
      <label>Estimated budget<input name="estimated_budget" type="number" min="0" step="0.01" /></label>
      <label>Start date<input name="start_date" type="date" /></label>
      <label>Target completion<input name="target_completion_date" type="date" /></label>
      <label className="form-wide">Description<textarea name="description" rows={3} maxLength={10000} /></label>
      {error && <div className="error-box form-wide" role="alert">{error}</div>}
      <div className="form-actions form-wide">
        <button className="button secondary" type="button" onClick={onCancel}>Cancel</button>
        <button className="button primary" disabled={busy}>{busy ? "Saving..." : "Create project"}</button>
      </div>
    </form>
  );
}

function ParcelForm({ projects, onSave, onCancel }: {
  projects: Project[];
  onSave: (projectId: string, input: Pick<Parcel, "survey_number" | "village" | "area_ha" | "acquisition_status" | "legal_dispute">) => Promise<void>;
  onCancel: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      await onSave(String(values.get("project_id")), {
        survey_number: String(values.get("survey_number")).trim(),
        village: String(values.get("village")).trim(),
        area_ha: Number(values.get("area_ha")),
        acquisition_status: String(values.get("acquisition_status")),
        legal_dispute: values.get("legal_dispute") === "on",
      });
      form.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save parcel.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-grid" onSubmit={submit}>
      <label className="form-wide">Project<select name="project_id" required defaultValue=""><option value="" disabled>Select a project</option>{projects.map(project => <option key={project.id} value={project.id}>{project.project_code} — {project.name}</option>)}</select></label>
      <label>Survey / Gat number<input name="survey_number" maxLength={80} required /></label>
      <label>Village<input name="village" maxLength={120} required /></label>
      <label>Area (ha)<input name="area_ha" type="number" min="0.001" step="0.001" required /></label>
      <label>Acquisition status<select name="acquisition_status"><option value="proposed">Proposed</option><option value="notified">Notified</option><option value="awarded">Awarded</option><option value="compensation_pending">Compensation pending</option><option value="acquired">Acquired</option><option value="disputed">Disputed</option></select></label>
      <label className="checkbox-field"><input name="legal_dispute" type="checkbox" /> Legal dispute recorded</label>
      <p className="form-wide muted">This intake form does not capture parcel geometry. Add authoritative geometry through an approved GIS ingestion process before using the map operationally.</p>
      {error && <div className="error-box form-wide" role="alert">{error}</div>}
      <div className="form-actions form-wide">
        <button className="button secondary" type="button" onClick={onCancel}>Cancel</button>
        <button className="button primary" disabled={busy || projects.length === 0}>{busy ? "Saving..." : "Create parcel"}</button>
      </div>
    </form>
  );
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [view, setView] = useState<View>("overview");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showParcelForm, setShowParcelForm] = useState(false);

  const loadData = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const projectRows = await api.listProjects();
      setProjects(projectRows);
      try {
        setParcels(await api.listParcels());
      } catch (reason) {
        if (reason instanceof ApiError && reason.status === 401) {
          api.logout();
          setUser(null);
          throw reason;
        }
        setParcels([]);
        setError(reason instanceof Error ? `Parcel records unavailable: ${reason.message}` : "Parcel records unavailable.");
      }
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) {
        api.logout();
        setUser(null);
      }
      setError(reason instanceof Error ? reason.message : "Unable to load platform data.");
    } finally {
      setBusy(false);
    }
  }, []);

  async function signIn(email: string, password: string) {
    try {
      await api.login(email, password);
      setUser(await api.me());
    } catch (reason) {
      api.logout();
      throw reason;
    }
  }

  useEffect(() => {
    if (user) void loadData();
  }, [user, loadData]);

  const filteredProjects = useMemo(() => projects.filter(project => {
    const searchable = `${project.project_code} ${project.name} ${project.state_name} ${project.district_name}`.toLowerCase();
    return searchable.includes(query.toLowerCase()) && (!statusFilter || project.status === statusFilter);
  }), [projects, query, statusFilter]);

  async function createProject(input: ProjectInput) {
    await api.createProject(input);
    setShowProjectForm(false);
    await loadData();
  }

  async function createParcel(projectId: string, input: Pick<Parcel, "survey_number" | "village" | "area_ha" | "acquisition_status" | "legal_dispute">) {
    await api.createParcel(projectId, input);
    setShowParcelForm(false);
    await loadData();
  }

  async function advanceProject(project: Project) {
    const currentIndex = statuses.indexOf(project.status);
    if (currentIndex < 0 || currentIndex >= statuses.length - 1) return;
    try {
      await api.transitionProject(project.id, statuses[currentIndex + 1]);
      await loadData();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Workflow transition failed.");
    }
  }

  function signOut() {
    api.logout();
    setUser(null);
    setProjects([]);
    setParcels([]);
  }

  if (!user) return <Login onLogin={signIn} />;

  const proposedArea = projects.reduce((total, project) => total + numberValue(project.land_proposed_ha), 0);
  const acquiredArea = parcels.filter(parcel => parcel.acquisition_status === "acquired")
    .reduce((total, parcel) => total + numberValue(parcel.area_ha), 0);
  const highRiskParcels = parcels.filter(parcel => parcel.risk_score !== null && parcel.risk_score >= 65).length;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={event => { event.preventDefault(); setView("overview"); }}>
          <span className="brand-mark">B</span><span><strong>BhoomiSetu</strong><small>Land acquisition platform</small></span>
        </a>
        <p className="nav-label">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          {(["overview", "projects", "parcels"] as const).map(item => (
            <button key={item} className={`nav-item ${view === item ? "active" : ""}`} onClick={() => setView(item)}>
              <span className="nav-icon">{item === "overview" ? "OV" : item === "projects" ? "PR" : "GI"}</span>
              {item === "overview" ? "Overview" : item === "projects" ? "Projects" : "Parcel map"}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-avatar">{user.full_name.slice(0, 1).toUpperCase()}</div>
          <div className="user-meta"><strong>{user.full_name}</strong><small>{user.role_codes.join(", ") || "No roles assigned"}</small></div>
          <button className="signout-button" onClick={signOut} aria-label="Sign out">↗</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><span className="muted">National workspace / </span><strong>{view === "overview" ? "Overview" : view === "projects" ? "Projects" : "Parcel map"}</strong></div>
          <div className="topbar-right"><span className="connection-indicator">API connected after sign-in</span><button className="button secondary" onClick={() => void loadData()}>Refresh</button></div>
        </header>

        <div className="prototype-banner"><strong>FOUNDATION RELEASE</strong><span>Project and parcel records are API-backed. Delay prediction is not enabled; no model output is shown.</span></div>
        {error && <div className="error-box page-error" role="alert">{error}</div>}

        {view === "overview" && (
          <>
            <div className="page-heading"><div><p className="eyebrow">NATIONAL MONITORING</p><h1>Land acquisition overview</h1><p className="muted">Current records within your assigned jurisdiction.</p></div><button className="button primary" onClick={() => setShowProjectForm(true)}>+ Create project</button></div>
            <section className="kpi-grid">
              <article className="kpi-card"><span>Projects loaded</span><strong>{formatNumber(projects.length)}</strong><small>Up to 100 records; aggregate reporting is not enabled.</small></article>
              <article className="kpi-card"><span>Land proposed</span><strong>{formatNumber(proposedArea, 2)} ha</strong></article>
              <article className="kpi-card"><span>Loaded parcel area recorded as acquired</span><strong>{formatNumber(acquiredArea, 2)} ha</strong><small>Based on up to 500 parcel records.</small></article>
              <article className="kpi-card"><span>High-risk parcels</span><strong>{highRiskParcels}</strong><small>Only records with a stored score; no model currently supplies scores.</small></article>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><h2>Recent projects</h2><p>Project status and proposed land area</p></div><button className="text-button" onClick={() => setView("projects")}>Open register →</button></div>
              <ProjectTable projects={projects.slice(0, 8)} onAdvance={advanceProject} />
            </section>
            <section className="panel notice-panel">
              <strong>Predictive analytics status</strong>
              <p>No validated historical dataset or trained model is configured. This dashboard deliberately avoids presenting a heuristic as a prediction. A model should be added only after data validation and evaluation.</p>
            </section>
          </>
        )}

        {view === "projects" && (
          <>
            <div className="page-heading"><div><p className="eyebrow">PORTFOLIO MANAGEMENT</p><h1>Project register</h1><p className="muted">Records are returned by the API subject to server-side permission and jurisdiction checks.</p></div><button className="button primary" onClick={() => setShowProjectForm(true)}>+ Create project</button></div>
            <section className="toolbar panel">
              <input aria-label="Search projects" placeholder="Search project, district, or State..." value={query} onChange={event => setQuery(event.target.value)} />
              <select aria-label="Filter by workflow status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
                <option value="">All workflow statuses</option>{statuses.map(status => <option key={status} value={status}>{status}</option>)}
              </select>
            </section>
            <section className="panel">
              <div className="panel-heading"><div><h2>Projects</h2><p>{filteredProjects.length} shown · {projects.length} loaded (maximum 100)</p></div></div>
              <ProjectTable projects={filteredProjects} onAdvance={advanceProject} />
            </section>
          </>
        )}

        {view === "parcels" && (
          <>
            <div className="page-heading"><div><p className="eyebrow">SPATIAL MONITORING</p><h1>Parcel map</h1><p className="muted">Only stored, authorized parcel geometries are rendered.</p></div><button className="button primary" onClick={() => setShowParcelForm(true)}>+ Add parcel</button></div>
            <section className="panel map-panel">
              <div className="panel-heading"><div><h2>Parcel boundaries</h2><p>Green: acquired · amber: compensation pending · red: disputed · blue: proposed/other</p></div><span className="badge">{parcels.length} loaded (max 500)</span></div>
              {parcels.some(parcel => parcel.geometry) ? <ParcelMap parcels={parcels} /> : <div className="empty-map"><strong>No parcel geometry available</strong><span>Parcel records without verified geometry are not shown on the map.</span></div>}
            </section>
            <section className="panel">
              <div className="panel-heading"><div><h2>Parcel records</h2><p>Parcel-level attributes returned by the API</p></div></div>
              <ParcelTable parcels={parcels} projects={projects} />
            </section>
          </>
        )}

        {busy && <p className="loading-note" aria-live="polite">Loading authorized records...</p>}
      </main>

      {showProjectForm && <Modal title="Create project" onClose={() => setShowProjectForm(false)}><ProjectForm onSave={createProject} onCancel={() => setShowProjectForm(false)} /></Modal>}
      {showParcelForm && <Modal title="Add parcel record" onClose={() => setShowParcelForm(false)}><ParcelForm projects={projects} onSave={createParcel} onCancel={() => setShowParcelForm(false)} /></Modal>}
    </div>
  );
}

function ProjectTable({ projects, onAdvance }: { projects: Project[]; onAdvance: (project: Project) => void }) {
  if (!projects.length) return <div className="empty-state">No projects are available in this view.</div>;
  return (
    <div className="table-scroll"><table className="data-table">
      <thead><tr><th>Project</th><th>Location</th><th>Proposed land</th><th>Status</th><th>Priority</th><th>Workflow</th></tr></thead>
      <tbody>{projects.map(project => (
        <tr key={project.id}>
          <td><strong>{project.name}</strong><small>{project.project_code} · {project.project_type}</small></td>
          <td>{project.district_name}, {project.state_name}<small>{project.state_code} / {project.district_code}</small></td>
          <td>{formatNumber(numberValue(project.land_proposed_ha), 2)} ha</td>
          <td><span className="status-badge">{project.status}</span></td>
          <td>{project.priority}</td>
          <td><button className="text-button" onClick={() => onAdvance(project)} disabled={project.status === "closed"}>Next stage</button></td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

function ParcelTable({ parcels, projects }: { parcels: Parcel[]; projects: Project[] }) {
  const projectNames = new Map(projects.map(project => [project.id, project.name]));
  if (!parcels.length) return <div className="empty-state">No parcel records in your authorized scope.</div>;
  return (
    <div className="table-scroll"><table className="data-table">
      <thead><tr><th>Survey / Gat</th><th>Village</th><th>Project</th><th>Area</th><th>Acquisition status</th><th>Legal dispute</th><th>Risk</th></tr></thead>
      <tbody>{parcels.map(parcel => (
        <tr key={parcel.id}>
          <td>{parcel.survey_number}</td><td>{parcel.village}</td><td>{projectNames.get(parcel.project_id) ?? "Project record"}</td>
          <td>{formatNumber(numberValue(parcel.area_ha), 3)} ha</td><td><span className="status-badge">{parcel.acquisition_status}</span></td>
          <td>{parcel.legal_dispute ? "Recorded" : "No record"}</td>
          <td>{parcel.risk_score === null ? "Not scored" : `${parcel.risk_score}/100`}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading"><h2 id="modal-title">{title}</h2><button className="close-button" onClick={onClose} aria-label="Close dialog">×</button></div>
        {children}
      </section>
    </div>
  );
}

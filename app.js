"use strict";

const stages = ["Proposal", "Scrutiny", "Notification", "Award", "Compensation", "Possession", "Closed"];
const states = ["Andhra Pradesh", "Assam", "Bihar", "Gujarat", "Himachal Pradesh", "Karnataka", "Madhya Pradesh", "Maharashtra", "Rajasthan", "Tamil Nadu", "Uttar Pradesh", "West Bengal"];
const storageKey = "bhoomisetu-projects-v1";

const sampleProjects = [
  { id: "LA-2026-001", name: "North-South Freight Corridor - Package 3", state: "Uttar Pradesh", district: "Prayagraj", projectType: "Railway", landProposed: 820, landAcquired: 572, affectedFamilies: 1480, displacedFamilies: 216, compensationAssessed: 182.4, compensationPaid: 128.2, compensationPendingPct: 30, approvalDelayDays: 74, legalDisputes: true, rrProgress: 42, stage: "Compensation", possessionStatus: "Partial", lat: 25.44, lng: 81.85 },
  { id: "LA-2026-002", name: "Eastern Regional Highway Link", state: "Assam", district: "Kamrup", projectType: "Highway", landProposed: 460, landAcquired: 345, affectedFamilies: 890, displacedFamilies: 134, compensationAssessed: 96.8, compensationPaid: 82.3, compensationPendingPct: 15, approvalDelayDays: 39, legalDisputes: false, rrProgress: 71, stage: "Award", possessionStatus: "Partial", lat: 26.14, lng: 91.74 },
  { id: "LA-2026-003", name: "Narmada Lift Irrigation Phase II", state: "Madhya Pradesh", district: "Khandwa", projectType: "Irrigation", landProposed: 275, landAcquired: 231, affectedFamilies: 620, displacedFamilies: 82, compensationAssessed: 54.2, compensationPaid: 48.8, compensationPendingPct: 10, approvalDelayDays: 22, legalDisputes: false, rrProgress: 86, stage: "Possession", possessionStatus: "Substantially complete", lat: 21.83, lng: 76.35 },
  { id: "LA-2026-004", name: "Jaipur Ring Road East", state: "Rajasthan", district: "Jaipur", projectType: "Highway", landProposed: 188, landAcquired: 79, affectedFamilies: 540, displacedFamilies: 103, compensationAssessed: 71.5, compensationPaid: 39.3, compensationPendingPct: 45, approvalDelayDays: 92, legalDisputes: true, rrProgress: 28, stage: "Notification", possessionStatus: "Not started", lat: 26.91, lng: 75.79 },
  { id: "LA-2026-005", name: "Chennai Coastal Rail Modernization", state: "Tamil Nadu", district: "Chennai", projectType: "Railway", landProposed: 142, landAcquired: 119, affectedFamilies: 410, displacedFamilies: 57, compensationAssessed: 39.6, compensationPaid: 33.2, compensationPendingPct: 16, approvalDelayDays: 31, legalDisputes: false, rrProgress: 77, stage: "Compensation", possessionStatus: "Partial", lat: 13.08, lng: 80.27 },
  { id: "LA-2026-006", name: "Pune Green Energy Park", state: "Maharashtra", district: "Pune", projectType: "Renewable energy", landProposed: 510, landAcquired: 459, affectedFamilies: 275, displacedFamilies: 18, compensationAssessed: 62.7, compensationPaid: 59.6, compensationPendingPct: 5, approvalDelayDays: 12, legalDisputes: false, rrProgress: 96, stage: "Possession", possessionStatus: "Substantially complete", lat: 18.52, lng: 73.86 },
  { id: "LA-2026-007", name: "Bengaluru Outer Logistics Hub", state: "Karnataka", district: "Bengaluru Urban", projectType: "Industrial corridor", landProposed: 325, landAcquired: 192, affectedFamilies: 740, displacedFamilies: 120, compensationAssessed: 110.3, compensationPaid: 69.8, compensationPendingPct: 37, approvalDelayDays: 61, legalDisputes: true, rrProgress: 54, stage: "Award", possessionStatus: "Partial", lat: 12.97, lng: 77.59 },
  { id: "LA-2026-008", name: "Western Border Water Supply Scheme", state: "Gujarat", district: "Kutch", projectType: "Irrigation", landProposed: 205, landAcquired: 180, affectedFamilies: 360, displacedFamilies: 45, compensationAssessed: 34.1, compensationPaid: 30.7, compensationPendingPct: 10, approvalDelayDays: 18, legalDisputes: false, rrProgress: 88, stage: "Scrutiny", possessionStatus: "Not started", lat: 23.02, lng: 70.22 }
];

const mapBounds = { west: 68, east: 97, south: 8, north: 37 };
let projects = loadProjects();
let activeView = "overview";
let toastTimer;

function loadProjects() {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === null) return sampleProjects.map(project => ({ ...project }));
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error("Stored project data is not a list.");
    return parsed;
  } catch (error) {
    console.error("Could not load saved project records:", error);
    return sampleProjects.map(project => ({ ...project }));
  }
}

function persistProjects() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(projects));
    return true;
  } catch (error) {
    console.error("Could not save project records:", error);
    showToast("Browser storage is unavailable. Changes will last only for this session.");
    return false;
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getRisk(project) {
  const landGapPct = project.landProposed > 0
    ? clamp((1 - project.landAcquired / project.landProposed) * 100, 0, 100)
    : 0;
  const factors = [
    { key: "approval", label: "Approval delay", points: Math.min(25, Math.max(0, project.approvalDelayDays || 0) / 3) },
    { key: "legal", label: "Legal disputes", points: project.legalDisputes ? 20 : 0 },
    { key: "compensation", label: "Compensation pending", points: clamp(project.compensationPendingPct || 0, 0, 100) * 0.2 },
    { key: "rr", label: "R&R progress gap", points: (100 - clamp(project.rrProgress || 0, 0, 100)) * 0.2 },
    { key: "land", label: "Land acquisition gap", points: landGapPct * 0.15 }
  ];
  const score = Math.round(clamp(factors.reduce((total, factor) => total + factor.points, 0), 0, 100));
  const level = score >= 65 ? "High" : score >= 35 ? "Medium" : "Low";
  return { score, level, factors, landGapPct };
}

function getProbability(project) {
  // A score-derived screening indicator, not a calibrated model probability.
  return Math.round(clamp(getRisk(project).score * 0.88 + 8, 5, 95));
}

function formatNumber(number, decimals = 0) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(Number(number) || 0);
}

function formatArea(project) {
  const acquired = Number(project.landAcquired) || 0;
  const proposed = Number(project.landProposed) || 0;
  const percentage = proposed > 0 ? Math.round(acquired / proposed * 100) : 0;
  return { acquired, proposed, percentage };
}

function byRiskDescending(items) {
  return [...items].sort((a, b) => getRisk(b).score - getRisk(a).score);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3300);
}

function setView(viewName) {
  if (!["overview", "projects", "map", "analytics"].includes(viewName)) return;
  activeView = viewName;
  document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view.id === `view-${viewName}`));
  document.querySelectorAll(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === viewName));
  const labels = { overview: "Overview", projects: "Projects", map: "GIS map", analytics: "Risk analytics" };
  document.getElementById("breadcrumb-current").textContent = labels[viewName];
  if (viewName === "map") renderMap(document.getElementById("full-map"), document.getElementById("map-risk-filter").value);
  if (viewName === "projects") renderProjects();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderKPIs() {
  const count = projects.length;
  const landProposed = projects.reduce((sum, project) => sum + (Number(project.landProposed) || 0), 0);
  const landAcquired = projects.reduce((sum, project) => sum + (Number(project.landAcquired) || 0), 0);
  const assessed = projects.reduce((sum, project) => sum + (Number(project.compensationAssessed) || 0), 0);
  const paid = projects.reduce((sum, project) => sum + (Number(project.compensationPaid) || 0), 0);
  const high = projects.filter(project => getRisk(project).level === "High").length;
  const acquiredPct = landProposed ? Math.round(landAcquired / landProposed * 100) : 0;
  const paidPct = assessed ? Math.round(paid / assessed * 100) : 0;
  document.getElementById("kpi-projects").textContent = formatNumber(count);
  document.getElementById("kpi-land").textContent = `${formatNumber(landAcquired)} ha`;
  document.getElementById("kpi-land-caption").textContent = `${acquiredPct}% of ${formatNumber(landProposed)} ha proposed`;
  document.getElementById("kpi-compensation").textContent = `${paidPct}%`;
  document.getElementById("kpi-compensation-caption").textContent = `INR ${formatNumber(paid, 1)} Cr of ${formatNumber(assessed, 1)} Cr assessed`;
  document.getElementById("kpi-high-risk").textContent = formatNumber(high);
  document.getElementById("project-nav-count").textContent = formatNumber(count);
  document.getElementById("alert-count").textContent = formatNumber(high);
}

function renderOverview() {
  renderKPIs();
  renderMap(document.getElementById("overview-map"));

  const attention = byRiskDescending(projects).filter(project => getRisk(project).level !== "Low").slice(0, 4);
  const attentionList = document.getElementById("attention-list");
  document.getElementById("attention-total").textContent = `${attention.length} ${attention.length === 1 ? "item" : "items"}`;
  attentionList.innerHTML = attention.length
    ? attention.map(project => {
      const risk = getRisk(project);
      return `<div class="attention-row" role="button" tabindex="0" data-open-detail="${escapeHTML(project.id)}">
        <strong>${escapeHTML(project.name)}</strong><small>${escapeHTML(project.district)}, ${escapeHTML(project.state)} · ${risk.score}/100</small>
        <span class="risk-pill ${risk.level.toLowerCase()}"><i></i>${risk.level}</span>
      </div>`;
    }).join("")
    : `<div class="attention-empty">No elevated-risk projects in the current portfolio.</div>`;

  const stateTotals = new Map();
  projects.forEach(project => {
    const entry = stateTotals.get(project.state) || { proposed: 0, acquired: 0 };
    entry.proposed += Number(project.landProposed) || 0;
    entry.acquired += Number(project.landAcquired) || 0;
    stateTotals.set(project.state, entry);
  });
  const topStates = [...stateTotals.entries()].sort((a, b) => (b[1].acquired / (b[1].proposed || 1)) - (a[1].acquired / (a[1].proposed || 1))).slice(0, 5);
  document.getElementById("state-progress-list").innerHTML = topStates.length
    ? topStates.map(([state, totals]) => {
      const percent = totals.proposed ? Math.round(totals.acquired / totals.proposed * 100) : 0;
      return `<div class="state-progress-row"><span title="${escapeHTML(state)}">${escapeHTML(state)}</span><div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div><strong>${percent}%</strong></div>`;
    }).join("")
    : `<div class="attention-empty">No state-level project records.</div>`;

  const stageCounts = stages.map(stage => ({ stage, count: projects.filter(project => project.stage === stage).length })).filter(item => item.count > 0);
  const maxStage = Math.max(1, ...stageCounts.map(item => item.count));
  document.getElementById("milestone-list").innerHTML = stageCounts.length
    ? stageCounts.map(item => `<div class="milestone-row"><span>${escapeHTML(item.stage)}</span><div class="milestone-track"><i style="width:${Math.max(8, item.count / maxStage * 100)}%"></i></div><strong>${item.count}</strong></div>`).join("")
    : `<div class="attention-empty">No milestone records available.</div>`;
}

function getFilteredProjects() {
  const query = document.getElementById("project-search").value.trim().toLowerCase();
  const state = document.getElementById("state-filter").value;
  const riskLevel = document.getElementById("risk-filter").value;
  const stage = document.getElementById("stage-filter").value;
  return projects.filter(project => {
    const searchable = `${project.name} ${project.id} ${project.district} ${project.state} ${project.projectType}`.toLowerCase();
    return (!query || searchable.includes(query))
      && (!state || project.state === state)
      && (!riskLevel || getRisk(project).level === riskLevel)
      && (!stage || project.stage === stage);
  }).sort((a, b) => a.name.localeCompare(b.name));
}

function renderProjects() {
  const filtered = getFilteredProjects();
  const body = document.getElementById("projects-table-body");
  document.getElementById("project-result-count").textContent = `Showing ${filtered.length} of ${projects.length} projects`;
  document.getElementById("empty-projects").classList.toggle("hidden", filtered.length !== 0);
  body.innerHTML = filtered.map(project => {
    const risk = getRisk(project);
    const area = formatArea(project);
    return `<tr>
      <td><div class="project-cell"><strong>${escapeHTML(project.name)}</strong><small>${escapeHTML(project.id)} · ${escapeHTML(project.projectType)}</small></div></td>
      <td><div class="location-cell"><strong>${escapeHTML(project.district)}</strong><small>${escapeHTML(project.state)}</small></div></td>
      <td><div class="land-cell"><strong>${formatNumber(area.acquired, 1)} / ${formatNumber(area.proposed, 1)} ha</strong><div class="progress-track"><div class="progress-fill" style="width:${area.percentage}%"></div></div></div></td>
      <td><span class="stage-pill">${escapeHTML(project.stage)}</span></td>
      <td><span class="risk-pill ${risk.level.toLowerCase()}" title="Screening score: ${risk.score} out of 100"><i></i>${risk.level} · ${risk.score}</span></td>
      <td><span class="possession-label">${escapeHTML(project.possessionStatus || "Not recorded")}</span></td>
      <td><button class="row-action" data-open-detail="${escapeHTML(project.id)}">Review</button></td>
    </tr>`;
  }).join("");
}

function renderMap(container, filter = "") {
  if (!container) return;
  const visible = projects.filter(project => !filter || getRisk(project).level === filter);
  const labels = `<span class="map-label north">NORTH</span><span class="map-label west">WEST</span><span class="map-label east">EAST</span><span class="map-label south">SOUTH</span>`;
  const points = visible.map(project => {
    const lng = Number(project.lng);
    const lat = Number(project.lat);
    const x = clamp((lng - mapBounds.west) / (mapBounds.east - mapBounds.west) * 100, 2, 98);
    const y = clamp((mapBounds.north - lat) / (mapBounds.north - mapBounds.south) * 100, 3, 97);
    const risk = getRisk(project);
    return `<button class="map-pin ${risk.level.toLowerCase()}" style="left:${x}%;top:${y}%" data-open-detail="${escapeHTML(project.id)}" data-label="${escapeHTML(project.name)} · ${risk.level} ${risk.score}" aria-label="${escapeHTML(project.name)}, ${risk.level} risk, score ${risk.score}"></button>`;
  }).join("");
  container.innerHTML = `${labels}${points || `<div class="attention-empty">No project locations match this risk filter.</div>`}`;
  if (container.id === "full-map") document.getElementById("map-project-count").textContent = `${visible.length} ${visible.length === 1 ? "project" : "projects"}`;
}

function renderAnalytics() {
  const risks = projects.map(getRisk);
  const average = risks.length ? Math.round(risks.reduce((total, risk) => total + risk.score, 0) / risks.length) : 0;
  const highCount = risks.filter(risk => risk.level === "High").length;
  const legalCount = projects.filter(project => project.legalDisputes).length;
  const familyCount = projects.reduce((total, project) => total + (Number(project.affectedFamilies) || 0), 0);
  document.getElementById("analytics-average").textContent = `${average}/100`;
  document.getElementById("analytics-high").textContent = `${highCount} / ${projects.length}`;
  document.getElementById("analytics-legal").textContent = formatNumber(legalCount);
  document.getElementById("analytics-families").textContent = formatNumber(familyCount);

  const counts = ["High", "Medium", "Low"].map(level => ({ level, count: risks.filter(risk => risk.level === level).length }));
  document.getElementById("risk-distribution").innerHTML = counts.map(item => `<div class="distribution-row"><span>${item.level} risk</span><div class="distribution-track"><i class="${item.level.toLowerCase()}" style="width:${projects.length ? item.count / projects.length * 100 : 0}%"></i></div><strong>${item.count}</strong></div>`).join("");

  const driverCounts = [
    { label: "Approval delay", count: projects.filter(project => (project.approvalDelayDays || 0) >= 30).length },
    { label: "Legal disputes", count: legalCount },
    { label: "Compensation pending", count: projects.filter(project => (project.compensationPendingPct || 0) >= 25).length },
    { label: "R&R progress below 60%", count: projects.filter(project => (project.rrProgress || 0) < 60).length },
    { label: "Land gap over 30%", count: projects.filter(project => getRisk(project).landGapPct > 30).length }
  ];
  const maxDriver = Math.max(1, ...driverCounts.map(item => item.count));
  document.getElementById("driver-chart").innerHTML = driverCounts.map(item => `<div class="driver-row"><span>${item.label}</span><div class="driver-track"><i style="width:${item.count / maxDriver * 100}%"></i></div><strong>${item.count}</strong></div>`).join("");

  const byState = new Map();
  projects.forEach(project => {
    const entry = byState.get(project.state) || { total: 0, count: 0 };
    entry.total += getRisk(project).score;
    entry.count += 1;
    byState.set(project.state, entry);
  });
  const stateRows = [...byState.entries()].map(([state, data]) => ({ state, average: Math.round(data.total / data.count) })).sort((a, b) => b.average - a.average).slice(0, 7);
  document.getElementById("state-risk-list").innerHTML = stateRows.length
    ? stateRows.map(item => `<div class="state-risk-row"><span title="${escapeHTML(item.state)}">${escapeHTML(item.state)}</span><div class="progress-track"><div class="progress-fill" style="width:${item.average}%"></div></div><strong>${item.average}</strong></div>`).join("")
    : `<div class="attention-empty">No state-level data to compare.</div>`;
}

function getRecommendations(project, risk) {
  const recommendations = [];
  if (project.approvalDelayDays >= 30) recommendations.push("Assign an owner and review the approval queue, dependencies, and statutory timelines.");
  if (project.legalDisputes) recommendations.push("Escalate recorded disputes for legal review and maintain a case-wise resolution plan.");
  if (project.compensationPendingPct >= 25) recommendations.push("Reconcile pending compensation cases and coordinate disbursement follow-up with the responsible authority.");
  if (project.rrProgress < 60) recommendations.push("Review affected-family records and R&R commitments with the rehabilitation authority.");
  if (risk.landGapPct > 30) recommendations.push("Prioritize parcel-level verification and possession planning for the remaining land.");
  if (!recommendations.length) recommendations.push("Continue milestone monitoring and verify source records before changing project status.");
  return recommendations.slice(0, 4);
}

function openProjectDetail(projectId) {
  const project = projects.find(item => item.id === projectId);
  if (!project) {
    showToast("That project record could not be found.");
    return;
  }
  const risk = getRisk(project);
  const stageIndex = stages.indexOf(project.stage);
  const area = formatArea(project);
  const mainDrivers = [...risk.factors].sort((a, b) => b.points - a.points);
  const factorRows = mainDrivers.map(factor => `<div class="factor-row"><span>${factor.label}</span><div class="progress-track"><div class="progress-fill" style="width:${factor.points / 25 * 100}%"></div></div><strong>${Math.round(factor.points)} pts</strong></div>`).join("");
  const workflow = stages.map((stage, index) => {
    const status = index < stageIndex ? "done" : index === stageIndex ? "current" : "";
    return `<span class="workflow-step ${status}">${escapeHTML(stage)}</span>`;
  }).join("");
  const canAdvance = stageIndex >= 0 && stageIndex < stages.length - 1;
  const detailModal = document.getElementById("detail-modal");
  document.getElementById("detail-content").innerHTML = `
    <div class="modal-heading">
      <div><p class="eyebrow">${escapeHTML(project.id)} · ${escapeHTML(project.projectType)}</p><div class="detail-title-row"><div><h2 id="detail-title">${escapeHTML(project.name)}</h2><p>${escapeHTML(project.district)}, ${escapeHTML(project.state)}</p></div><span class="risk-pill ${risk.level.toLowerCase()}"><i></i>${risk.level} risk</span></div></div>
      <button class="close-button" type="button" data-close-detail aria-label="Close dialog">×</button>
    </div>
    <div class="score-overview"><div class="score-number ${risk.level.toLowerCase()}">${risk.score}</div><div class="score-copy"><strong>Delay-risk screening score · ${risk.level}</strong><p>Score-derived delay indicator: ${getProbability(project)}%. This is not a calibrated probability or a prediction from a trained model.</p></div></div>
    <div class="detail-grid">
      <div class="detail-stat"><span>Land acquired</span><strong>${formatNumber(area.acquired, 1)} / ${formatNumber(area.proposed, 1)} ha</strong></div>
      <div class="detail-stat"><span>Affected families</span><strong>${formatNumber(project.affectedFamilies)}</strong></div>
      <div class="detail-stat"><span>Displaced families</span><strong>${formatNumber(project.displacedFamilies)}</strong></div>
      <div class="detail-stat"><span>Compensation pending</span><strong>${formatNumber(project.compensationPendingPct)}%</strong></div>
      <div class="detail-stat"><span>Approval delay</span><strong>${formatNumber(project.approvalDelayDays)} days</strong></div>
      <div class="detail-stat"><span>Possession status</span><strong>${escapeHTML(project.possessionStatus || "Not recorded")}</strong></div>
    </div>
    <h3 class="detail-section-title">Current workflow stage</h3><div class="detail-workflow">${workflow}</div>
    <div class="workflow-actions"><span>Workflow changes are recorded in this browser demo only.</span><button class="button button-primary" type="button" data-advance-project="${escapeHTML(project.id)}" ${canAdvance ? "" : "disabled"}>${canAdvance ? `Advance to ${escapeHTML(stages[stageIndex + 1])}` : "Workflow complete"}</button></div>
    <h3 class="detail-section-title">Explainable risk contributors (weighted points)</h3><div class="factor-list">${factorRows}</div>
    <h3 class="detail-section-title">Suggested follow-up for administrator review</h3><ul class="recommendation-list">${getRecommendations(project, risk).map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>
    <div class="detail-note">Recommendations are rule-based prompts, not legal or administrative determinations. Verify project records and applicable law before action.</div>`;
  if (!detailModal.open) detailModal.showModal();
}

function advanceProject(projectId) {
  const project = projects.find(item => item.id === projectId);
  if (!project) {
    showToast("That project record could not be found.");
    return;
  }
  const stageIndex = stages.indexOf(project.stage);
  if (stageIndex < 0 || stageIndex >= stages.length - 1) {
    showToast("This project is already at the final workflow stage.");
    return;
  }
  project.stage = stages[stageIndex + 1];
  if (project.stage === "Possession" && project.possessionStatus === "Not started") {
    project.possessionStatus = "In progress";
  } else if (project.stage === "Closed") {
    project.possessionStatus = "Complete";
  }
  persistProjects();
  renderAll();
  openProjectDetail(projectId);
  showToast(`${project.name} moved to ${project.stage}.`);
}

function populateSelects() {
  const stateOptions = states.map(state => `<option value="${escapeHTML(state)}">${escapeHTML(state)}</option>`).join("");
  document.getElementById("state-filter").insertAdjacentHTML("beforeend", stateOptions);
  document.querySelector('#project-form select[name="state"]').insertAdjacentHTML("beforeend", stateOptions);
  document.getElementById("stage-filter").insertAdjacentHTML("beforeend", stages.map(stage => `<option value="${escapeHTML(stage)}">${escapeHTML(stage)}</option>`).join(""));
  document.querySelector('#project-form select[name="stage"]').innerHTML = stages.map(stage => `<option value="${escapeHTML(stage)}">${escapeHTML(stage)}</option>`).join("");
}

function openCreateProject() {
  document.getElementById("form-error").classList.add("hidden");
  document.getElementById("project-modal").showModal();
}

function createProject(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const landProposed = Number(data.get("landProposed"));
  const landAcquired = Number(data.get("landAcquired"));
  const pendingPct = Number(data.get("compensationPendingPct"));
  const rrProgress = Number(data.get("rrProgress"));
  if (!Number.isFinite(landProposed) || !Number.isFinite(landAcquired) || landAcquired > landProposed) {
    showFormError("Land acquired must be a valid number no greater than the proposed area.");
    return;
  }
  if ([pendingPct, rrProgress].some(value => !Number.isFinite(value) || value < 0 || value > 100)) {
    showFormError("Percentages must be between 0 and 100.");
    return;
  }
  const id = `LA-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
  const project = {
    id,
    name: String(data.get("name")).trim(),
    state: String(data.get("state")),
    district: String(data.get("district")).trim(),
    projectType: String(data.get("projectType")),
    stage: String(data.get("stage")),
    landProposed,
    landAcquired,
    affectedFamilies: Number(data.get("affectedFamilies")) || 0,
    displacedFamilies: 0,
    compensationAssessed: 0,
    compensationPaid: 0,
    compensationPendingPct: pendingPct,
    approvalDelayDays: Number(data.get("approvalDelayDays")) || 0,
    legalDisputes: data.get("legalDisputes") === "true",
    rrProgress,
    possessionStatus: landAcquired > 0 ? "Partial" : "Not started",
    lat: 10 + Math.random() * 24,
    lng: 69 + Math.random() * 27
  };
  if (!project.name || !project.district || !project.state) {
    showFormError("Complete the required project, State, and district fields.");
    return;
  }
  projects.unshift(project);
  persistProjects();
  form.reset();
  form.elements.landAcquired.value = "0";
  form.elements.affectedFamilies.value = "0";
  form.elements.compensationPendingPct.value = "0";
  form.elements.approvalDelayDays.value = "0";
  form.elements.rrProgress.value = "0";
  document.getElementById("project-modal").close();
  renderAll();
  setView("projects");
  showToast(`Project ${project.id} added to this browser's demo portfolio.`);
}

function showFormError(message) {
  const error = document.getElementById("form-error");
  error.textContent = message;
  error.classList.remove("hidden");
}

function handleGlobalSearch() {
  const value = document.getElementById("global-search").value.trim();
  if (!value) return;
  document.getElementById("project-search").value = value;
  setView("projects");
  renderProjects();
}

function renderAll() {
  renderOverview();
  renderProjects();
  renderAnalytics();
}

document.addEventListener("click", event => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    setView(viewButton.dataset.view);
    return;
  }
  if (event.target.closest("[data-open-project]")) {
    openCreateProject();
    return;
  }
  const detailButton = event.target.closest("[data-open-detail]");
  if (detailButton) {
    openProjectDetail(detailButton.dataset.openDetail);
    return;
  }
  const advanceButton = event.target.closest("[data-advance-project]");
  if (advanceButton) {
    advanceProject(advanceButton.dataset.advanceProject);
    return;
  }
  if (event.target.closest("[data-close-modal]")) document.getElementById("project-modal").close();
  if (event.target.closest("[data-close-detail]")) document.getElementById("detail-modal").close();
});

document.addEventListener("keydown", event => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches(".attention-row")) {
    event.preventDefault();
    openProjectDetail(event.target.dataset.openDetail);
  }
});

document.getElementById("project-form").addEventListener("submit", createProject);
document.getElementById("project-search").addEventListener("input", renderProjects);
document.getElementById("state-filter").addEventListener("change", renderProjects);
document.getElementById("risk-filter").addEventListener("change", renderProjects);
document.getElementById("stage-filter").addEventListener("change", renderProjects);
document.getElementById("map-risk-filter").addEventListener("change", event => renderMap(document.getElementById("full-map"), event.target.value));
document.getElementById("global-search").addEventListener("keydown", event => {
  if (event.key === "Enter") handleGlobalSearch();
});
document.getElementById("alerts-button").addEventListener("click", () => {
  setView("projects");
  document.getElementById("risk-filter").value = "High";
  renderProjects();
});
document.getElementById("clear-filters").addEventListener("click", () => {
  document.getElementById("project-search").value = "";
  document.getElementById("state-filter").value = "";
  document.getElementById("risk-filter").value = "";
  document.getElementById("stage-filter").value = "";
  renderProjects();
});

populateSelects();
renderAll();

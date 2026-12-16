import type { Geometry } from "geojson";

export type DecimalValue = string | number;

export interface User {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  state_code: string | null;
  district_code: string | null;
  department_code: string | null;
  role_codes: string[];
}

export interface Project {
  id: string;
  project_code: string;
  name: string;
  description: string | null;
  purpose: string | null;
  project_type: string;
  state_code: string;
  state_name: string;
  district_code: string;
  district_name: string;
  department_code: string | null;
  status: string;
  priority: string;
  land_proposed_ha: DecimalValue;
  estimated_budget: DecimalValue | null;
  start_date: string | null;
  target_completion_date: string | null;
  actual_completion_date: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Parcel {
  id: string;
  project_id: string;
  survey_number: string;
  village: string;
  area_ha: DecimalValue;
  geometry: Geometry | null;
  acquisition_status: string;
  notification_status: string;
  award_status: string;
  compensation_status: string;
  possession_status: string;
  legal_dispute: boolean;
  risk_score: number | null;
  created_at: string;
}

export interface ProjectInput {
  project_code: string;
  name: string;
  project_type: string;
  state_code: string;
  state_name: string;
  district_code: string;
  district_name: string;
  land_proposed_ha: number;
  description?: string;
  purpose?: string;
  department_code?: string;
  estimated_budget?: number;
  start_date?: string;
  target_completion_date?: string;
}

from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    full_name: str
    is_active: bool
    state_code: str | None
    district_code: str | None
    department_code: str | None
    role_codes: list[str]


class TokenRead(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class ProjectCreate(BaseModel):
    project_code: str = Field(min_length=3, max_length=40, pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]+$")
    name: str = Field(min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=10000)
    purpose: str | None = Field(default=None, max_length=10000)
    project_type: str = Field(min_length=2, max_length=80)
    state_code: str = Field(min_length=2, max_length=12)
    state_name: str = Field(min_length=2, max_length=100)
    district_code: str = Field(min_length=2, max_length=24)
    district_name: str = Field(min_length=2, max_length=100)
    department_code: str | None = Field(default=None, max_length=40)
    priority: str = Field(default="normal", pattern=r"^(low|normal|high|urgent)$")
    land_proposed_ha: Decimal = Field(gt=0, max_digits=14, decimal_places=3)
    estimated_budget: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    start_date: date | None = None
    target_completion_date: date | None = None

    @field_validator("project_code", "state_code", "district_code", "department_code", mode="before")
    @classmethod
    def normalize_codes(cls, value: Any) -> Any:
        return value.strip().upper() if isinstance(value, str) else value

    @field_validator("name", "project_type", "state_name", "district_name", mode="before")
    @classmethod
    def trim_text(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value

    @model_validator(mode="after")
    def validate_dates(self) -> "ProjectCreate":
        if self.start_date and self.target_completion_date and self.target_completion_date < self.start_date:
            raise ValueError("target_completion_date must be on or after start_date")
        return self


class ProjectRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    project_code: str
    name: str
    description: str | None
    purpose: str | None
    project_type: str
    state_code: str
    state_name: str
    district_code: str
    district_name: str
    department_code: str | None
    status: str
    priority: str
    land_proposed_ha: Decimal
    estimated_budget: Decimal | None
    start_date: date | None
    target_completion_date: date | None
    actual_completion_date: date | None
    created_by: UUID
    created_at: datetime
    updated_at: datetime


class ProjectTransition(BaseModel):
    to_status: str = Field(min_length=2, max_length=32, pattern=r"^[a-z][a-z0-9_]*$")
    comment: str | None = Field(default=None, max_length=4000)


class WorkflowEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    from_status: str | None
    to_status: str
    actor_id: UUID
    comment: str | None
    created_at: datetime


class ParcelCreate(BaseModel):
    survey_number: str = Field(min_length=1, max_length=80)
    village: str = Field(min_length=1, max_length=120)
    area_ha: Decimal = Field(gt=0, max_digits=14, decimal_places=3)
    geometry: dict[str, Any] | None = None
    acquisition_status: str = Field(default="proposed", pattern=r"^(proposed|notified|awarded|compensation_pending|acquired|disputed)$")
    legal_dispute: bool = False

    @field_validator("survey_number", "village", mode="before")
    @classmethod
    def trim_parcel_text(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value


class ParcelRead(BaseModel):
    id: UUID
    project_id: UUID
    survey_number: str
    village: str
    area_ha: Decimal
    geometry: dict[str, Any] | None
    acquisition_status: str
    notification_status: str
    award_status: str
    compensation_status: str
    possession_status: str
    legal_dispute: bool
    risk_score: int | None
    created_at: datetime

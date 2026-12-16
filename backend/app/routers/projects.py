from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.dependencies import CurrentUser, DbSession, can_access_project, require_permission, scope_projects
from app.models import Project, User, WorkflowEvent, WorkflowRule
from app.schemas import ProjectCreate, ProjectRead, ProjectTransition, WorkflowEventRead


router = APIRouter(prefix="/projects", tags=["projects"])


def ensure_create_scope(user: User, payload: ProjectCreate) -> None:
    role_codes = {role.code for role in user.roles}
    if role_codes.intersection({"system_admin", "central_admin"}):
        return
    if "state_admin" in role_codes and not user.state_code:
        raise HTTPException(status_code=403, detail="State scope is not assigned")
    if "district_officer" in role_codes and (not user.state_code or not user.district_code):
        raise HTTPException(status_code=403, detail="District scope is not assigned")
    if "department_officer" in role_codes and not user.department_code:
        raise HTTPException(status_code=403, detail="Department scope is not assigned")
    has_scope = bool(user.state_code or user.district_code or user.department_code)
    allowed = has_scope
    if user.state_code:
        allowed = allowed and user.state_code == payload.state_code
    if user.district_code:
        allowed = allowed and user.district_code == payload.district_code
    if user.department_code:
        allowed = allowed and user.department_code == payload.department_code
    if not allowed:
        raise HTTPException(status_code=403, detail="Project is outside your assigned jurisdiction")


@router.get("", response_model=list[ProjectRead])
def list_projects(
    db: DbSession,
    user: Annotated[User, Depends(require_permission("projects:read"))],
    state_code: str | None = Query(default=None, min_length=2, max_length=12),
    district_code: str | None = Query(default=None, min_length=2, max_length=24),
    project_status: str | None = Query(default=None, alias="status", max_length=32),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
) -> list[Project]:
    statement = scope_projects(select(Project).order_by(Project.created_at.desc()), user)
    if state_code:
        statement = statement.where(Project.state_code == state_code.strip().upper())
    if district_code:
        statement = statement.where(Project.district_code == district_code.strip().upper())
    if project_status:
        statement = statement.where(Project.status == project_status.strip().lower())
    return list(db.scalars(statement.offset(offset).limit(limit)).all())


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: DbSession,
    user: Annotated[User, Depends(require_permission("projects:write"))],
) -> Project:
    ensure_create_scope(user, payload)
    project = Project(**payload.model_dump(), created_by=user.id)
    db.add(project)
    try:
        db.flush()
        db.add(WorkflowEvent(
            project_id=project.id,
            from_status=None,
            to_status=project.status,
            actor_id=user.id,
            comment="Project record created",
        ))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Project code already exists") from None
    db.refresh(project)
    return project


@router.get("/{project_id}", response_model=ProjectRead)
def get_project(
    project_id: UUID,
    db: DbSession,
    user: Annotated[User, Depends(require_permission("projects:read"))],
) -> Project:
    statement = scope_projects(select(Project).where(Project.id == project_id), user)
    project = db.scalar(statement)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.post("/{project_id}/transitions", response_model=ProjectRead)
def transition_project(
    project_id: UUID,
    payload: ProjectTransition,
    db: DbSession,
    user: Annotated[User, Depends(require_permission("workflows:transition"))],
) -> Project:
    project = can_access_project(db, user, project_id, lock=True)
    rules = db.scalars(
        select(WorkflowRule).where(
            WorkflowRule.enabled.is_(True),
            WorkflowRule.from_status == project.status,
            WorkflowRule.to_status == payload.to_status,
            WorkflowRule.state_code.is_(None) | (WorkflowRule.state_code == project.state_code),
            WorkflowRule.project_type.is_(None) | (WorkflowRule.project_type == project.project_type),
        )
    ).all()
    if not rules:
        raise HTTPException(status_code=409, detail="No enabled workflow rule permits this transition")
    if any(rule.requires_comment for rule in rules) and not (payload.comment and payload.comment.strip()):
        raise HTTPException(status_code=422, detail="A comment is required for this transition")
    previous_status = project.status
    project.status = payload.to_status
    db.add(WorkflowEvent(
        project_id=project.id,
        from_status=previous_status,
        to_status=payload.to_status,
        actor_id=user.id,
        comment=payload.comment.strip() if payload.comment else None,
    ))
    db.commit()
    db.refresh(project)
    return project


@router.get("/{project_id}/workflow", response_model=list[WorkflowEventRead])
def get_workflow_history(
    project_id: UUID,
    db: DbSession,
    user: Annotated[User, Depends(require_permission("projects:read"))],
) -> list[WorkflowEvent]:
    project = can_access_project(db, user, project_id)
    return list(db.scalars(
        select(WorkflowEvent)
        .where(WorkflowEvent.project_id == project.id)
        .order_by(WorkflowEvent.created_at.asc())
    ).all())

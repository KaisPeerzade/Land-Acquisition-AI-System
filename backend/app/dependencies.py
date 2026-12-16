from collections.abc import Callable
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import Select, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Project, User
from app.security import JWTError, decode_access_token


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")
DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    db: DbSession,
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired access token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        user_id = decode_access_token(token)
    except (JWTError, ValueError):
        raise unauthorized from None
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise unauthorized
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_permission(permission_code: str) -> Callable:
    def dependency(user: CurrentUser) -> User:
        if not any(permission.code == permission_code for role in user.roles for permission in role.permissions):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Permission denied")
        return user

    return dependency


def scope_projects(statement: Select, user: User) -> Select:
    role_codes = {role.code for role in user.roles}
    if role_codes.intersection({"system_admin", "central_admin"}):
        return statement

    if "state_admin" in role_codes and not user.state_code:
        raise HTTPException(status_code=403, detail="State scope is not assigned")
    if "district_officer" in role_codes and (not user.state_code or not user.district_code):
        raise HTTPException(status_code=403, detail="District scope is not assigned")
    if "department_officer" in role_codes and not user.department_code:
        raise HTTPException(status_code=403, detail="Department scope is not assigned")

    if user.state_code:
        statement = statement.where(Project.state_code == user.state_code)
    if user.district_code:
        statement = statement.where(Project.district_code == user.district_code)
    if user.department_code:
        statement = statement.where(Project.department_code == user.department_code)
    if not (user.state_code or user.district_code or user.department_code):
        raise HTTPException(status_code=403, detail="No project jurisdiction is assigned")
    return statement


def can_access_project(db: Session, user: User, project_id: UUID, *, lock: bool = False) -> Project:
    statement = scope_projects(select(Project).where(Project.id == project_id), user)
    if lock:
        statement = statement.with_for_update()
    project = db.scalar(statement)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project

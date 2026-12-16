from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func, select

from app.dependencies import CurrentUser, DbSession
from app.models import User
from app.schemas import TokenRead, UserRead
from app.security import create_access_token, verify_password


router = APIRouter(prefix="/auth", tags=["authentication"])


def serialize_user(user: User) -> UserRead:
    return UserRead(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        is_active=user.is_active,
        state_code=user.state_code,
        district_code=user.district_code,
        department_code=user.department_code,
        role_codes=sorted(role.code for role in user.roles),
    )


@router.post("/token", response_model=TokenRead)
def issue_token(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: DbSession,
) -> TokenRead:
    user = db.scalar(select(User).where(func.lower(User.email) == form.username.lower()))
    if user is None or not verify_password(form.password, user.password_hash) or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token, expires_in = create_access_token(user.id)
    return TokenRead(access_token=token, expires_in=expires_in)


@router.get("/me", response_model=UserRead)
def get_profile(user: CurrentUser) -> UserRead:
    return serialize_user(user)

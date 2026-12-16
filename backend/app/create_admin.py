from getpass import getpass

from sqlalchemy import select

from app.db import SessionLocal
from app.models import Role, User
from app.security import hash_password


def main() -> None:
    email = input("Administrator email: ").strip().lower()
    full_name = input("Administrator full name: ").strip()
    password = getpass("Password (minimum 14 characters): ")
    confirmation = getpass("Confirm password: ")
    if len(password) < 14:
        raise SystemExit("Password must contain at least 14 characters.")
    if password != confirmation:
        raise SystemExit("Passwords do not match.")

    with SessionLocal.begin() as db:
        if db.scalar(select(User).where(User.email == email)):
            raise SystemExit("A user with that email already exists.")
        role = db.scalar(select(Role).where(Role.code == "system_admin"))
        if role is None:
            raise SystemExit("Run `python -m app.seed_rbac` before creating an administrator.")
        db.add(User(
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            is_active=True,
            roles=[role],
        ))
    print("Administrator account created.")


if __name__ == "__main__":
    main()

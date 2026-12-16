from sqlalchemy import select

from app.db import SessionLocal
from app.models import Permission, Role, WorkflowRule


ROLE_PERMISSIONS = {
    "system_admin": {"projects:read", "projects:write", "parcels:read", "parcels:write", "workflows:transition"},
    "central_admin": {"projects:read", "projects:write", "parcels:read", "parcels:write", "workflows:transition"},
    "state_admin": {"projects:read", "projects:write", "parcels:read", "parcels:write", "workflows:transition"},
    "district_officer": {"projects:read", "projects:write", "parcels:read", "parcels:write", "workflows:transition"},
    "department_officer": {"projects:read", "projects:write", "parcels:read", "parcels:write", "workflows:transition"},
    "finance_officer": {"projects:read", "parcels:read"},
    "legal_officer": {"projects:read", "parcels:read"},
    "field_surveyor": {"projects:read", "parcels:read", "parcels:write"},
}
PERMISSIONS = {
    "projects:read": "Read projects within the assigned jurisdiction",
    "projects:write": "Create projects within the assigned jurisdiction",
    "parcels:read": "Read parcel records within the assigned jurisdiction",
    "parcels:write": "Create parcel records within the assigned jurisdiction",
    "workflows:transition": "Request project workflow transitions",
}
DEFAULT_WORKFLOW = [
    ("proposal", "scrutiny"),
    ("scrutiny", "approval"),
    ("approval", "notification"),
    ("notification", "survey"),
    ("survey", "award"),
    ("award", "compensation"),
    ("compensation", "possession"),
    ("possession", "rr"),
    ("rr", "closed"),
]


def main() -> None:
    with SessionLocal.begin() as db:
        permissions: dict[str, Permission] = {}
        for code, description in PERMISSIONS.items():
            permission = db.scalar(select(Permission).where(Permission.code == code))
            if permission is None:
                permission = Permission(code=code, description=description)
                db.add(permission)
            permissions[code] = permission
        db.flush()

        for code, permission_codes in ROLE_PERMISSIONS.items():
            role = db.scalar(select(Role).where(Role.code == code))
            if role is None:
                role = Role(code=code, name=code.replace("_", " ").title())
                db.add(role)
            role.permissions = [permissions[name] for name in sorted(permission_codes)]

        for from_status, to_status in DEFAULT_WORKFLOW:
            rule = db.scalar(select(WorkflowRule).where(
                WorkflowRule.state_code.is_(None),
                WorkflowRule.project_type.is_(None),
                WorkflowRule.from_status == from_status,
                WorkflowRule.to_status == to_status,
            ))
            if rule is None:
                db.add(WorkflowRule(
                    from_status=from_status,
                    to_status=to_status,
                    requires_comment=False,
                    enabled=True,
                ))
    print("RBAC roles, permissions, and generic workflow rules are ready.")


if __name__ == "__main__":
    main()

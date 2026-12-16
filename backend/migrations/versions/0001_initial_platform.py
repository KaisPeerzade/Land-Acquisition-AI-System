"""Create initial project, parcel, identity, and workflow tables.

Revision ID: 0001_initial_platform
"""

from alembic import op
import geoalchemy2
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "0001_initial_platform"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")

    op.create_table(
        "roles",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("code", sa.String(length=60), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
    )
    op.create_index("ix_roles_code", "roles", ["code"], unique=False)

    op.create_table(
        "permissions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("code", sa.String(length=100), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
    )
    op.create_index("ix_permissions_code", "permissions", ["code"], unique=False)

    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("password_hash", sa.String(length=512), nullable=False),
        sa.Column("full_name", sa.String(length=160), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("state_code", sa.String(length=12), nullable=True),
        sa.Column("district_code", sa.String(length=24), nullable=True),
        sa.Column("department_code", sa.String(length=40), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=False)
    op.create_index("ix_users_state_code", "users", ["state_code"], unique=False)
    op.create_index("ix_users_district_code", "users", ["district_code"], unique=False)
    op.create_index("ix_users_department_code", "users", ["department_code"], unique=False)

    op.create_table(
        "user_roles",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("role_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(["role_id"], ["roles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "role_id"),
    )
    op.create_table(
        "role_permissions",
        sa.Column("role_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("permission_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(["permission_id"], ["permissions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["role_id"], ["roles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("role_id", "permission_id"),
    )

    op.create_table(
        "projects",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("project_code", sa.String(length=40), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("purpose", sa.Text(), nullable=True),
        sa.Column("project_type", sa.String(length=80), nullable=False),
        sa.Column("state_code", sa.String(length=12), nullable=False),
        sa.Column("state_name", sa.String(length=100), nullable=False),
        sa.Column("district_code", sa.String(length=24), nullable=False),
        sa.Column("district_name", sa.String(length=100), nullable=False),
        sa.Column("department_code", sa.String(length=40), nullable=True),
        sa.Column("status", sa.String(length=32), server_default="proposal", nullable=False),
        sa.Column("priority", sa.String(length=24), server_default="normal", nullable=False),
        sa.Column("land_proposed_ha", sa.Numeric(14, 3), nullable=False),
        sa.Column("estimated_budget", sa.Numeric(18, 2), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("target_completion_date", sa.Date(), nullable=True),
        sa.Column("actual_completion_date", sa.Date(), nullable=True),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("land_proposed_ha > 0", name="ck_projects_land_proposed_positive"),
        sa.CheckConstraint("estimated_budget IS NULL OR estimated_budget >= 0", name="ck_projects_budget_nonnegative"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_code"),
    )
    for column in ("project_code", "project_type", "state_code", "district_code", "department_code", "status", "created_by"):
        op.create_index(f"ix_projects_{column}", "projects", [column], unique=False)
    op.create_index("ix_projects_scope_status", "projects", ["state_code", "district_code", "status"], unique=False)

    op.create_table(
        "parcels",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("project_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("survey_number", sa.String(length=80), nullable=False),
        sa.Column("village", sa.String(length=120), nullable=False),
        sa.Column("area_ha", sa.Numeric(14, 3), nullable=False),
        sa.Column("geometry", geoalchemy2.types.Geometry(geometry_type="MULTIPOLYGON", srid=4326, spatial_index=False), nullable=True),
        sa.Column("acquisition_status", sa.String(length=32), server_default="proposed", nullable=False),
        sa.Column("notification_status", sa.String(length=32), server_default="pending", nullable=False),
        sa.Column("award_status", sa.String(length=32), server_default="pending", nullable=False),
        sa.Column("compensation_status", sa.String(length=32), server_default="pending", nullable=False),
        sa.Column("possession_status", sa.String(length=32), server_default="pending", nullable=False),
        sa.Column("legal_dispute", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("risk_score", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("area_ha > 0", name="ck_parcels_area_positive"),
        sa.CheckConstraint("risk_score IS NULL OR (risk_score >= 0 AND risk_score <= 100)", name="ck_parcels_risk_range"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "survey_number", name="uq_parcels_project_survey"),
    )
    op.create_index("ix_parcels_project_id", "parcels", ["project_id"], unique=False)
    op.create_index("ix_parcels_acquisition_status", "parcels", ["acquisition_status"], unique=False)
    op.create_index("ix_parcels_project_status", "parcels", ["project_id", "acquisition_status"], unique=False)
    op.create_index("idx_parcels_geometry", "parcels", ["geometry"], unique=False, postgresql_using="gist")

    op.create_table(
        "workflow_rules",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("state_code", sa.String(length=12), nullable=True),
        sa.Column("project_type", sa.String(length=80), nullable=True),
        sa.Column("from_status", sa.String(length=32), nullable=False),
        sa.Column("to_status", sa.String(length=32), nullable=False),
        sa.Column("requires_comment", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("enabled", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_workflow_rules_lookup", "workflow_rules", ["state_code", "project_type", "from_status", "enabled"], unique=False)

    op.create_table(
        "workflow_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("project_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("from_status", sa.String(length=32), nullable=True),
        sa.Column("to_status", sa.String(length=32), nullable=False),
        sa.Column("actor_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("comment", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_workflow_events_project_id", "workflow_events", ["project_id"], unique=False)
    op.create_index("ix_workflow_events_actor_id", "workflow_events", ["actor_id"], unique=False)
    op.create_index("ix_workflow_events_project_created", "workflow_events", ["project_id", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_workflow_events_project_created", table_name="workflow_events")
    op.drop_index("ix_workflow_events_actor_id", table_name="workflow_events")
    op.drop_index("ix_workflow_events_project_id", table_name="workflow_events")
    op.drop_table("workflow_events")
    op.drop_index("ix_workflow_rules_lookup", table_name="workflow_rules")
    op.drop_table("workflow_rules")
    op.drop_index("idx_parcels_geometry", table_name="parcels")
    op.drop_index("ix_parcels_project_status", table_name="parcels")
    op.drop_index("ix_parcels_acquisition_status", table_name="parcels")
    op.drop_index("ix_parcels_project_id", table_name="parcels")
    op.drop_table("parcels")
    op.drop_index("ix_projects_scope_status", table_name="projects")
    for column in ("created_by", "status", "department_code", "district_code", "state_code", "project_type", "project_code"):
        op.drop_index(f"ix_projects_{column}", table_name="projects")
    op.drop_table("projects")
    op.drop_table("role_permissions")
    op.drop_table("user_roles")
    for column in ("department_code", "district_code", "state_code", "email"):
        op.drop_index(f"ix_users_{column}", table_name="users")
    op.drop_table("users")
    op.drop_index("ix_permissions_code", table_name="permissions")
    op.drop_table("permissions")
    op.drop_index("ix_roles_code", table_name="roles")
    op.drop_table("roles")

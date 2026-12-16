import json
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from geoalchemy2.shape import from_shape
from shapely import get_num_coordinates
from shapely.geometry import MultiPolygon, shape
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.dependencies import CurrentUser, DbSession, can_access_project, require_permission, scope_projects
from app.models import Parcel, Project, User
from app.schemas import ParcelCreate, ParcelRead


router = APIRouter(prefix="/parcels", tags=["parcels"])


def parcel_response(parcel: Parcel, geometry_text: str | None) -> ParcelRead:
    return ParcelRead(
        id=parcel.id,
        project_id=parcel.project_id,
        survey_number=parcel.survey_number,
        village=parcel.village,
        area_ha=parcel.area_ha,
        geometry=json.loads(geometry_text) if geometry_text else None,
        acquisition_status=parcel.acquisition_status,
        notification_status=parcel.notification_status,
        award_status=parcel.award_status,
        compensation_status=parcel.compensation_status,
        possession_status=parcel.possession_status,
        legal_dispute=parcel.legal_dispute,
        risk_score=parcel.risk_score,
        created_at=parcel.created_at,
    )


def parse_geometry(geojson: dict | None):
    if geojson is None:
        return None
    try:
        geometry = shape(geojson)
    except (TypeError, ValueError, KeyError):
        raise HTTPException(status_code=422, detail="Invalid GeoJSON geometry") from None
    if get_num_coordinates(geometry) > 10000:
        raise HTTPException(status_code=413, detail="Parcel geometry exceeds the 10,000-vertex limit")
    if geometry.geom_type not in {"Polygon", "MultiPolygon"} or geometry.is_empty or not geometry.is_valid:
        raise HTTPException(status_code=422, detail="Parcel geometry must be a valid Polygon or MultiPolygon")
    west, south, east, north = geometry.bounds
    if west < -180 or east > 180 or south < -90 or north > 90:
        raise HTTPException(status_code=422, detail="Geometry coordinates must use longitude/latitude in EPSG:4326")
    multipolygon = geometry if geometry.geom_type == "MultiPolygon" else MultiPolygon([geometry])
    return from_shape(multipolygon, srid=4326)


@router.get("", response_model=list[ParcelRead])
def list_parcels(
    db: DbSession,
    user: Annotated[User, Depends(require_permission("parcels:read"))],
    project_id: UUID | None = None,
    acquisition_status: str | None = Query(default=None, max_length=32),
) -> list[ParcelRead]:
    scoped_projects = scope_projects(select(Project.id), user).subquery()
    statement = select(Parcel, func.ST_AsGeoJSON(Parcel.geometry)).where(
        Parcel.project_id.in_(select(scoped_projects.c.id))
    )
    if project_id:
        statement = statement.where(Parcel.project_id == project_id)
    if acquisition_status:
        statement = statement.where(Parcel.acquisition_status == acquisition_status.strip().lower())
    rows = db.execute(statement.order_by(Parcel.created_at.desc()).limit(500)).all()
    return [parcel_response(parcel, geometry_text) for parcel, geometry_text in rows]


@router.post("", response_model=ParcelRead, status_code=status.HTTP_201_CREATED)
def create_parcel(
    payload: ParcelCreate,
    project_id: UUID,
    db: DbSession,
    user: Annotated[User, Depends(require_permission("parcels:write"))],
) -> ParcelRead:
    can_access_project(db, user, project_id)
    parcel = Parcel(
        project_id=project_id,
        survey_number=payload.survey_number.strip(),
        village=payload.village.strip(),
        area_ha=payload.area_ha,
        geometry=parse_geometry(payload.geometry),
        acquisition_status=payload.acquisition_status,
        legal_dispute=payload.legal_dispute,
    )
    db.add(parcel)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Survey number already exists in this project") from None
    db.refresh(parcel)
    geometry_text = db.scalar(
        select(func.ST_AsGeoJSON(Parcel.geometry)).where(Parcel.id == parcel.id)
    )
    return parcel_response(parcel, geometry_text)

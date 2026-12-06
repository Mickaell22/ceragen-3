"""Personal médico. Solo un admin escribe (trigger admin_only en la base);
cualquiera con sesión lee, porque agendar citas lo necesita."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import text

from app.auth import Auth
from app.db.session import Db
from app.patients import Created, PersonIn, PersonOut, update_person, upsert_person

router = APIRouter(prefix="/medical-staff", tags=["medical-staff"])


class StaffIn(BaseModel):
    person: PersonIn
    medical_staff_type_id: int = Field(gt=0)
    user_id: int | None = Field(default=None, gt=0)  # None: no entra al sistema
    license_number: str | None = Field(default=None, min_length=1, max_length=30, pattern=r"\S")


class StaffUpdate(StaffIn):
    is_active: bool = True


class StaffRow(BaseModel):
    id: int
    full_name: str
    identification: str
    type_name: str
    username: str | None
    license_number: str | None
    is_active: bool


class StaffOut(BaseModel):
    id: int
    person: PersonOut
    medical_staff_type_id: int
    user_id: int | None
    license_number: str | None
    is_active: bool


STAFF_FIELDS = {"medical_staff_type_id", "user_id", "license_number"}


@router.get("")
def list_staff(
    _: Auth,
    db: Db,
    q: Annotated[str, Query(max_length=100)] = "",
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[StaffRow]:
    rows = db.execute(
        text("""
            SELECT id, full_name, identification, type_name, username, license_number, is_active
            FROM clinic.medical_staff_list
            WHERE :q = '' OR identification ILIKE :like OR full_name ILIKE :like
               OR (first_name || ' ' || last_name) ILIKE :like
            ORDER BY is_active DESC, lower(last_name), lower(first_name)
            LIMIT :limit
        """),
        {"q": q.strip(), "like": f"%{q.strip()}%", "limit": limit},
    ).mappings()
    return [StaffRow(**r) for r in rows]


@router.get("/{staff_id}")
def get_staff(staff_id: int, _: Auth, db: Db) -> StaffOut:
    row = (
        db.execute(
            text(
                "SELECT s.*, to_jsonb(pe) AS person FROM clinic.medical_staff s "
                "JOIN core.person pe ON pe.id = s.person_id WHERE s.id = :id"
            ),
            {"id": staff_id},
        )
        .mappings()
        .one_or_none()
    )
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El miembro del personal no existe")
    return StaffOut(**row)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_staff(body: StaffIn, _: Auth, db: Db) -> Created:
    person_id = upsert_person(db, body.person)
    staff_id = db.execute(
        text(
            "INSERT INTO clinic.medical_staff (person_id, medical_staff_type_id, user_id, license_number) "
            "VALUES (:person_id, :medical_staff_type_id, :user_id, :license_number) RETURNING id"
        ),
        {"person_id": person_id, **body.model_dump(include=STAFF_FIELDS)},
    ).scalar_one()
    return Created(id=staff_id)


@router.put("/{staff_id}", status_code=status.HTTP_204_NO_CONTENT)
def update_staff(staff_id: int, body: StaffUpdate, _: Auth, db: Db) -> None:
    person_id = db.execute(
        text(
            "UPDATE clinic.medical_staff SET medical_staff_type_id = :medical_staff_type_id, "
            "user_id = :user_id, license_number = :license_number, is_active = :is_active "
            "WHERE id = :id RETURNING person_id"
        ),
        {"id": staff_id, **body.model_dump(include={*STAFF_FIELDS, "is_active"})},
    ).scalar_one_or_none()
    if person_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El miembro del personal no existe")
    update_person(db, person_id, body.person)

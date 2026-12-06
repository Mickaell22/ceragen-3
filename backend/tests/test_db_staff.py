"""Personal médico en la base: solo admin escribe, todos leen, persona y usuario únicos."""

import pytest
from conftest import denied, make_cedula
from psycopg import errors
from test_db_catalogs import as_app, user_with_role


def make_person(db, seed):
    """Preparación como superusuario: salta el guard de la pantalla de pacientes (no es lo que se prueba)."""
    db.execute("RESET ROLE")
    db.execute("SET LOCAL session_replication_role = replica")
    (person,) = db.execute(
        "INSERT INTO core.person (identification_type, identification, first_name, last_name) "
        "VALUES ('cedula', %s, 'Carla', 'Mendoza') RETURNING id",
        (make_cedula(seed),),
    ).fetchone()
    db.execute("SET LOCAL session_replication_role = origin")
    return person


def physio(db):
    return db.execute("SELECT id FROM clinic.medical_staff_type WHERE name = 'Fisioterapeuta'").fetchone()[0]


def test_only_admin_writes_and_everyone_reads(db):
    person = make_person(db, 4242)
    staff_user = user_with_role(db, admin=False)
    admin = user_with_role(db, admin=True)
    kind = physio(db)

    as_app(db, staff_user)
    assert denied(
        db,
        "INSERT INTO clinic.medical_staff (person_id, medical_staff_type_id) VALUES (%s, %s)",
        (person, kind),
    )

    as_app(db, admin)
    (staff,) = db.execute(
        "INSERT INTO clinic.medical_staff (person_id, medical_staff_type_id, user_id) "
        "VALUES (%s, %s, %s) RETURNING id",
        (person, kind, staff_user),
    ).fetchone()

    as_app(db, staff_user)
    assert db.execute("SELECT user_id FROM clinic.medical_staff WHERE id = %s", (staff,)).fetchone() == (
        staff_user,
    )
    assert denied(db, "UPDATE clinic.medical_staff SET is_active = false WHERE id = %s", (staff,))
    assert denied(db, "DELETE FROM clinic.medical_staff WHERE id = %s", (staff,))


def test_a_user_belongs_to_one_staff_member(db):
    admin = user_with_role(db, admin=True)
    first, second = make_person(db, 4343), make_person(db, 4444)
    kind = physio(db)
    as_app(db, admin)
    insert = (
        "INSERT INTO clinic.medical_staff (person_id, medical_staff_type_id, user_id) VALUES (%s, %s, %s)"
    )
    db.execute(insert, (first, kind, admin))
    with pytest.raises(errors.UniqueViolation), db.transaction():
        db.execute(insert, (second, kind, admin))

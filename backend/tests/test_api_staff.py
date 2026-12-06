"""Personal médico por la API: el admin da de alta y edita; los demás leen y reciben 403 al escribir."""

import os
import uuid

import psycopg
import pytest
from conftest import make_cedula
from test_api_patients import logged_in, person


@pytest.fixture
def cleanup(make_api_user):
    """Borra personal y personas creados por los usuarios del test, antes que a los usuarios."""
    created_by: list[int] = []
    yield created_by
    with psycopg.connect(os.environ["DATABASE_ADMIN_URL"], autocommit=True) as conn:
        conn.execute("SET session_replication_role = replica")
        conn.execute("DELETE FROM clinic.medical_staff WHERE created_by = ANY(%s)", (created_by,))
        conn.execute("DELETE FROM core.person WHERE created_by = ANY(%s)", (created_by,))
        conn.execute(
            "DELETE FROM audit.event WHERE table_name IN ('core.person', 'clinic.medical_staff') "
            "AND user_id = ANY(%s)",
            (created_by,),
        )


def staff_type(client, name="Fisioterapeuta"):
    return next(t["id"] for t in client.get("/catalogs/staff-types").json() if t["name"] == name)


def test_admin_manages_staff_and_others_only_read(make_api_user, cleanup):
    seed = uuid.uuid4().int % 900_000 + 50_000
    admin_user, therapist_user = make_api_user(admin=True), make_api_user()
    cleanup.append(admin_user["id"])
    admin = logged_in(admin_user)

    body = {
        "person": person(make_cedula(seed)),
        "medical_staff_type_id": staff_type(admin),
        "license_number": "MSP-1",
    }
    res = admin.post("/medical-staff", json=body)
    assert res.status_code == 201, res.text
    staff_id = res.json()["id"]

    # Vincula el usuario, cambia de tipo y de teléfono; la identificación no se toca.
    body |= {"user_id": therapist_user["id"], "medical_staff_type_id": staff_type(admin, "Psicólogo")}
    body["person"]["phone"] = "0991234567"
    assert admin.put(f"/medical-staff/{staff_id}", json=body).status_code == 204
    got = admin.get(f"/medical-staff/{staff_id}").json()
    assert (got["user_id"], got["person"]["phone"], got["license_number"]) == (
        therapist_user["id"],
        "0991234567",
        "MSP-1",
    )

    therapist = logged_in(therapist_user)
    rows = therapist.get("/medical-staff", params={"q": make_cedula(seed)}).json()
    assert [(r["id"], r["type_name"], r["username"]) for r in rows] == [
        (staff_id, "Psicólogo", therapist_user["username"])
    ]
    assert therapist.put(f"/medical-staff/{staff_id}", json=body).status_code == 403

    # El mismo usuario no puede quedar vinculado a otra persona.
    other = {"person": person(make_cedula(seed + 1)), "medical_staff_type_id": staff_type(admin)}
    res = admin.post("/medical-staff", json=other | {"user_id": therapist_user["id"]})
    assert res.status_code == 409
    assert res.json() == {"detail": "Ese usuario ya está vinculado a otro miembro del personal"}

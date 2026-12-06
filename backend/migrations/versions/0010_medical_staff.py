"""Personal médico: tipos (catálogo) y miembros del personal.

Un miembro del personal es una persona de core.person con su tipo y, si entra
al sistema, su usuario. El vínculo con el usuario es lo que permitirá a las
citas saber qué terapeuta es quien tiene la sesión abierta.
Solo un administrador da de alta o edita personal (trigger admin_only, igual
que los catálogos); cualquiera con sesión lo lee, porque agendar lo necesita.

Revision ID: 0010
Revises: 0009
"""

from alembic import op

from migrations.conventions import AUDIT_COLUMNS, catalog_table, standard_triggers

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(catalog_table("clinic.medical_staff_type"))
    op.execute(f"""
        CREATE TABLE clinic.medical_staff (
            id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            person_id             bigint NOT NULL UNIQUE REFERENCES core.person,
            medical_staff_type_id bigint NOT NULL REFERENCES clinic.medical_staff_type,
            user_id               bigint UNIQUE REFERENCES security.user,
            license_number        text CHECK (length(btrim(license_number)) BETWEEN 1 AND 30),
            {AUDIT_COLUMNS}
        );
        CREATE INDEX ON clinic.medical_staff (medical_staff_type_id);
        CREATE TRIGGER admin_only BEFORE INSERT OR UPDATE OR DELETE ON clinic.medical_staff
            FOR EACH STATEMENT EXECUTE FUNCTION core.fn_admin_only();
        {standard_triggers("clinic.medical_staff")}
        GRANT SELECT, INSERT, UPDATE ON clinic.medical_staff TO ceragen_app;

        -- Listado con nombre, tipo y usuario. La API no puede leer security.user
        -- (solo la toca por funciones): la vista corre con los permisos de su dueño
        -- y expone únicamente el username del personal vinculado.
        CREATE VIEW clinic.medical_staff_list AS
        SELECT s.id, pe.last_name || ' ' || pe.first_name AS full_name, pe.first_name, pe.last_name,
               pe.identification, t.name AS type_name, u.username, s.license_number, s.is_active
        FROM clinic.medical_staff s
        JOIN core.person pe ON pe.id = s.person_id
        JOIN clinic.medical_staff_type t ON t.id = s.medical_staff_type_id
        LEFT JOIN security.user u ON u.id = s.user_id;
        GRANT SELECT ON clinic.medical_staff_list TO ceragen_app;

        INSERT INTO clinic.medical_staff_type (name) VALUES
            ('Fisioterapeuta'), ('Terapeuta ocupacional'), ('Terapeuta de lenguaje'), ('Psicólogo');

        INSERT INTO security.menu (module_id, name, path, icon, sort_order)
        SELECT id, 'Tipos de personal', '/catalogs/staff-types', 'id-badge', 9
        FROM security.module WHERE name = 'Catálogos';
        -- Sin menu_role: solo el admin lo ve (y solo el admin puede escribir).
        INSERT INTO security.menu (module_id, name, path, icon, sort_order)
        SELECT id, 'Personal médico', '/medical-staff', 'stethoscope', 2
        FROM security.module WHERE name = 'Administración';
    """)


def downgrade() -> None:
    op.execute("""
        DELETE FROM security.menu WHERE path IN ('/catalogs/staff-types', '/medical-staff');
        DROP VIEW clinic.medical_staff_list;
        DROP TABLE clinic.medical_staff, clinic.medical_staff_type;
        DELETE FROM audit.event WHERE table_name IN ('clinic.medical_staff', 'clinic.medical_staff_type');
    """)

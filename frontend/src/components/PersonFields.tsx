import { Grid, MenuItem, TextField } from '@mui/material';
import { ApiError } from '../api';
import type { CatalogItem } from '../catalogs';
import type { Person } from '../patients';

/** Catálogos que usa el formulario de persona. */
export type PersonOptions = { genders: CatalogItem[]; maritalStatuses: CatalogItem[] };

export const errorText = (err: unknown) => (err instanceof ApiError ? err.message : 'Error inesperado, intenta de nuevo');
export const active = (items: CatalogItem[], keep: (number | null)[] = []) =>
  items.filter((i) => i.is_active || keep.includes(i.id));

/** Campo de texto opcional del formulario: vacío -> null (la API distingue "sin dato"). */
export const opt = (form: FormData, name: string) => {
  const value = String(form.get(name) ?? '').trim();
  return value === '' ? null : value;
};
export const optId = (form: FormData, name: string) => {
  const value = opt(form, name);
  return value === null ? null : Number(value);
};

/** Lee los campos de persona de un formulario (prefijo `p.`). */
export const readPerson = (form: FormData): Person => ({
  identification_type: String(form.get('p.identification_type')) as Person['identification_type'],
  identification: String(form.get('p.identification')).trim(),
  first_name: String(form.get('p.first_name')).trim(),
  last_name: String(form.get('p.last_name')).trim(),
  birth_date: opt(form, 'p.birth_date'),
  gender_id: optId(form, 'p.gender_id'),
  marital_status_id: optId(form, 'p.marital_status_id'),
  email: opt(form, 'p.email'),
  phone: opt(form, 'p.phone'),
  address: opt(form, 'p.address'),
});

/** Datos de identidad, compartidos por el paciente y el cliente. La identificación no se edita. */
const PersonFields = ({ person, options, full }: { person?: Person; options: PersonOptions; full: boolean }) => {
  const editing = Boolean(person);
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, sm: 4 }}>
        <TextField
          name="p.identification_type"
          label="Tipo"
          select
          fullWidth
          defaultValue={person?.identification_type ?? 'cedula'}
          disabled={editing}
        >
          <MenuItem value="cedula">Cédula</MenuItem>
          <MenuItem value="ruc">RUC</MenuItem>
          <MenuItem value="passport">Pasaporte</MenuItem>
        </TextField>
      </Grid>
      <Grid size={{ xs: 12, sm: 8 }}>
        <TextField
          name="p.identification"
          label="Identificación"
          required
          fullWidth
          defaultValue={person?.identification}
          disabled={editing}
          slotProps={{ htmlInput: { minLength: 5, maxLength: 20 } }}
          helperText={editing ? 'No se puede cambiar' : 'La cédula se valida con su dígito verificador'}
        />
        {/* Un campo disabled no viaja en el formulario: se reenvía oculto. */}
        {editing && (
          <>
            <input type="hidden" name="p.identification_type" value={person?.identification_type} />
            <input type="hidden" name="p.identification" value={person?.identification} />
          </>
        )}
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <TextField name="p.first_name" label="Nombres" required fullWidth defaultValue={person?.first_name} />
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <TextField name="p.last_name" label="Apellidos" required fullWidth defaultValue={person?.last_name} />
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <TextField name="p.phone" label="Teléfono" fullWidth defaultValue={person?.phone ?? ''} />
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <TextField name="p.email" label="Correo" type="email" fullWidth defaultValue={person?.email ?? ''} />
      </Grid>
      {full && (
        <>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              name="p.birth_date"
              label="Fecha de nacimiento"
              type="date"
              fullWidth
              defaultValue={person?.birth_date ?? ''}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField name="p.gender_id" label="Género" select fullWidth defaultValue={person?.gender_id ?? ''}>
              <MenuItem value="">Sin especificar</MenuItem>
              {active(options.genders, [person?.gender_id ?? null]).map((g) => (
                <MenuItem key={g.id} value={g.id}>
                  {g.name}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              name="p.marital_status_id"
              label="Estado civil"
              select
              fullWidth
              defaultValue={person?.marital_status_id ?? ''}
            >
              <MenuItem value="">Sin especificar</MenuItem>
              {active(options.maritalStatuses, [person?.marital_status_id ?? null]).map((m) => (
                <MenuItem key={m.id} value={m.id}>
                  {m.name}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={12}>
            <TextField name="p.address" label="Dirección" fullWidth defaultValue={person?.address ?? ''} />
          </Grid>
        </>
      )}
    </Grid>
  );
};

export default PersonFields;

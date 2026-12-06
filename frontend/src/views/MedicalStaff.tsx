import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Form, useLoaderData, useRevalidator, useSubmit } from 'react-router';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  debounce,
} from '@mui/material';
import { IconEdit, IconSearch, IconUserPlus } from '@tabler/icons-react';
import PageContainer from '../components/PageContainer';
import DashboardCard from '../components/DashboardCard';
import PersonFields, { active, errorText, opt, optId, readPerson } from '../components/PersonFields';
import { getStaff, saveStaff, type Staff, type staffLoader } from '../staff';

type Data = Awaited<ReturnType<typeof staffLoader>>;
type Options = Data['options'];

const StaffDialog = ({
  staff,
  options,
  onClose,
  onSaved,
}: {
  staff: Staff | null;
  options: Options;
  onClose: () => void;
  onSaved: () => void;
}) => {
  const [isActive, setIsActive] = useState(staff?.is_active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Usuarios activos, más el ya vinculado aunque esté inactivo (si no, el select lo perdería).
  const users = options.users.filter((u) => u.is_active || u.id === staff?.user_id);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setSaving(true);
    setError(null);
    try {
      await saveStaff(staff?.id ?? null, {
        person: readPerson(form),
        medical_staff_type_id: Number(form.get('medical_staff_type_id')),
        user_id: optId(form, 'user_id'),
        license_number: opt(form, 'license_number'),
        is_active: isActive,
      });
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  return (
    // Sin onClose: Escape o un clic afuera no cierran el formulario (se perdería lo escrito). Solo Cancelar.
    <Dialog open fullWidth maxWidth="md">
      <form onSubmit={onSubmit}>
        <DialogTitle>{staff ? 'Editar personal médico' : 'Nuevo personal médico'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <PersonFields person={staff?.person} options={options} full={false} />
            <Divider />
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  name="medical_staff_type_id"
                  label="Tipo de personal"
                  select
                  required
                  fullWidth
                  defaultValue={staff?.medical_staff_type_id ?? ''}
                >
                  {active(options.staffTypes, [staff?.medical_staff_type_id ?? null]).map((t) => (
                    <MenuItem key={t.id} value={t.id}>
                      {t.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  name="license_number"
                  label="Registro profesional"
                  fullWidth
                  defaultValue={staff?.license_number ?? ''}
                  slotProps={{ htmlInput: { maxLength: 30 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  name="user_id"
                  label="Usuario del sistema"
                  select
                  fullWidth
                  defaultValue={staff?.user_id ?? ''}
                  helperText="Con el que entra a agendar y ver su historial"
                >
                  <MenuItem value="">No entra al sistema</MenuItem>
                  {users.map((u) => (
                    <MenuItem key={u.id} value={u.id}>
                      {u.username}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
            {staff && (
              <FormControlLabel
                control={<Switch checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />}
                label={isActive ? 'Activo' : 'Inactivo'}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="contained" loading={saving}>
            Guardar
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

const MedicalStaff = () => {
  const { q, staff, options } = useLoaderData() as Data;
  const { revalidate } = useRevalidator();
  const submit = useSubmit();
  const search = useMemo(() => debounce((form: HTMLFormElement) => submit(form, { replace: true }), 300), [submit]);
  useEffect(() => () => search.clear(), [search]);
  const [editing, setEditing] = useState<{ staff: Staff | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openEdit = async (id: number) => {
    try {
      setEditing({ staff: await getStaff(id) });
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <PageContainer title="Personal médico">
      <DashboardCard
        title="Personal médico"
        subtitle="Terapeutas y demás profesionales que atienden sesiones"
        action={
          <Button variant="contained" startIcon={<IconUserPlus size={18} />} onClick={() => setEditing({ staff: null })}>
            Nuevo
          </Button>
        }
      >
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <Form role="search" onChange={(e) => search(e.currentTarget)}>
          <TextField
            name="q"
            defaultValue={q}
            placeholder="Buscar personal"
            size="small"
            sx={{ mb: 2, width: { xs: '100%', sm: 360 } }}
            slotProps={{
              htmlInput: { 'aria-label': 'Buscar personal' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <IconSearch size={18} />
                  </InputAdornment>
                ),
              },
            }}
          />
        </Form>
        {staff.length === 0 ? (
          <Typography color="textSecondary" sx={{ py: 3 }}>
            {q ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay personal registrado.'}
          </Typography>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Nombre</TableCell>
                <TableCell>Identificación</TableCell>
                <TableCell>Tipo</TableCell>
                <TableCell>Registro</TableCell>
                <TableCell>Usuario</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {staff.map((s) => (
                <TableRow key={s.id} hover sx={{ opacity: s.is_active ? 1 : 0.6 }}>
                  <TableCell>{s.full_name}</TableCell>
                  <TableCell>{s.identification}</TableCell>
                  <TableCell>{s.type_name}</TableCell>
                  <TableCell>{s.license_number ?? ''}</TableCell>
                  <TableCell>{s.username ?? 'Sin usuario'}</TableCell>
                  <TableCell>
                    <Chip size="small" color={s.is_active ? 'success' : 'default'} label={s.is_active ? 'Activo' : 'Inactivo'} />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Editar">
                      <IconButton aria-label={`Editar ${s.full_name}`} onClick={() => openEdit(s.id)}>
                        <IconEdit size={18} />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DashboardCard>
      {editing && (
        <StaffDialog
          staff={editing.staff}
          options={options}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            revalidate();
          }}
        />
      )}
    </PageContainer>
  );
};

export default MedicalStaff;

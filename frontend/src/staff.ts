import type { LoaderFunctionArgs } from 'react-router';
import { request } from './api';
import type { CatalogItem } from './catalogs';
import type { Person } from './patients';
import { listUsers } from './users';

export type StaffRow = {
  id: number;
  full_name: string;
  identification: string;
  type_name: string;
  username: string | null;
  license_number: string | null;
  is_active: boolean;
};

export type Staff = {
  id: number;
  person: Person & { id: number };
  medical_staff_type_id: number;
  user_id: number | null;
  license_number: string | null;
  is_active: boolean;
};

export type StaffInput = Omit<Staff, 'id' | 'person'> & { person: Person };

export const getStaff = (id: number) => request<Staff>(`/medical-staff/${id}`);

export const saveStaff = (id: number | null, body: StaffInput) =>
  id === null
    ? request('/medical-staff', { method: 'POST', body: JSON.stringify(body) })
    : request(`/medical-staff/${id}`, { method: 'PUT', body: JSON.stringify(body) });

const catalog = (key: string) => request<CatalogItem[]>(`/catalogs/${key}`);

/** Loader de /medical-staff (pantalla de admin): la búsqueda vive en la URL (?q=). */
export async function staffLoader({ request: req }: LoaderFunctionArgs) {
  const q = new URL(req.url).searchParams.get('q') ?? '';
  const [staff, staffTypes, genders, maritalStatuses, users] = await Promise.all([
    request<StaffRow[]>(`/medical-staff?q=${encodeURIComponent(q)}`),
    catalog('staff-types'),
    catalog('genders'),
    catalog('marital-statuses'),
    listUsers(),
  ]);
  return { q, staff, options: { staffTypes, genders, maritalStatuses, users } };
}

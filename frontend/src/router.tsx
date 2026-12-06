import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import { redirectIfLoggedIn, requireUser } from './auth';
import FullLayout from './layouts/FullLayout';
import ErrorPage from './views/ErrorPage';
import Home from './views/Home';
import Login from './views/Login';
import NotFound from './views/NotFound';
import Users from './views/Users';
import Catalog from './views/Catalog';
import Patients from './views/Patients';
import MedicalHistory from './views/MedicalHistory';
import { historyLoader } from './history';
import MedicalStaff from './views/MedicalStaff';
import { staffLoader } from './staff';
import { patientsLoader } from './patients';
import { catalogLoader } from './catalogs';
import { usersLoader } from './users';

const router = createBrowserRouter([
  {
    // Todo lo que cuelga de aquí exige sesión; los hijos leen el usuario con
    // useRouteLoaderData('app').
    id: 'app',
    path: '/',
    loader: requireUser,
    element: <FullLayout />,
    errorElement: <ErrorPage fullPage />,
    children: [
      { index: true, element: <Home /> },
      { path: 'patients', loader: patientsLoader, element: <Patients />, errorElement: <ErrorPage /> },
      { path: 'medical-staff', loader: staffLoader, element: <MedicalStaff />, errorElement: <ErrorPage /> },
      {
        path: 'medical-history',
        loader: historyLoader,
        element: <MedicalHistory />,
        errorElement: <ErrorPage />,
      },
      { path: 'users', loader: usersLoader, element: <Users />, errorElement: <ErrorPage /> },
      { path: 'catalogs/:key', loader: catalogLoader, element: <Catalog />, errorElement: <ErrorPage /> },
    ],
  },
  {
    path: '/auth',
    element: <Outlet />,
    children: [
      { path: 'login', loader: redirectIfLoggedIn, element: <Login /> },
      { path: '404', element: <NotFound /> },
    ],
  },
  { path: '*', element: <Navigate to="/auth/404" replace /> },
]);

export default router;

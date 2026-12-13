import { Outlet } from 'react-router';

import { AuthProvider } from './auth/AuthProvider';

export default function Root() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

import { Outlet } from 'react-router';

import { AuthProvider } from './auth/AuthProvider';
import { ToastProvider } from './toast/ToastProvider';

export default function Root() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </ToastProvider>
  );
}

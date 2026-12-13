import { Navigate, Outlet, useLocation } from 'react-router';

import { useAuth } from './AuthContext';

function Carregando() {
  return (
    <div role="status" className="bg-background flex min-h-screen items-center justify-center">
      <span className="text-moss text-sm font-medium">Carregando…</span>
    </div>
  );
}

/** Só para quem está logado. Sem trocar a senha provisória, só a tela /criar-senha abre. */
export function RequireAuth() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <Carregando />;
  if (status === 'anonymous' || !user) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }
  if (user.must_change_password && location.pathname !== '/criar-senha') {
    return <Navigate to="/criar-senha" replace />;
  }
  return <Outlet />;
}

/** Telas de entrada (entrar, cadastro...): quem já está logado vai para o início. */
export function RequireGuest() {
  const { status, user } = useAuth();

  if (status === 'loading') return <Carregando />;
  if (status === 'authenticated' && user) {
    return <Navigate to={user.must_change_password ? '/criar-senha' : '/'} replace />;
  }
  return <Outlet />;
}

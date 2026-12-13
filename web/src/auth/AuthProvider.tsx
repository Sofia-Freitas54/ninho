import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { authApi } from '../api/auth';
import { session, type TokenPair } from '../api/client';
import { useToast } from '../toast/ToastContext';
import { AuthContext, type AuthContextValue } from './AuthContext';

export const ME_QUERY_KEY = ['auth', 'me'] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [hasSession, setHasSession] = useState(session.hasSession);

  const me = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: authApi.me,
    enabled: hasSession,
    retry: false,
    staleTime: 60_000,
  });

  useEffect(
    () =>
      session.subscribe((event) => {
        if (event === 'logged-out') {
          setHasSession(false);
          queryClient.removeQueries({ queryKey: ME_QUERY_KEY });
        } else if (event === 'tokens-changed') {
          setHasSession(true);
        } else if (event === 'password-change-required') {
          void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
          if (location.pathname !== '/criar-senha') navigate('/criar-senha', { replace: true });
        }
      }),
    [queryClient, navigate, location.pathname],
  );

  const startSession = useCallback(
    async (pair: TokenPair) => {
      session.setTokens(pair);
      await queryClient.fetchQuery({ queryKey: ME_QUERY_KEY, queryFn: authApi.me });
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    const refreshToken = session.getRefreshToken();
    if (refreshToken) {
      await authApi.logout(refreshToken).catch(() => undefined);
    }
    session.clear();
    queryClient.clear();
    navigate('/entrar', { replace: true });
    toast.success('Você saiu da sua conta.');
  }, [queryClient, navigate, toast]);

  const value = useMemo<AuthContextValue>(() => {
    const user = hasSession ? (me.data ?? null) : null;
    const status = !hasSession
      ? 'anonymous'
      : user
        ? 'authenticated'
        : me.isError
          ? 'anonymous'
          : 'loading';
    return { status, user, startSession, logout };
  }, [hasSession, me.data, me.isError, startSession, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

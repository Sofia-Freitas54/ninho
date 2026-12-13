import { createContext, useContext } from 'react';

import type { User } from '../api/auth';
import type { TokenPair } from '../api/client';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  /** Guarda os tokens (depois do login ou da troca de senha) e recarrega a pessoa. */
  startSession: (pair: TokenPair) => Promise<void>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth precisa estar dentro do AuthProvider');
  return value;
}

import {
  useMutation,
  useQueryClient,
  type QueryKey,
  type UseMutationOptions,
} from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { errorMessage } from '../api/errors';
import { useToast } from './ToastContext';

type Options<TData, TVars> = Omit<
  UseMutationOptions<TData, Error, TVars>,
  'onSuccess' | 'onError'
> & {
  /** Texto do aviso de sucesso (ou função que monta a partir da resposta). */
  success: ReactNode | ((data: TData, variables: TVars) => ReactNode);
  /** Aviso de erro com a mensagem da API. Formulários que já mostram o erro na tela usam false. */
  errorToast?: boolean;
  /** Consultas para recarregar depois do sucesso. */
  invalidate?: QueryKey[];
  onSuccess?: (data: TData, variables: TVars) => unknown;
  onError?: (error: Error, variables: TVars) => unknown;
};

/**
 * Padrão de toda mudança no app: chama a API, recarrega o que mudou e avisa no canto
 * (sucesso ou erro). Mutações novas devem usar este hook para ganhar o aviso sozinhas.
 */
export function useNotifiedMutation<TData = unknown, TVars = void>({
  success,
  errorToast = true,
  invalidate = [],
  onSuccess,
  onError,
  ...options
}: Options<TData, TVars>) {
  const toast = useToast();
  const queryClient = useQueryClient();
  return useMutation<TData, Error, TVars>({
    ...options,
    onSuccess: async (data, variables) => {
      await Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      toast.success(typeof success === 'function' ? success(data, variables) : success);
      await onSuccess?.(data, variables);
    },
    onError: (error, variables) => {
      if (errorToast) toast.error(errorMessage(error));
      onError?.(error, variables);
    },
  });
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';

import { authApi } from '../api/auth';
import { ApiError, session } from '../api/client';
import { errorMessage } from '../api/errors';
import { AuthLayout, FormFooter } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { NewPasswordFields } from '../components/NewPasswordFields';
import { Notice } from '../components/Notice';
import { newPasswordSchema, type NewPasswordForm } from '../lib/password';

const LINK_ERRORS = new Set(['token_invalid', 'token_used', 'token_expired']);

/** Aberta pelo link do e-mail: /redefinir-senha?token=... */
export default function RedefinirSenha() {
  const navigate = useNavigate();
  const token = useSearchParams()[0].get('token') ?? '';
  const form = useForm<NewPasswordForm>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', confirm: '' },
  });
  const reset = useMutation({
    mutationFn: authApi.resetPassword,
    onSuccess: () => {
      session.clear(); // a API encerra todas as sessões ao trocar a senha
      navigate('/entrar', {
        replace: true,
        state: { message: 'Senha nova criada. Agora é só entrar.' },
      });
    },
  });

  const linkError =
    !token || (reset.error instanceof ApiError && LINK_ERRORS.has(reset.error.code));

  if (linkError) {
    return (
      <AuthLayout
        title="Link inválido"
        subtitle={
          reset.error
            ? errorMessage(reset.error)
            : 'Este link não é válido. Peça um novo para criar sua senha.'
        }
      >
        <FormFooter>
          <Button onClick={() => navigate('/esqueci-senha')}>Pedir um link novo</Button>
        </FormFooter>
      </AuthLayout>
    );
  }

  const submit = form.handleSubmit(({ password }) =>
    reset.mutate({ token, new_password: password }),
  );

  return (
    <AuthLayout title="Criar senha nova" subtitle="Escolha uma senha nova para o Ninho.">
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        <NewPasswordFields
          password={form.watch('password')}
          passwordField={form.register('password')}
          confirmField={form.register('confirm')}
          errors={form.formState.errors}
        />
        {reset.isError && <Notice tone="error">{errorMessage(reset.error)}</Notice>}
        <FormFooter>
          <Button type="submit" loading={reset.isPending}>
            Salvar senha
          </Button>
        </FormFooter>
      </form>
    </AuthLayout>
  );
}

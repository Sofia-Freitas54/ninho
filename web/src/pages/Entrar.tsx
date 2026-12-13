import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router';

import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { errorMessage } from '../api/errors';
import { useAuth } from '../auth/AuthContext';
import { AuthLayout, FormFooter } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { ResendConfirmation } from '../components/ResendConfirmation';
import { TextField } from '../components/TextField';
import { TextLink } from '../components/TextLink';
import { tempPasswordMemory } from '../lib/password';
import { entrarSchema, type EntrarForm } from '../lib/validation';

type LocationState = { from?: string; email?: string; message?: string } | null;

export default function Entrar() {
  const navigate = useNavigate();
  const state = useLocation().state as LocationState;
  const { startSession } = useAuth();
  const form = useForm<EntrarForm>({
    resolver: zodResolver(entrarSchema),
    defaultValues: { email: state?.email ?? '', password: '' },
  });

  const login = useMutation({
    mutationFn: authApi.login,
    onSuccess: async (pair, values) => {
      if (pair.must_change_password) tempPasswordMemory.set(values.password);
      await startSession(pair);
      const destino = pair.must_change_password ? '/criar-senha' : (state?.from ?? '/');
      navigate(destino, { replace: true });
    },
  });

  const submit = form.handleSubmit((values) => login.mutate(entrarSchema.parse(values)));
  const { errors } = form.formState;
  const code = login.error instanceof ApiError ? login.error.code : null;
  const precisaConfirmar = code === 'email_not_confirmed' || code === 'temp_password_expired';

  return (
    <AuthLayout title="Entrar" subtitle="Que bom te ver de novo.">
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        {state?.message && <Notice tone="success">{state.message}</Notice>}
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <div className="flex flex-col gap-2">
          <TextField
            label="Senha"
            type="password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...form.register('password')}
          />
          <TextLink to="/esqueci-senha" className="self-end text-sm">
            Esqueci minha senha
          </TextLink>
        </div>
        {login.isError && <Notice tone="error">{errorMessage(login.error)}</Notice>}
        {precisaConfirmar && (
          <ResendConfirmation email={form.getValues('email').trim().toLowerCase()} />
        )}
        <FormFooter>
          <Button type="submit" loading={login.isPending}>
            Entrar
          </Button>
          <p className="text-moss text-center text-sm">
            Ainda não tem conta? <TextLink to="/cadastro">Criar conta</TextLink>
          </p>
        </FormFooter>
      </form>
    </AuthLayout>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { authApi } from '../api/auth';
import { errorMessage } from '../api/errors';
import { useAuth } from '../auth/AuthContext';
import { AuthLayout, FormFooter } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { NewPasswordFields } from '../components/NewPasswordFields';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { changePasswordSchema, tempPasswordMemory, type ChangePasswordForm } from '../lib/password';

/** Primeiro acesso: troca a senha provisória por uma senha nova. */
export default function CriarSenha() {
  const navigate = useNavigate();
  const { user, startSession, logout } = useAuth();
  // Se veio direto do login, a provisória está em memória e não precisa digitar de novo
  const [remembered] = useState(tempPasswordMemory.get);
  const primeiroAcesso = user?.must_change_password ?? true;

  const form = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current: remembered ?? '', password: '', confirm: '' },
  });

  const change = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: async (pair) => {
      tempPasswordMemory.clear();
      await startSession(pair);
      navigate('/', { replace: true });
    },
  });

  const submit = form.handleSubmit(({ current, password }) =>
    change.mutate({ current_password: current, new_password: password }),
  );
  const current = form.watch('current');

  return (
    <AuthLayout
      title={primeiroAcesso ? 'Crie sua senha' : 'Trocar senha'}
      subtitle={
        primeiroAcesso
          ? 'Troque a senha provisória por uma senha só sua para continuar.'
          : 'Escolha uma senha nova.'
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        {!remembered && (
          <TextField
            label={primeiroAcesso ? 'Senha provisória' : 'Senha atual'}
            type="password"
            autoComplete="current-password"
            hint={primeiroAcesso ? 'A que chegou no e-mail de boas-vindas.' : undefined}
            error={form.formState.errors.current?.message}
            {...form.register('current')}
          />
        )}
        <NewPasswordFields
          password={form.watch('password')}
          previous={primeiroAcesso ? current || undefined : undefined}
          passwordField={form.register('password')}
          confirmField={form.register('confirm')}
          errors={form.formState.errors}
        />
        {change.isError && <Notice tone="error">{errorMessage(change.error)}</Notice>}
        <FormFooter>
          <Button type="submit" loading={change.isPending}>
            Salvar senha
          </Button>
          <Button variant="secondary" onClick={() => void logout()}>
            Sair
          </Button>
        </FormFooter>
      </form>
    </AuthLayout>
  );
}

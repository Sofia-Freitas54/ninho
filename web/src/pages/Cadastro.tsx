import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { errorMessage } from '../api/errors';
import { AuthLayout, FormFooter } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { TextLink } from '../components/TextLink';
import { Toast } from '../components/Toast';
import { cadastroSchema, type CadastroForm } from '../lib/validation';

export default function Cadastro() {
  const navigate = useNavigate();
  const form = useForm<CadastroForm>({ resolver: zodResolver(cadastroSchema) });
  const register = useMutation({
    mutationFn: authApi.register,
    onSuccess: (_data, values) =>
      navigate('/confirme-seu-email', { state: { email: values.email } }),
  });

  const submit = form.handleSubmit((values) => register.mutate(cadastroSchema.parse(values)));
  const { errors } = form.formState;

  // E-mail que já tem conta: avisa e leva para recuperar a senha (em 4 s ou no botão)
  const [existing, setExisting] = useState<string | null>(null);
  const goToRecover = (email: string) => navigate('/esqueci-senha', { state: { email } });
  useEffect(() => {
    const error = register.error;
    if (error instanceof ApiError && error.code === 'email_already_registered') {
      setExisting(register.variables?.email ?? null);
    }
  }, [register.error, register.variables]);
  useEffect(() => {
    if (existing === null) return;
    const timer = setTimeout(() => goToRecover(existing), 4000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing]);
  const showError =
    register.isError &&
    !(register.error instanceof ApiError && register.error.code === 'email_already_registered');

  return (
    <AuthLayout
      title="Criar conta"
      subtitle="Só seu nome e e-mail. A gente manda uma senha provisória para você entrar."
    >
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        <TextField
          label="Nome"
          autoComplete="name"
          error={errors.name?.message}
          {...form.register('name')}
        />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        {showError && <Notice tone="error">{errorMessage(register.error)}</Notice>}
        <FormFooter>
          <Button type="submit" loading={register.isPending}>
            Criar conta
          </Button>
          <p className="text-moss text-center text-sm">
            Já tem conta? <TextLink to="/entrar">Entrar</TextLink>
          </p>
        </FormFooter>
      </form>
      {existing !== null && (
        <Toast
          action={{ label: 'Recuperar senha', onClick: () => goToRecover(existing) }}
          onClose={() => setExisting(null)}
        >
          Já existe uma conta com este e-mail. Vamos te levar para recuperar a senha.
        </Toast>
      )}
    </AuthLayout>
  );
}

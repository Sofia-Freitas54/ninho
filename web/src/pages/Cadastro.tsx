import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef } from 'react';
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
import { cadastroSchema, type CadastroForm } from '../lib/validation';
import { useToast } from '../toast/ToastContext';
import { useNotifiedMutation } from '../toast/useNotifiedMutation';

export default function Cadastro() {
  const navigate = useNavigate();
  const form = useForm<CadastroForm>({ resolver: zodResolver(cadastroSchema) });
  const register = useNotifiedMutation({
    mutationFn: authApi.register,
    success: 'Conta criada. Confira seu e-mail.',
    errorToast: false,
    onSuccess: (_data, values) =>
      navigate('/confirme-seu-email', { state: { email: values.email } }),
  });

  const submit = form.handleSubmit((values) => register.mutate(cadastroSchema.parse(values)));
  const { errors } = form.formState;

  // E-mail que já tem conta: avisa e leva para recuperar a senha (em 4 s ou no botão).
  // Fechar o aviso cancela o redirecionamento.
  const toast = useToast();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const error = register.error;
    if (!(error instanceof ApiError && error.code === 'email_already_registered')) return;
    const email = register.variables?.email ?? '';
    const go = () => {
      clearTimeout(timer.current);
      navigate('/esqueci-senha', { state: { email } });
    };
    const id = toast.show({
      tone: 'info',
      message: 'Já existe uma conta com este e-mail. Vamos te levar para recuperar a senha.',
      action: { label: 'Recuperar senha', onClick: go },
      duration: 6000,
      onClose: () => clearTimeout(timer.current),
    });
    timer.current = setTimeout(() => {
      toast.dismiss(id);
      go();
    }, 4000);
    return () => clearTimeout(timer.current);
  }, [register.error, register.variables, navigate, toast]);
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
    </AuthLayout>
  );
}

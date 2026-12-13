import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { authApi } from '../api/auth';
import { errorMessage } from '../api/errors';
import { AuthLayout, FormFooter } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { TextLink } from '../components/TextLink';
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
        {register.isError && <Notice tone="error">{errorMessage(register.error)}</Notice>}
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

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useLocation, useSearchParams } from 'react-router';

import { authApi } from '../api/auth';
import { errorMessage } from '../api/errors';
import { AuthLayout, FormFooter } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { TextField } from '../components/TextField';
import { TextLink } from '../components/TextLink';
import { emailSchema, type EmailForm } from '../lib/validation';

export default function EsqueciSenha() {
  // Vindo do cadastro (e-mail que já tem conta), o campo já chega preenchido
  const fromState = (useLocation().state as { email?: string } | null)?.email;
  const fromQuery = useSearchParams()[0].get('email');
  const form = useForm<EmailForm>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: fromState ?? fromQuery ?? '' },
  });
  const forgot = useMutation({ mutationFn: authApi.forgotPassword });
  const submit = form.handleSubmit((values) => forgot.mutate(emailSchema.parse(values).email));

  return (
    <AuthLayout
      title="Esqueci minha senha"
      subtitle="Informe seu e-mail e mandamos um link para você criar uma senha nova."
    >
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        {forgot.isSuccess ? (
          <Notice tone="success">
            Se houver uma conta com esse e-mail, o link chega em instantes. Ele vale por 1 hora.
          </Notice>
        ) : (
          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            inputMode="email"
            error={form.formState.errors.email?.message}
            {...form.register('email')}
          />
        )}
        {forgot.isError && <Notice tone="error">{errorMessage(forgot.error)}</Notice>}
        <FormFooter>
          {!forgot.isSuccess && (
            <Button type="submit" loading={forgot.isPending}>
              Enviar link
            </Button>
          )}
          <p className="text-moss text-center text-sm">
            Lembrou? <TextLink to="/entrar">Voltar para entrar</TextLink>
          </p>
        </FormFooter>
      </form>
    </AuthLayout>
  );
}

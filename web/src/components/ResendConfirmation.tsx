import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { authApi } from '../api/auth';
import { errorMessage } from '../api/errors';
import { emailSchema, type EmailForm } from '../lib/validation';
import { Button } from './Button';
import { Notice } from './Notice';
import { TextField } from './TextField';

/** Reenvia o link de confirmação e uma senha provisória nova. */
export function ResendConfirmation({ email }: { email?: string }) {
  const resend = useMutation({ mutationFn: (value: string) => authApi.resendConfirmation(value) });
  const form = useForm<EmailForm>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  });

  const submit = form.handleSubmit(({ email: value }) =>
    resend.mutate(emailSchema.parse({ email: value }).email),
  );

  if (resend.isSuccess) {
    return (
      <Notice tone="success">
        Pronto! Se a conta estiver esperando confirmação, um link e uma senha provisória novos
        chegam em instantes.
      </Notice>
    );
  }

  const error = resend.isError && <Notice tone="error">{errorMessage(resend.error)}</Notice>;

  // Com o e-mail já conhecido, é só um botão (pode ficar dentro de outro formulário)
  if (email) {
    return (
      <div className="flex flex-col gap-3">
        {error}
        <Button variant="secondary" loading={resend.isPending} onClick={() => resend.mutate(email)}>
          Reenviar e-mail de confirmação
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <TextField
        label="E-mail"
        type="email"
        autoComplete="email"
        error={form.formState.errors.email?.message}
        {...form.register('email')}
      />
      {error}
      <Button type="submit" variant="secondary" loading={resend.isPending}>
        Reenviar e-mail de confirmação
      </Button>
    </form>
  );
}

import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { errorMessage } from '../api/errors';
import { AuthLayout, FormFooter } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { ResendConfirmation } from '../components/ResendConfirmation';

/** Aberta pelo link do e-mail: /confirmar-email?token=... */
export default function ConfirmarEmail() {
  const navigate = useNavigate();
  const token = useSearchParams()[0].get('token') ?? '';
  const confirm = useMutation({ mutationFn: authApi.confirmEmail });
  const started = useRef(false);

  useEffect(() => {
    // StrictMode roda o efeito duas vezes em desenvolvimento: o link é de uso único
    if (started.current || !token) return;
    started.current = true;
    confirm.mutate(token);
  }, [token, confirm]);

  const code = confirm.error instanceof ApiError ? confirm.error.code : null;
  const goToLogin = (
    <FormFooter>
      <Button onClick={() => navigate('/entrar')}>Entrar</Button>
    </FormFooter>
  );

  if (!token || code === 'token_invalid' || code === 'token_expired') {
    return (
      <AuthLayout
        title="Link inválido"
        subtitle={
          code === 'token_expired'
            ? 'Este link expirou. Peça um novo e enviamos outra senha provisória junto.'
            : 'Este link não é válido. Peça um novo abaixo.'
        }
      >
        <ResendConfirmation />
      </AuthLayout>
    );
  }

  if (code === 'token_used') {
    return (
      <AuthLayout title="Link já usado" subtitle="Se você já confirmou seu e-mail, é só entrar.">
        {goToLogin}
      </AuthLayout>
    );
  }

  if (confirm.isError) {
    return (
      <AuthLayout title="Não deu para confirmar">
        <Notice tone="error">{errorMessage(confirm.error)}</Notice>
        <FormFooter>
          <Button onClick={() => confirm.mutate(token)} loading={confirm.isPending}>
            Tentar de novo
          </Button>
        </FormFooter>
      </AuthLayout>
    );
  }

  if (confirm.isSuccess) {
    return (
      <AuthLayout
        title="E-mail confirmado"
        subtitle="Agora entre com a senha provisória que mandamos no mesmo e-mail."
      >
        <Notice tone="success">Tudo certo com o seu e-mail.</Notice>
        {goToLogin}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Confirmando seu e-mail…">
      <p role="status" className="text-moss">
        Só um instante.
      </p>
    </AuthLayout>
  );
}

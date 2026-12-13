import { useLocation, useNavigate } from 'react-router';

import { AuthLayout, FormFooter } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { ResendConfirmation } from '../components/ResendConfirmation';

export default function ConfirmeSeuEmail() {
  const navigate = useNavigate();
  const email = (useLocation().state as { email?: string } | null)?.email;

  return (
    <AuthLayout
      title="Confira seu e-mail"
      subtitle={
        email ? (
          <>
            Mandamos um link de confirmação e uma senha provisória para{' '}
            <strong className="text-evergreen">{email}</strong>.
          </>
        ) : (
          'Mandamos um link de confirmação e uma senha provisória para o seu e-mail.'
        )
      }
    >
      <ol className="text-evergreen flex list-decimal flex-col gap-2 pl-5 text-base leading-6">
        <li>Abra o e-mail do Ninho (olhe também o spam).</li>
        <li>Toque em “Confirmar e-mail”.</li>
        <li>Entre com a senha provisória. Ela vale por 48 horas.</li>
      </ol>
      <div className="mt-8">
        <p className="text-moss mb-3 text-sm">Não chegou?</p>
        <ResendConfirmation email={email} />
      </div>
      <FormFooter>
        <Button onClick={() => navigate('/entrar', { state: { email } })}>Ir para entrar</Button>
      </FormFooter>
    </AuthLayout>
  );
}

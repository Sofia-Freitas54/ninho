import { useAuth } from '../auth/AuthContext';
import { PageHeader } from '../layout/AppLayout';

export default function Itens() {
  const { user } = useAuth();
  const primeiroNome = user?.name.split(' ')[0] ?? '';
  return <PageHeader title={`Olá, ${primeiroNome}!`} subtitle="Seu enxoval por cômodo" />;
}

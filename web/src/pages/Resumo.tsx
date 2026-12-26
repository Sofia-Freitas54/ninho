import { Card } from '../components/Card';
import { PageHeader } from '../layout/AppLayout';

export default function Resumo() {
  return (
    <>
      <PageHeader title="Resumo" />
      <div className="px-5 lg:px-10">
        <Card>
          <p className="text-moss">
            Os totais por cômodo e o progresso do enxoval chegam em breve.
          </p>
        </Card>
      </div>
    </>
  );
}

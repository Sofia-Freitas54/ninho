import { useEffect, useState } from 'react';

type ApiStatus = 'carregando' | 'online' | 'offline';

const statusInfo: Record<ApiStatus, { texto: string; cor: string }> = {
  carregando: { texto: 'Verificando a API…', cor: 'bg-sage' },
  online: { texto: 'API no ar', cor: 'bg-leaf' },
  offline: { texto: 'API fora do ar', cor: 'bg-red-700' },
};

function App() {
  const [status, setStatus] = useState<ApiStatus>('carregando');

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/v1/health', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { status?: string }) => setStatus(data.status === 'ok' ? 'online' : 'offline'))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setStatus('offline');
      });

    return () => controller.abort();
  }, []);

  const info = statusInfo[status];

  return (
    <main className="bg-background text-evergreen flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-6xl font-bold tracking-tight">Ninho</h1>
      <p className="text-moss max-w-md text-center text-lg">
        O enxoval da sua casa nova, cômodo por cômodo.
      </p>
      <div
        role="status"
        className="bg-surface flex items-center gap-3 rounded-full px-5 py-2 text-sm font-medium shadow-sm"
      >
        <span className={`size-3 rounded-full ${info.cor}`} aria-hidden="true" />
        {info.texto}
      </div>
    </main>
  );
}

export default App;

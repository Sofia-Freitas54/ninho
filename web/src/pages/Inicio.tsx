import { useAuth } from '../auth/AuthContext';

export default function Inicio() {
  const { user, logout } = useAuth();
  const primeiroNome = user?.name.split(' ')[0] ?? '';

  return (
    <main className="bg-background text-evergreen flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-3xl font-extrabold">Olá, {primeiroNome}!</h1>
      <p className="text-moss max-w-md text-center">
        Seu enxoval organizado por cômodo vai aparecer aqui em breve.
      </p>
      <button
        type="button"
        onClick={() => void logout()}
        className="border-sage text-evergreen bg-surface h-12 rounded-full border-[1.5px] px-6 font-semibold"
      >
        Sair
      </button>
    </main>
  );
}

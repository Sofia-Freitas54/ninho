import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

import { useAuth } from '../auth/AuthContext';
import { IconChart, IconList, IconLogout, IconPlus, IconRooms } from '../components/icons';
import { Logo } from '../components/Logo';
import { useRooms } from '../enxoval/queries';
import { roomIcon } from '../lib/roomIcon';
import { useToast } from '../toast/ToastContext';

const NAV = [
  { to: '/', label: 'Itens', icon: IconList, end: true },
  { to: '/comodos', label: 'Cômodos', icon: IconRooms, end: false },
  { to: '/resumo', label: 'Resumo', icon: IconChart, end: false },
];

/**
 * Moldura das telas do enxoval.
 * - Celular: barra inferior (Itens, Cômodos, Resumo) com pílula lima na aba ativa e o botão
 *   flutuante "+ Novo item" logo acima.
 * - Computador (≥ 1024 px): barra lateral branca de 260 px com logo, menu e cômodos.
 */
export function AppLayout() {
  const { pathname, search } = useLocation();
  // No celular, os avisos sobem para não cobrir a barra inferior e o botão Novo item
  const { setBottomNav } = useToast();
  useEffect(() => {
    setBottomNav(true);
    return () => setBottomNav(false);
  }, [setBottomNav]);
  const inForm = pathname.startsWith('/itens/');
  const room = new URLSearchParams(search).get('comodo');
  const newItem = { pathname: '/itens/novo', search: room ? `?comodo=${room}` : '' };

  return (
    <div className="bg-background text-evergreen min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      <Sidebar />
      <div className="min-w-0 pb-40 lg:pb-12">
        <Outlet />
      </div>
      {!inForm && (
        <Link
          to={newItem}
          state={{ from: search }}
          className="bg-moss focus-visible:outline-moss fixed right-5 bottom-[calc(88px+env(safe-area-inset-bottom))] z-30 inline-flex h-14 items-center gap-2 rounded-full px-6 font-semibold text-white shadow-[0_8px_24px_rgba(31,59,46,0.25)] transition-[background-color,transform] duration-150 hover:bg-[#33502f] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-safe:animate-[fade-in_200ms_ease-out] lg:hidden"
        >
          <IconPlus className="size-5" />
          Novo item
        </Link>
      )}
      <BottomNav />
    </div>
  );
}

function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="bg-surface border-beige fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex h-[72px] max-w-md items-center justify-around px-2">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 rounded-full px-5 py-1.5 text-xs font-semibold transition-colors ${
                  isActive ? 'bg-lime text-evergreen' : 'text-moss'
                }`
              }
            >
              <Icon className="size-5" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Sidebar() {
  const { user, logout } = useAuth();
  const rooms = useRooms();
  const activeRoom = new URLSearchParams(useLocation().search).get('comodo');

  return (
    <aside className="bg-surface border-beige sticky top-0 hidden h-dvh flex-col gap-8 overflow-y-auto border-r px-5 py-8 lg:flex">
      <Link to="/" className="flex items-center gap-3 px-2">
        <Logo size={40} />
        <span className="text-xl font-extrabold">Ninho</span>
      </Link>

      <nav aria-label="Navegação principal">
        <ul className="flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `group flex h-11 items-center gap-3 rounded-full px-4 text-sm font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'bg-lime text-evergreen'
                      : 'text-moss hover:bg-background hover:text-evergreen'
                  }`
                }
              >
                <Icon className="size-5 transition-transform duration-150 motion-safe:group-hover:scale-110" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="sidebar-comodos" className="flex flex-col gap-2">
        <h2
          id="sidebar-comodos"
          className="text-moss px-2 text-xs font-bold tracking-wider uppercase"
        >
          Cômodos
        </h2>
        <ul className="flex flex-col">
          {rooms.data?.map((room) => {
            const Icon = roomIcon(room.name);
            const active = room.id === activeRoom;
            return (
              <li key={room.id}>
                <Link
                  to={`/?comodo=${room.id}`}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors duration-150 ${
                    active ? 'bg-lime/60 font-semibold' : 'hover:bg-background'
                  }`}
                >
                  <Icon className="text-moss size-4 shrink-0 transition-transform duration-150 group-hover:scale-110" />
                  <span className="flex-1 truncate transition-transform duration-150 motion-safe:group-hover:translate-x-0.5">
                    {room.name}
                  </span>
                  <span className="text-moss tabular-nums">{room.item_count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="border-beige mt-auto flex items-center justify-between gap-2 border-t px-2 pt-4">
        <span className="truncate text-sm font-semibold">{user?.name}</span>
        <button
          type="button"
          onClick={() => void logout()}
          className="text-moss hover:bg-background inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold"
        >
          <IconLogout className="size-4" />
          Sair
        </button>
      </div>
    </aside>
  );
}

/** Cabeçalho das telas do enxoval. */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-4 px-5 pt-8 pb-4 lg:px-10 lg:pt-10">
      <div className="flex items-center gap-3">
        <Logo size={40} className="lg:hidden" />
        <div>
          <h1 className="text-2xl leading-8 font-extrabold tracking-tight lg:text-[30px] lg:leading-9">
            {title}
          </h1>
          {subtitle && <p className="text-moss text-sm">{subtitle}</p>}
        </div>
      </div>
      {actions}
    </header>
  );
}

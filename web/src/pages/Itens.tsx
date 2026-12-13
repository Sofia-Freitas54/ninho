import { Link, Outlet, useLocation, useSearchParams } from 'react-router';

import type { Item, Room } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ButtonLink } from '../components/Button';
import { Card } from '../components/Card';
import { IconPlus } from '../components/icons';
import { ItemCheckbox } from '../components/ItemCheckbox';
import { OwnedChip, PriorityChip } from '../components/PriorityChip';
import { ProgressBar } from '../components/ProgressBar';
import { SegmentedControl } from '../components/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { StoreLink, StoreName } from '../components/StoreLink';
import { useItems, useRooms } from '../enxoval/queries';
import { PageHeader } from '../layout/AppLayout';
import { brl, dateBR, sumMoney } from '../lib/format';
import { roomIcon } from '../lib/roomIcon';

type Status = 'todos' | 'pendentes' | 'comprados' | 'ja-temos';
const STATUS: { value: Status; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'pendentes', label: 'Pendentes' },
  { value: 'comprados', label: 'Comprados' },
  { value: 'ja-temos', label: 'Já temos' },
];
const EMPTY_STATUS: Record<Status, string> = {
  todos: '',
  pendentes: 'Nenhum item pendente por aqui.',
  comprados: 'Nenhum item comprado por aqui.',
  'ja-temos': 'Nenhum item marcado como “já temos” por aqui.',
};

const matchesStatus = (item: Item, status: Status) =>
  status === 'todos' ||
  (status === 'pendentes' && !item.purchased && !item.already_owned) ||
  (status === 'comprados' && item.purchased) ||
  (status === 'ja-temos' && item.already_owned);

const nameStyle = (item: Item) =>
  item.purchased ? 'text-moss line-through' : item.already_owned ? 'text-moss' : '';

const estimatedTotal = (item: Item) =>
  item.estimated_price ? sumMoney([item.estimated_price]) * item.quantity : null;

/** Tela principal: itens agrupados por cômodo. O pop-up de item abre por cima (Outlet). */
export default function Itens() {
  const { user } = useAuth();
  const [search, setSearch] = useSearchParams();
  const location = useLocation();
  const rooms = useRooms();
  const items = useItems();

  const status = (search.get('status') as Status) || 'todos';
  const roomFilter = search.get('comodo');
  const setStatus = (value: Status) => {
    const next = new URLSearchParams(search);
    if (value === 'todos') next.delete('status');
    else next.set('status', value);
    setSearch(next, { replace: true });
  };

  const all = items.data ?? [];
  const visible = all.filter(
    (item) => matchesStatus(item, status) && (!roomFilter || item.room_id === roomFilter),
  );
  const roomList = (rooms.data ?? []).filter((r) => !roomFilter || r.id === roomFilter);
  const filteredRoom = rooms.data?.find((r) => r.id === roomFilter);

  const primeiroNome = user?.name.split(' ')[0] ?? '';
  const loading = rooms.isPending || items.isPending;
  const error = rooms.error ?? items.error;

  return (
    <>
      <PageHeader title={`Olá, ${primeiroNome}!`} subtitle="Seu enxoval por cômodo" />
      <div className="flex flex-col gap-5 px-5 lg:px-10">
        <ProgressCard items={all} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            label="Filtrar itens"
            options={STATUS}
            value={status}
            onChange={setStatus}
          />
          {filteredRoom && (
            <Link
              to={{ search: status === 'todos' ? '' : `?status=${status}` }}
              className="border-sage bg-surface inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-semibold"
            >
              {filteredRoom.name}
              <span aria-hidden="true">×</span>
              <span className="sr-only">(mostrar todos os cômodos)</span>
            </Link>
          )}
          <ButtonLink
            to={{ pathname: '/itens/novo', search: roomFilter ? `?comodo=${roomFilter}` : '' }}
            state={{ from: location.search }}
            icon={<IconPlus className="size-5" />}
            className="ml-auto hidden lg:inline-flex"
          >
            Novo item
          </ButtonLink>
        </div>

        {loading ? (
          <LoadingState>Carregando seu enxoval…</LoadingState>
        ) : error ? (
          <ErrorState error={error} />
        ) : all.length === 0 ? (
          <EmptyState
            title="Seu enxoval ainda está vazio"
            action={
              <ButtonLink to="/itens/novo" icon={<IconPlus className="size-5" />}>
                Adicionar o primeiro item
              </ButtonLink>
            }
          >
            Comece pelo que é mais urgente. Os itens ficam organizados por cômodo.
          </EmptyState>
        ) : visible.length === 0 ? (
          <Card>
            <p className="text-moss text-center">{EMPTY_STATUS[status]}</p>
          </Card>
        ) : (
          <>
            <div className="flex flex-col gap-4 lg:hidden">
              {roomList.map((room) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  items={visible.filter((i) => i.room_id === room.id)}
                />
              ))}
            </div>
            <ItemsTable items={visible} rooms={rooms.data ?? []} />
          </>
        )}
      </div>
      <Outlet />
    </>
  );
}

function ProgressCard({ items }: { items: Item[] }) {
  const purchased = items.filter((i) => i.purchased);
  const owned = items.filter((i) => i.already_owned).length;
  const done = purchased.length + owned;
  const spent = sumMoney(purchased.map((i) => i.paid_price));
  const estimated = items.reduce((total, i) => total + (estimatedTotal(i) ?? 0), 0);

  return (
    <Card as="section" aria-label="Progresso do enxoval">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-moss text-sm font-semibold">Gasto até agora</p>
          <p className="text-[28px] leading-9 font-extrabold tracking-tight">{brl(spent)}</p>
        </div>
        <p className="text-moss text-sm">
          de <strong className="text-evergreen">{brl(estimated)}</strong> estimado
        </p>
      </div>
      <ProgressBar value={done} max={items.length} label="Itens prontos" className="mt-4" />
      <p className="text-moss mt-2 text-sm">
        {done} de {items.length} {items.length === 1 ? 'item pronto' : 'itens prontos'}
        {owned > 0 && ` · ${owned} já tínhamos`}
      </p>
    </Card>
  );
}

function useItemLink() {
  const { search } = useLocation();
  return (item: Item) => ({ pathname: `/itens/${item.id}`, state: { from: search } });
}

function RoomIcon({ name }: { name: string }) {
  const Icon = roomIcon(name);
  return <Icon className="text-moss size-5" />;
}

function RoomCard({ room, items }: { room: Room; items: Item[] }) {
  const itemLink = useItemLink();
  return (
    <Card as="section" padding="md" aria-label={room.name} interactive>
      <header className="flex items-center justify-between px-1 pb-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <RoomIcon name={room.name} />
          {room.name}
        </h2>
        <span className="text-moss text-sm tabular-nums">
          {room.purchased_count + room.owned_count}/{room.item_count}
        </span>
      </header>
      {items.length === 0 ? (
        <p className="text-moss px-1 py-2 text-sm">Nenhum item aqui.</p>
      ) : (
        <ul className="divide-beige divide-y">
          {items.map((item) => (
            <li
              key={item.id}
              className="hover:bg-background/60 -mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors duration-150"
            >
              <ItemCheckbox checked={item.purchased} owned={item.already_owned} name={item.name} />
              <div className="min-w-0 flex-1">
                <Link
                  to={itemLink(item)}
                  className={`block truncate font-semibold ${nameStyle(item)}`}
                >
                  {item.name}
                </Link>
                <p className="text-moss truncate text-sm">
                  {item.quantity > 1 && `${item.quantity} × `}
                  {item.already_owned
                    ? 'Já tínhamos em casa'
                    : `Estimado ${brl(item.estimated_price)}`}
                  {item.store_url && (
                    <>
                      {' · '}
                      <StoreLink url={item.store_url} />
                    </>
                  )}
                  {item.store_name && (
                    <>
                      {' · '}
                      <StoreName name={item.store_name} />
                    </>
                  )}
                </p>
              </div>
              {item.already_owned ? <OwnedChip /> : <PriorityChip priority={item.priority} />}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ItemsTable({ items, rooms }: { items: Item[]; rooms: Room[] }) {
  const itemLink = useItemLink();
  const roomOrder = new Map(rooms.map((r, index) => [r.id, index]));
  const roomName = new Map(rooms.map((r) => [r.id, r.name]));
  const sorted = [...items].sort(
    (a, b) =>
      (roomOrder.get(a.room_id) ?? 0) - (roomOrder.get(b.room_id) ?? 0) || a.position - b.position,
  );

  return (
    <Card padding="none" className="hidden overflow-x-auto lg:block">
      <table className="w-full text-left text-sm">
        <thead className="text-moss border-beige border-b text-xs tracking-wider uppercase">
          <tr>
            <th className="py-3 pr-3 pl-6 font-bold">Item</th>
            <th className="px-3 py-3 font-bold">Cômodo</th>
            <th className="px-3 py-3 font-bold">Prioridade</th>
            <th className="px-3 py-3 text-right font-bold">Estimado</th>
            <th className="px-3 py-3 text-right font-bold">Pago</th>
            <th className="px-3 py-3 font-bold">Data</th>
            <th className="py-3 pr-6 pl-3 font-bold">Loja</th>
          </tr>
        </thead>
        <tbody className="divide-beige divide-y">
          {sorted.map((item) => (
            <tr key={item.id} className="hover:bg-background/70 transition-colors duration-150">
              <td className="py-3 pr-3 pl-6">
                <div className="flex items-center gap-3">
                  <ItemCheckbox
                    checked={item.purchased}
                    owned={item.already_owned}
                    name={item.name}
                  />
                  <Link
                    to={itemLink(item)}
                    className={`font-semibold hover:underline ${nameStyle(item)}`}
                  >
                    {item.name}
                  </Link>
                  {item.quantity > 1 && <span className="text-moss">× {item.quantity}</span>}
                </div>
              </td>
              <td className="text-moss px-3 py-3">{roomName.get(item.room_id)}</td>
              <td className="px-3 py-3">
                {item.already_owned ? <OwnedChip /> : <PriorityChip priority={item.priority} />}
              </td>
              <td className="px-3 py-3 text-right tabular-nums">{brl(estimatedTotal(item))}</td>
              <td className="px-3 py-3 text-right tabular-nums">{brl(item.paid_price)}</td>
              <td className="text-moss px-3 py-3 tabular-nums">
                {dateBR(item.purchased ? item.purchased_at : item.planned_date)}
              </td>
              <td className="py-3 pr-6 pl-3">
                {item.store_url || item.store_name ? (
                  <div className="flex flex-col gap-0.5">
                    {item.store_url && <StoreLink url={item.store_url} />}
                    {item.store_name && (
                      <StoreName name={item.store_name} className="max-w-[180px]" />
                    )}
                  </div>
                ) : (
                  <span className="text-moss">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

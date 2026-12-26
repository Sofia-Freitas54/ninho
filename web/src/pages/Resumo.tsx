import { useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';

import type { Item, Priority, PrioritySummary, RoomSummary, Totals } from '../api/types';
import { Card } from '../components/Card';
import { Dialog } from '../components/Dialog';
import { ItemCheckbox } from '../components/ItemCheckbox';
import { PriorityChip } from '../components/PriorityChip';
import { ProgressBar } from '../components/ProgressBar';
import { SegmentedControl } from '../components/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useItems, useRooms, useSummary } from '../enxoval/queries';
import { PageHeader } from '../layout/AppLayout';
import { brl, PRIORITY_LABEL, sumMoney } from '../lib/format';
import { roomIcon } from '../lib/roomIcon';

type Tab = 'comodos' | 'prioridades';
const TABS: { value: Tab; label: string }[] = [
  { value: 'comodos', label: 'Por cômodo' },
  { value: 'prioridades', label: 'Por prioridade' },
];

/** Resumo de gastos: totais no topo e duas abas, por cômodo e por prioridade. */
export default function Resumo() {
  const summary = useSummary();
  const [search, setSearch] = useSearchParams();
  const tab: Tab = search.get('aba') === 'prioridades' ? 'prioridades' : 'comodos';
  const setTab = (value: Tab) =>
    setSearch(value === 'comodos' ? {} : { aba: value }, { replace: true });
  const [open, setOpen] = useState<Selection | null>(null);

  return (
    <>
      <PageHeader title="Resumo" subtitle="Quanto já foi e quanto falta" />
      <div className="flex flex-col gap-5 px-5 lg:px-10">
        {summary.isPending ? (
          <LoadingState>Somando seu enxoval…</LoadingState>
        ) : summary.error ? (
          <ErrorState error={summary.error} />
        ) : (
          <>
            <TotalsCards
              total={summary.data.total}
              purchased={summary.data.purchased}
              owned={summary.data.owned}
            />
            <SegmentedControl label="Ver resumo" options={TABS} value={tab} onChange={setTab} />
            {tab === 'comodos' ? (
              <RoomsTable
                rows={summary.data.by_room}
                total={summary.data.total}
                onOpen={(row) => setOpen({ kind: 'room', id: row.room_id, title: row.name })}
              />
            ) : (
              <PriorityTable
                rows={summary.data.by_priority}
                total={summary.data.total}
                onOpen={(row) =>
                  setOpen({
                    kind: 'priority',
                    id: row.priority,
                    title: `Prioridade ${PRIORITY_LABEL[row.priority].toLowerCase()}`,
                  })
                }
              />
            )}
          </>
        )}
      </div>
      {open && <ItemsDialog selection={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card interactive>
      <p className="text-moss text-sm font-semibold">{label}</p>
      <p className="mt-1 text-[26px] leading-8 font-extrabold tracking-tight tabular-nums">
        {value}
      </p>
      {hint && <p className="text-moss mt-1 text-sm">{hint}</p>}
    </Card>
  );
}

function TotalsCards({
  total,
  purchased,
  owned,
}: {
  total: Totals;
  purchased: number;
  owned: number;
}) {
  const done = purchased + owned;
  return (
    <section aria-label="Totais" className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total gasto até agora" value={brl(total.spent)} />
        <Stat label="Estimado total" value={brl(total.estimated)} />
        <Stat
          label="Falta comprar"
          value={brl(total.remaining)}
          hint={
            total.without_price > 0
              ? `+ ${total.without_price} ${total.without_price === 1 ? 'item' : 'itens'} sem preço`
              : undefined
          }
        />
      </div>
      <Card>
        <ProgressBar value={done} max={total.items} label="Itens prontos" />
        <p className="text-moss mt-2 text-sm">
          {done} de {total.items} {total.items === 1 ? 'item pronto' : 'itens prontos'}
          {owned > 0 && ` · ${owned} já tínhamos`} · {total.missing} faltando
        </p>
      </Card>
    </section>
  );
}

const th = 'px-3 py-3 font-bold whitespace-nowrap';
const num = 'px-3 py-3 text-right whitespace-nowrap tabular-nums';

function RoomsTable({
  rows,
  total,
  onOpen,
}: {
  rows: RoomSummary[];
  total: Totals;
  onOpen: (row: RoomSummary) => void;
}) {
  return (
    <Card padding="none" className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left text-sm">
        <caption className="sr-only">Resumo por cômodo</caption>
        <thead className="text-moss border-beige border-b text-xs tracking-wider uppercase">
          <tr>
            <th className={`${th} pl-5 lg:pl-6`}>Cômodo</th>
            <th className={`${th} text-right`}>Estimado</th>
            <th className={`${th} text-right`}>Já gasto</th>
            <th className={`${th} text-right`}>Falta comprar</th>
            <th className={`${th} pr-5 text-right lg:pr-6`}>Itens faltando</th>
          </tr>
        </thead>
        <tbody className="divide-beige divide-y">
          {rows.map((row) => {
            const Icon = roomIcon(row.name);
            return (
              <tr
                key={row.room_id}
                className="hover:bg-background/70 transition-colors duration-150"
              >
                <td className="py-2 pr-3 pl-3 lg:pl-4">
                  <OpenButton label={`Ver itens de ${row.name}`} onClick={() => onOpen(row)}>
                    <Icon className="text-moss size-4 shrink-0" />
                    {row.name}
                  </OpenButton>
                </td>
                <td className={num}>{brl(row.estimated)}</td>
                <td className={num}>{brl(row.spent)}</td>
                <td className={num}>{brl(row.remaining)}</td>
                <td className={`${num} pr-5 lg:pr-6`}>{row.missing}</td>
              </tr>
            );
          })}
        </tbody>
        <TotalRow total={total} cells={[total.estimated, total.spent, total.remaining]} />
      </table>
    </Card>
  );
}

function PriorityTable({
  rows,
  total,
  onOpen,
}: {
  rows: PrioritySummary[];
  total: Totals;
  onOpen: (row: PrioritySummary) => void;
}) {
  return (
    <Card padding="none" className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-sm">
        <caption className="sr-only">Resumo por prioridade</caption>
        <thead className="text-moss border-beige border-b text-xs tracking-wider uppercase">
          <tr>
            <th className={`${th} pl-5 lg:pl-6`}>Prioridade</th>
            <th className={`${th} text-right`}>Falta comprar</th>
            <th className={`${th} text-right`}>Itens faltando</th>
            <th className={`${th} pr-5 text-right lg:pr-6`}>Sem preço</th>
          </tr>
        </thead>
        <tbody className="divide-beige divide-y">
          {rows.map((row) => (
            <tr
              key={row.priority}
              className="hover:bg-background/70 transition-colors duration-150"
            >
              <td className="py-2 pr-3 pl-3 lg:pl-4">
                <OpenButton
                  label={`Ver itens de prioridade ${PRIORITY_LABEL[row.priority].toLowerCase()}`}
                  onClick={() => onOpen(row)}
                >
                  <PriorityChip priority={row.priority} />
                </OpenButton>
              </td>
              <td className={num}>{brl(row.remaining)}</td>
              <td className={num}>{row.missing}</td>
              <td className={`${num} pr-5 lg:pr-6`}>{row.without_price}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-beige border-t-2 font-extrabold">
          <tr>
            <th scope="row" className="py-3 pr-3 pl-5 lg:pl-6">
              Total
            </th>
            <td className={num}>{brl(total.remaining)}</td>
            <td className={num}>{total.missing}</td>
            <td className={`${num} pr-5 lg:pr-6`}>{total.without_price}</td>
          </tr>
        </tfoot>
      </table>
    </Card>
  );
}

function TotalRow({ total, cells }: { total: Totals; cells: string[] }) {
  return (
    <tfoot className="border-beige border-t-2 font-extrabold">
      <tr>
        <th scope="row" className="py-3 pr-3 pl-5 lg:pl-6">
          Total
        </th>
        {cells.map((value, index) => (
          <td key={index} className={num}>
            {brl(value)}
          </td>
        ))}
        <td className={`${num} pr-5 lg:pr-6`}>{total.missing}</td>
      </tr>
    </tfoot>
  );
}

/** Abre a lista de itens da linha. Botão de verdade (teclado e leitor de tela). */
function OpenButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="group hover:bg-lime/40 focus-visible:outline-moss inline-flex items-center gap-2 rounded-full px-2 py-1 font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2"
    >
      {children}
      <span
        aria-hidden="true"
        className="text-moss transition-transform duration-150 motion-safe:group-hover:translate-x-0.5"
      >
        ›
      </span>
    </button>
  );
}

type Selection =
  { kind: 'priority'; id: Priority; title: string } | { kind: 'room'; id: string; title: string };

const STATUS_ORDER = (item: Item) => (item.already_owned ? 2 : item.purchased ? 1 : 0);

/** Pop-up com os itens de uma prioridade ou de um cômodo: pendentes primeiro. */
function ItemsDialog({ selection, onClose }: { selection: Selection; onClose: () => void }) {
  const location = useLocation();
  const items = useItems();
  const rooms = useRooms();
  const roomName = new Map(rooms.data?.map((r) => [r.id, r.name]));
  const list = (items.data ?? [])
    .filter((item) =>
      selection.kind === 'priority'
        ? item.priority === selection.id && !item.already_owned
        : item.room_id === selection.id,
    )
    .sort((a, b) => STATUS_ORDER(a) - STATUS_ORDER(b) || a.name.localeCompare(b.name, 'pt-BR'));
  const missing = list.filter((i) => !i.purchased && !i.already_owned).length;

  return (
    <Dialog title={selection.title} onClose={onClose}>
      {items.isPending ? (
        <LoadingState />
      ) : items.error ? (
        <ErrorState error={items.error} />
      ) : list.length === 0 ? (
        <EmptyState title="Nenhum item aqui" />
      ) : (
        <>
          <p className="text-moss mb-3 text-sm">
            {list.length} {list.length === 1 ? 'item' : 'itens'} · {missing} faltando
          </p>
          <ul className="divide-beige divide-y">
            {list.map((item) => (
              <li key={item.id}>
                <Link
                  to={`/itens/${item.id}`}
                  state={{ back: `/resumo${location.search}` }}
                  className="hover:bg-background -mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors duration-150"
                >
                  <ItemCheckbox
                    checked={item.purchased}
                    owned={item.already_owned}
                    name={item.name}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate font-semibold ${item.purchased ? 'text-moss line-through' : ''}`}
                    >
                      {item.name}
                      {item.quantity > 1 && (
                        <span className="text-moss font-normal"> × {item.quantity}</span>
                      )}
                    </span>
                    <span className="text-moss block truncate text-sm">
                      {selection.kind === 'priority'
                        ? roomName.get(item.room_id)
                        : PRIORITY_LABEL[item.priority]}
                    </span>
                  </span>
                  <span className="text-right text-sm whitespace-nowrap tabular-nums">
                    {item.already_owned ? (
                      <span className="text-moss">Já temos</span>
                    ) : item.purchased ? (
                      <span className="text-moss">Pago {brl(item.paid_price)}</span>
                    ) : item.estimated_price ? (
                      brl(sumMoney([item.estimated_price]) * item.quantity)
                    ) : (
                      <span className="bg-beige text-evergreen rounded-full px-2 py-0.5 text-xs font-semibold">
                        Sem preço
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}

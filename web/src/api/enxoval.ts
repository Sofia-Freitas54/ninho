import { apiFetch } from './client';
import type {
  Item,
  ItemCreate,
  ItemUpdate,
  Priority,
  Room,
  RoomCreate,
  RoomUpdate,
  Summary,
} from './types';

export type ItemSort =
  | 'position'
  | 'name'
  | 'priority'
  | '-priority'
  | 'estimated_price'
  | '-estimated_price'
  | 'planned_date'
  | '-planned_date'
  | 'created_at'
  | '-created_at';

export type ItemFilters = {
  room_id?: string;
  purchased?: boolean;
  priority?: Priority[];
  q?: string;
  sort?: ItemSort;
};

export function itemsQueryString(filters: ItemFilters = {}): string {
  const params = new URLSearchParams();
  if (filters.room_id) params.set('room_id', filters.room_id);
  if (filters.purchased !== undefined) params.set('purchased', String(filters.purchased));
  for (const p of filters.priority ?? []) params.append('priority', p);
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.sort && filters.sort !== 'position') params.set('sort', filters.sort);
  const text = params.toString();
  return text ? `?${text}` : '';
}

const auth = { auth: true } as const;

export type DeleteRoomOptions = { items?: 'move' | 'delete'; move_to?: string };

export const roomsApi = {
  list: () => apiFetch<Room[]>('/rooms', auth),
  create: (data: RoomCreate) => apiFetch<Room>('/rooms', { ...auth, method: 'POST', body: data }),
  update: (id: string, data: RoomUpdate) =>
    apiFetch<Room>(`/rooms/${id}`, { ...auth, method: 'PATCH', body: data }),
  reorder: (ids: string[]) =>
    apiFetch<Room[]>('/rooms/order', { ...auth, method: 'PUT', body: { ids } }),
  remove: (id: string, options: DeleteRoomOptions = {}) => {
    const params = new URLSearchParams();
    if (options.items) params.set('items', options.items);
    if (options.move_to) params.set('move_to', options.move_to);
    const qs = params.toString();
    return apiFetch<void>(`/rooms/${id}${qs ? `?${qs}` : ''}`, { ...auth, method: 'DELETE' });
  },
};

export const itemsApi = {
  list: (filters: ItemFilters = {}) => apiFetch<Item[]>(`/items${itemsQueryString(filters)}`, auth),
  get: (id: string) => apiFetch<Item>(`/items/${id}`, auth),
  create: (data: ItemCreate) => apiFetch<Item>('/items', { ...auth, method: 'POST', body: data }),
  update: (id: string, data: ItemUpdate) =>
    apiFetch<Item>(`/items/${id}`, { ...auth, method: 'PATCH', body: data }),
  remove: (id: string) => apiFetch<void>(`/items/${id}`, { ...auth, method: 'DELETE' }),
};

export const summaryApi = {
  get: () => apiFetch<Summary>('/summary', auth),
};

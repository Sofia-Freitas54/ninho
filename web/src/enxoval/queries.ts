import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { itemsApi, roomsApi, type DeleteRoomOptions, type ItemFilters } from '../api/enxoval';
import type { ItemCreate, ItemUpdate, RoomCreate, RoomUpdate } from '../api/types';

/** Chaves do cache. Mudou item ou cômodo: invalida os dois (as contagens dependem dos itens). */
export const keys = {
  rooms: ['rooms'] as const,
  items: (filters: ItemFilters = {}) => ['items', filters] as const,
  allItems: ['items'] as const,
  item: (id: string) => ['item', id] as const,
};

export const useRooms = () => useQuery({ queryKey: keys.rooms, queryFn: roomsApi.list });

export const useItems = (filters: ItemFilters = {}) =>
  useQuery({ queryKey: keys.items(filters), queryFn: () => itemsApi.list(filters) });

export const useItem = (id: string | undefined) =>
  useQuery({
    queryKey: keys.item(id ?? ''),
    queryFn: () => itemsApi.get(id!),
    enabled: Boolean(id),
  });

function useInvalidateEnxoval() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.rooms }),
      queryClient.invalidateQueries({ queryKey: keys.allItems }),
      queryClient.invalidateQueries({ queryKey: ['item'] }),
    ]);
}

export function useCreateItem() {
  const invalidate = useInvalidateEnxoval();
  return useMutation({
    mutationFn: (data: ItemCreate) => itemsApi.create(data),
    onSuccess: invalidate,
  });
}

export function useUpdateItem(id: string) {
  const invalidate = useInvalidateEnxoval();
  return useMutation({
    mutationFn: (data: ItemUpdate) => itemsApi.update(id, data),
    onSuccess: invalidate,
  });
}

export function useDeleteItem() {
  const invalidate = useInvalidateEnxoval();
  return useMutation({ mutationFn: (id: string) => itemsApi.remove(id), onSuccess: invalidate });
}

export function useCreateRoom() {
  const invalidate = useInvalidateEnxoval();
  return useMutation({
    mutationFn: (data: RoomCreate) => roomsApi.create(data),
    onSuccess: invalidate,
  });
}

export function useUpdateRoom() {
  const invalidate = useInvalidateEnxoval();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: RoomUpdate }) => roomsApi.update(id, data),
    onSuccess: invalidate,
  });
}

export function useReorderRooms() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => roomsApi.reorder(ids),
    onSuccess: (rooms) => queryClient.setQueryData(keys.rooms, rooms),
  });
}

export function useDeleteRoom() {
  const invalidate = useInvalidateEnxoval();
  return useMutation({
    mutationFn: ({ id, options }: { id: string; options?: DeleteRoomOptions }) =>
      roomsApi.remove(id, options),
    onSuccess: invalidate,
  });
}

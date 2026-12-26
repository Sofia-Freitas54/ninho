import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  itemsApi,
  roomsApi,
  summaryApi,
  type DeleteRoomOptions,
  type ItemFilters,
} from '../api/enxoval';
import type { ItemCreate, ItemUpdate, RoomCreate, RoomUpdate } from '../api/types';
import { useToast } from '../toast/ToastContext';
import { useNotifiedMutation } from '../toast/useNotifiedMutation';
import { errorMessage } from '../api/errors';

/** Chaves do cache. Mudou item ou cômodo: recarrega os dois (as contagens dependem dos itens). */
export const keys = {
  rooms: ['rooms'] as const,
  items: (filters: ItemFilters = {}) => ['items', filters] as const,
  allItems: ['items'] as const,
  item: (id: string) => ['item', id] as const,
  summary: ['summary'] as const,
};

const ENXOVAL = [keys.rooms, keys.allItems, ['item'], keys.summary];

export const useRooms = () => useQuery({ queryKey: keys.rooms, queryFn: roomsApi.list });

export const useSummary = () => useQuery({ queryKey: keys.summary, queryFn: summaryApi.get });

export const useItems = (filters: ItemFilters = {}) =>
  useQuery({ queryKey: keys.items(filters), queryFn: () => itemsApi.list(filters) });

export const useItem = (id: string | undefined) =>
  useQuery({
    queryKey: keys.item(id ?? ''),
    queryFn: () => itemsApi.get(id!),
    enabled: Boolean(id),
  });

export const useCreateItem = () =>
  useNotifiedMutation({
    mutationFn: (data: ItemCreate) => itemsApi.create(data),
    invalidate: ENXOVAL,
    success: (item) => `“${item.name}” adicionado.`,
  });

export const useUpdateItem = (id: string) =>
  useNotifiedMutation({
    mutationFn: (data: ItemUpdate) => itemsApi.update(id, data),
    invalidate: ENXOVAL,
    success: (item) => `“${item.name}” atualizado.`,
  });

export const useDeleteItem = () =>
  useNotifiedMutation({
    mutationFn: ({ id }: { id: string; name: string }) => itemsApi.remove(id),
    invalidate: ENXOVAL,
    success: (_, { name }) => `“${name}” excluído.`,
  });

export const useCreateRoom = () =>
  useNotifiedMutation({
    mutationFn: (data: RoomCreate) => roomsApi.create(data),
    invalidate: ENXOVAL,
    success: (room) => `Cômodo “${room.name}” criado.`,
  });

export const useUpdateRoom = () =>
  useNotifiedMutation({
    mutationFn: ({ id, data }: { id: string; data: RoomUpdate }) => roomsApi.update(id, data),
    invalidate: ENXOVAL,
    success: (room) => `Cômodo “${room.name}” atualizado.`,
  });

export const useDeleteRoom = () =>
  useNotifiedMutation({
    mutationFn: ({ id, options }: { id: string; name: string; options?: DeleteRoomOptions }) =>
      roomsApi.remove(id, options),
    invalidate: ENXOVAL,
    success: (_, { name }) => `Cômodo “${name}” excluído.`,
  });

/** Reordenar mostra a ordem nova na hora e desfaz se a API recusar. */
export function useReorderRooms() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (ids: string[]) => roomsApi.reorder(ids),
    onSuccess: (rooms) => {
      queryClient.setQueryData(keys.rooms, rooms);
      void queryClient.invalidateQueries({ queryKey: keys.summary });
      toast.success('Ordem dos cômodos salva.');
    },
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey: keys.rooms });
      toast.error(errorMessage(error));
    },
  });
}

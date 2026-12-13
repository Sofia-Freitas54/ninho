import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';

import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { PillRadioGroup, SelectField, SwitchField, TextAreaField } from '../components/Fields';
import { ErrorState, LoadingState } from '../components/States';
import { TextField } from '../components/TextField';
import { useCreateItem, useItem, useRooms, useUpdateItem } from '../enxoval/queries';
import { PRIORITY_LABEL } from '../lib/format';
import { emptyForm, formToApi, itemFormSchema, itemToForm, type ItemFormValues } from '../lib/item';

const FORM_ID = 'item-form';
const PRIORITIES = (['alta', 'media', 'baixa'] as const).map((value) => ({
  value,
  label: PRIORITY_LABEL[value],
}));

/** Novo item (/itens/novo) e editar item (/itens/:id), em pop-up sobre a lista. */
export default function ItemForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [search] = useSearchParams();
  const rooms = useRooms();
  const item = useItem(id);
  const create = useCreateItem();
  const update = useUpdateItem(id ?? '');
  const editing = Boolean(id);

  // Volta para onde estava: a lista (com os filtros) ou outra tela, como o Resumo
  const back = state as { from?: string; back?: string } | null;
  const close = () =>
    back?.back ? navigate(back.back) : navigate({ pathname: '/', search: back?.from ?? '' });

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: emptyForm(search.get('comodo') ?? ''),
  });
  const { errors } = form.formState;

  // Carregou o item (editar) ou os cômodos (novo, sem cômodo escolhido): preenche
  useEffect(() => {
    if (item.data) form.reset(itemToForm(item.data));
  }, [item.data, form]);
  useEffect(() => {
    if (!editing && !form.getValues('room_id') && rooms.data?.[0]) {
      form.setValue('room_id', rooms.data[0].id);
    }
  }, [editing, rooms.data, form]);

  const mutation = editing ? update : create;
  const submit = form.handleSubmit((values) => {
    const body = formToApi(values);
    if (editing) update.mutate(body, { onSuccess: close });
    else create.mutate({ ...body, purchased: false }, { onSuccess: close });
  });
  const priority = useWatch({ control: form.control, name: 'priority' });
  const owned = useWatch({ control: form.control, name: 'already_owned' });

  const footer = (
    <>
      <Button variant="secondary" onClick={close}>
        Cancelar
      </Button>
      <Button type="submit" form={FORM_ID} loading={mutation.isPending}>
        {editing ? 'Salvar' : 'Adicionar item'}
      </Button>
    </>
  );

  return (
    <Dialog title={editing ? 'Editar item' : 'Novo item'} onClose={close} footer={footer}>
      {rooms.isPending || (editing && item.isPending) ? (
        <LoadingState />
      ) : rooms.isError || (editing && item.isError) ? (
        <ErrorState error={rooms.error ?? item.error} />
      ) : (
        <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-5">
          <TextField
            label="Nome do item"
            placeholder="Ex.: Jogo de panelas"
            error={errors.name?.message}
            {...form.register('name')}
          />

          <SelectField label="Cômodo" error={errors.room_id?.message} {...form.register('room_id')}>
            {rooms.data?.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </SelectField>

          <SwitchField
            label="Já temos este item"
            description="Conta como pronto no enxoval e fica fora do gasto."
            {...form.register('already_owned')}
          />

          <div className="grid grid-cols-2 gap-4">
            {!owned && (
              <TextField
                label="Valor estimado (R$)"
                inputMode="decimal"
                placeholder="0,00"
                error={errors.estimated_price?.message}
                {...form.register('estimated_price')}
              />
            )}
            <TextField
              label="Quantidade"
              type="number"
              inputMode="numeric"
              min={1}
              error={errors.quantity?.message}
              {...form.register('quantity')}
            />
          </div>

          {!owned && (
            <>
              <TextField
                label="Data prevista"
                type="date"
                error={errors.planned_date?.message}
                {...form.register('planned_date')}
              />

              <TextField
                label="Link da loja"
                type="url"
                inputMode="url"
                placeholder="https://"
                error={errors.store_url?.message}
                {...form.register('store_url')}
              />

              <TextField
                label="Loja física (compra presencial)"
                placeholder="Ex.: Tok&Stok do shopping"
                maxLength={200}
                error={errors.store_name?.message}
                {...form.register('store_name')}
              />

              <PillRadioGroup
                legend="Prioridade"
                options={PRIORITIES}
                value={priority}
                inputProps={form.register('priority')}
              />
            </>
          )}

          <TextAreaField
            label="Observações"
            placeholder="Cor, tamanho, marca…"
            error={errors.notes?.message}
            {...form.register('notes')}
          />
        </form>
      )}
    </Dialog>
  );
}

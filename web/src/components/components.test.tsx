import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { Button, ButtonLink, IconButton } from './Button';
import { Card } from './Card';
import { SelectField, TextAreaField } from './Fields';
import { ItemCheckbox } from './ItemCheckbox';
import { PriorityChip } from './PriorityChip';
import { ProgressBar } from './ProgressBar';
import { SegmentedControl } from './SegmentedControl';
import { EmptyState } from './States';
import { StoreLink } from './StoreLink';

describe('componentes', () => {
  it('botão carregando fica desabilitado', () => {
    render(<Button loading>Salvar</Button>);
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  it('link com cara de botão e botão de ícone com nome', () => {
    render(
      <MemoryRouter>
        <ButtonLink to="/itens/novo">Novo item</ButtonLink>
        <IconButton label="Fechar">x</IconButton>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Novo item' })).toHaveAttribute('href', '/itens/novo');
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeInTheDocument();
  });

  it('card, vazio e barra de progresso', () => {
    render(
      <>
        <Card as="section" aria-label="Resumo">
          oi
        </Card>
        <EmptyState title="Nada aqui">Explicação</EmptyState>
        <ProgressBar value={1} max={3} label="Comprados" />
      </>,
    );
    expect(screen.getByRole('region', { name: 'Resumo' })).toHaveTextContent('oi');
    expect(screen.getByText('Nada aqui')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Comprados' })).toHaveAttribute(
      'aria-valuenow',
      '33',
    );
  });

  it('filtro em pílulas avisa a escolha', async () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="Filtro"
        value="a"
        onChange={onChange}
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: 'A' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'B' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('campos com rótulo e erro', () => {
    render(
      <>
        <SelectField label="Cômodo" error="Escolha o cômodo.">
          <option>Sala</option>
        </SelectField>
        <TextAreaField label="Observações" />
      </>,
    );
    expect(screen.getByLabelText('Cômodo')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Escolha o cômodo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Observações').tagName).toBe('TEXTAREA');
  });

  it('prioridade, caixinha de comprado e link da loja', () => {
    render(
      <>
        <PriorityChip priority="alta" />
        <ItemCheckbox checked name="Panela" />
        <StoreLink url="https://loja.com" />
      </>,
    );
    expect(screen.getByText('Alta')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Panela: comprado' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver loja/ })).toHaveAttribute('target', '_blank');
  });
});

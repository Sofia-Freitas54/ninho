import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useToast } from './ToastContext';
import { ToastProvider } from './ToastProvider';

function Demo() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast.success('Item salvo.')}>sucesso</button>
      <button onClick={() => toast.error('Deu ruim.')}>erro</button>
      <button
        onClick={() =>
          toast.show({
            tone: 'info',
            message: 'Com ação',
            duration: 0,
            action: {
              label: 'Fazer',
              onClick: () => document.body.setAttribute('data-feito', '1'),
            },
          })
        }
      >
        acao
      </button>
    </>
  );
}

const setup = () =>
  render(
    <ToastProvider>
      <Demo />
    </ToastProvider>,
  );

afterEach(() => vi.useRealTimers());

describe('avisos (toast)', () => {
  it('sucesso aparece e some sozinho em 4 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setup();
    await userEvent.click(screen.getByText('sucesso'));
    expect(screen.getByRole('status')).toHaveTextContent('Item salvo.');

    await act(() => vi.advanceTimersByTimeAsync(4000));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('erro usa alerta e fecha no X', async () => {
    setup();
    await userEvent.click(screen.getByText('erro'));
    expect(screen.getByRole('alert')).toHaveTextContent('Deu ruim.');

    await userEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('empilha no máximo 3 e o botão de ação fecha o aviso', async () => {
    setup();
    for (let i = 0; i < 4; i++) await userEvent.click(screen.getByText('sucesso'));
    expect(screen.getAllByRole('status')).toHaveLength(3);

    await userEvent.click(screen.getByText('acao'));
    await userEvent.click(screen.getByRole('button', { name: 'Fazer' }));
    expect(document.body).toHaveAttribute('data-feito', '1');
    expect(screen.queryByText('Com ação')).not.toBeInTheDocument();
  });
});

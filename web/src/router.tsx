import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';

import { RequireAuth, RequireGuest } from './auth/guards';
import { AppLayout } from './layout/AppLayout';
import Cadastro from './pages/Cadastro';
import ConfirmarEmail from './pages/ConfirmarEmail';
import ConfirmeSeuEmail from './pages/ConfirmeSeuEmail';
import CriarSenha from './pages/CriarSenha';
import Entrar from './pages/Entrar';
import EsqueciSenha from './pages/EsqueciSenha';
import Comodos from './pages/Comodos';
import ItemForm from './pages/ItemForm';
import Itens from './pages/Itens';
import RedefinirSenha from './pages/RedefinirSenha';
import Resumo from './pages/Resumo';
import Root from './Root';

export const routes: RouteObject[] = [
  {
    element: <Root />,
    children: [
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              {
                path: '/',
                element: <Itens />,
                // O formulário de item abre em pop-up por cima da lista
                children: [
                  { path: 'itens/novo', element: <ItemForm /> },
                  { path: 'itens/:id', element: <ItemForm /> },
                ],
              },
              { path: '/comodos', element: <Comodos /> },
              { path: '/resumo', element: <Resumo /> },
            ],
          },
          { path: '/criar-senha', element: <CriarSenha /> },
        ],
      },
      {
        element: <RequireGuest />,
        children: [
          { path: '/entrar', element: <Entrar /> },
          { path: '/cadastro', element: <Cadastro /> },
          { path: '/confirme-seu-email', element: <ConfirmeSeuEmail /> },
          { path: '/esqueci-senha', element: <EsqueciSenha /> },
        ],
      },
      // Abertas pelo link do e-mail: funcionam logado ou não
      { path: '/confirmar-email', element: <ConfirmarEmail /> },
      { path: '/redefinir-senha', element: <RedefinirSenha /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);

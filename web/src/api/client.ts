/**
 * Cliente da API do Ninho.
 *
 * - Token de acesso (15 min) fica só em memória.
 * - Refresh token (30 dias) fica no localStorage por enquanto, para a sessão sobreviver
 *   a um recarregar da página. (Quando houver domínio próprio, trocar por cookie httpOnly.)
 * - Em um 401, renova os tokens uma vez (com uma única chamada mesmo se vários pedidos
 *   falharem juntos) e repete o pedido.
 */

export const API_PREFIX = '/api/v1';
const REFRESH_KEY = 'ninho.refreshToken';

export type TokenPair = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  must_change_password: boolean;
};

export type SessionEvent = 'logged-out' | 'password-change-required' | 'tokens-changed';
type Listener = (event: SessionEvent) => void;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly problems: string[];
  readonly retryAfter: number | null;

  constructor(
    status: number,
    code: string,
    message: string,
    options: { problems?: string[]; retryAfter?: number | null } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.problems = options.problems ?? [];
    this.retryAfter = options.retryAfter ?? null;
  }
}

let accessToken: string | null = null;
const listeners = new Set<Listener>();

function emit(event: SessionEvent) {
  listeners.forEach((listener) => listener(event));
}

export const session = {
  getAccessToken: () => accessToken,
  getRefreshToken: () => localStorage.getItem(REFRESH_KEY),
  hasSession: () => accessToken !== null || localStorage.getItem(REFRESH_KEY) !== null,
  setTokens(pair: Pick<TokenPair, 'access_token' | 'refresh_token'>) {
    accessToken = pair.access_token;
    localStorage.setItem(REFRESH_KEY, pair.refresh_token);
    emit('tokens-changed');
  },
  clear() {
    const had = session.hasSession();
    accessToken = null;
    localStorage.removeItem(REFRESH_KEY);
    if (had) emit('logged-out');
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

type ErrorBody = {
  detail?:
    | { code?: string; message?: string; problems?: string[]; retry_after?: number }
    | { msg?: string; loc?: (string | number)[] }[]
    | string;
};

async function toApiError(response: Response): Promise<ApiError> {
  let body: ErrorBody = {};
  try {
    body = (await response.json()) as ErrorBody;
  } catch {
    // corpo vazio ou não-JSON
  }
  const retryHeader = response.headers.get('Retry-After');
  const retryAfter = retryHeader ? Number(retryHeader) : null;
  const detail = body.detail;

  if (Array.isArray(detail)) {
    // 422 do FastAPI: erro de validação dos campos
    return new ApiError(response.status, 'validation_error', 'Confira os dados informados.', {
      problems: detail.map((d) => d.msg ?? '').filter(Boolean),
    });
  }
  if (detail && typeof detail === 'object') {
    return new ApiError(
      response.status,
      detail.code ?? 'unknown_error',
      detail.message ?? 'Algo deu errado.',
      { problems: detail.problems, retryAfter: detail.retry_after ?? retryAfter },
    );
  }
  return new ApiError(response.status, 'unknown_error', 'Algo deu errado.', { retryAfter });
}

let refreshing: Promise<boolean> | null = null;

/** Troca o refresh token por um par novo. Devolve false (e encerra a sessão) se não der. */
export function refreshTokens(): Promise<boolean> {
  if (refreshing) return refreshing;
  const refreshToken = session.getRefreshToken();
  if (!refreshToken) return Promise.resolve(false);

  refreshing = (async () => {
    try {
      const response = await fetch(`${API_PREFIX}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!response.ok) {
        // 401: sessão expirou. Outros erros (rede, 500): também sai, por segurança.
        session.clear();
        return false;
      }
      session.setTokens((await response.json()) as TokenPair);
      return true;
    } catch {
      return false; // sem rede: mantém o refresh para tentar depois
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Manda o token de acesso e renova a sessão quando precisar. */
  auth?: boolean;
};

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = false } = options;

  if (auth && !session.getAccessToken() && session.getRefreshToken()) {
    await refreshTokens();
  }

  const send = () => {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = session.getAccessToken();
    if (auth && token) headers.Authorization = `Bearer ${token}`;
    return fetch(`${API_PREFIX}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };

  let response = await send();
  if (response.status === 401 && auth && session.getRefreshToken()) {
    if (await refreshTokens()) response = await send();
  }

  if (!response.ok) {
    const error = await toApiError(response);
    if (error.code === 'password_change_required') emit('password-change-required');
    if (auth && response.status === 401) session.clear();
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

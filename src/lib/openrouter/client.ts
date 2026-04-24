import { OpenRouterError } from './types';

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

/**
 * 构造带鉴权 header 的 OpenRouter 请求。
 * 注意：apiKey 由调用方传入，此模块不直接读 store，便于在 worker / 无 React 环境复用。
 */
export interface OpenRouterClientOptions {
  apiKey?: string;
  referer?: string;
  title?: string;
}

function buildHeaders(opts: OpenRouterClientOptions & { contentType?: string }) {
  const h: Record<string, string> = {};
  if (opts.contentType !== null) {
    h['Content-Type'] = opts.contentType ?? 'application/json';
  }
  if (opts.apiKey) h['Authorization'] = `Bearer ${opts.apiKey}`;
  // OpenRouter 建议提供，便于他们排名
  h['HTTP-Referer'] = opts.referer ?? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  h['X-Title'] = opts.title ?? 'AI Playground';
  return h;
}

async function handleResponse(res: Response) {
  if (res.ok) return res;
  let errPayload: unknown;
  const text = await res.text();
  try {
    errPayload = JSON.parse(text);
  } catch {
    errPayload = text;
  }
  const msg =
    (typeof errPayload === 'object' && errPayload !== null && 'error' in errPayload
      ? ((errPayload as { error?: { message?: string } }).error?.message ?? '')
      : '') || res.statusText;
  throw new OpenRouterError(msg || `HTTP ${res.status}`, res.status, undefined, errPayload);
}

export async function orFetch(
  path: string,
  init: RequestInit = {},
  opts: OpenRouterClientOptions = {}
): Promise<Response> {
  const url = path.startsWith('http') ? path : `${OPENROUTER_BASE_URL}${path}`;
  const contentType = init.body instanceof FormData ? null : undefined;
  const res = await fetch(url, {
    ...init,
    headers: {
      ...buildHeaders({ ...opts, contentType: contentType === null ? undefined : contentType }),
      ...(init.headers || {}),
    },
  });
  return handleResponse(res);
}

export async function orJson<T>(
  path: string,
  init: RequestInit = {},
  opts: OpenRouterClientOptions = {}
): Promise<T> {
  const res = await orFetch(path, init, opts);
  return (await res.json()) as T;
}

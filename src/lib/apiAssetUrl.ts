/**
 * Converte o caminho de arquivo que a API devolve (ex.: `comercios/16/imagens/x.png`) em URL
 * que o navegador consegue abrir.
 *
 * A API guarda o caminho relativo à pasta `wwwroot` dela. Sem a barra inicial, o navegador
 * resolvia o caminho contra a rota atual (`/estabelecimento/comercios/...`) e recebia o
 * `index.html` do front, então a logo aparecia quebrada. Com a barra, o pedido vai para
 * `/comercios/...`, que o Vercel (vercel.json) e o Vite (vite.config.ts) repassam para a API.
 */
export function resolveApiAssetUrl(path: string | null | undefined): string | undefined {
  const trimmed = (path ?? '').trim();
  if (!trimmed || trimmed === 'string') return undefined;
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  return `/${trimmed.replace(/\\/g, '/').replace(/^\/+/, '')}`;
}

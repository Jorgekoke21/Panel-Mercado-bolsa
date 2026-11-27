import type { Locale } from "@/i18n/messages";

const ORIGINS = [
  { path: /^\/$/, label: ["Panel", "Dashboard"], params: [] },
  { path: /^\/company\/([A-Z0-9]+(?:[.-][A-Z0-9]+)*)(?:\/(news|business|ai|technical|earnings|financials|valuation|peers))?$/, label: ["Empresa", "Company"], params: ["read", "learn", "view"] },
  { path: /^\/sector\/[a-z0-9-]+$/, label: ["Sector", "Sector"], params: ["range", "view", "sort", "dir", "page"] },
  { path: /^\/industry\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/, label: ["Industria", "Industry"], params: ["range"] },
  { path: /^\/index\/[a-z0-9-]+$/, label: ["Índice", "Index"], params: ["range"] },
  { path: /^\/commodities$/, label: ["Materias primas", "Commodities"], params: ["view"] },
  { path: /^\/commodity\/[a-z0-9-]+$/, label: ["Ficha de materia prima", "Commodity profile"], params: ["section"] },
  { path: /^\/news$/, label: ["Pulso global", "World Pulse"], params: ["view", "node"] },
  { path: /^\/world$/, label: ["Mundo", "World"], params: [] },
  { path: /^\/watchlist$/, label: ["Seguimiento", "Watchlist"], params: [] },
  { path: /^\/ask$/, label: ["Pregunta a MarketRadar", "Ask MarketRadar"], params: ["q"] },
] as const;

const COMPANY_SECTIONS = { news: ["Noticias", "News"], business: ["Negocio", "Business"], ai: ["IA", "AI"], technical: ["Técnico", "Technical"], earnings: ["Resultados", "Earnings"], financials: ["Finanzas", "Financials"], valuation: ["Valoración", "Valuation"], peers: ["Comparables", "Peers"] } as const;

export function eventOrigin(value: unknown, locale: Locale) {
  if (typeof value !== "string" || value.length > 4096) return null;
  const queryStart = value.indexOf("?");
  const path = queryStart === -1 ? value : value.slice(0, queryStart);
  for (const origin of ORIGINS) {
    const match = path.match(origin.path);
    if (!match) continue;
    const query = new URLSearchParams(queryStart === -1 ? "" : value.slice(queryStart + 1));
    const allowed = new URLSearchParams();
    for (const key of origin.params) {
      const entry = query.get(key);
      if (entry) allowed.set(key, entry);
    }
    const language = locale === "es" ? 0 : 1;
    const section = match[2] as keyof typeof COMPANY_SECTIONS | undefined;
    const label = match[1] ? [match[1], section && COMPANY_SECTIONS[section][language]].filter(Boolean).join(" · ") : origin.label[language];
    return { href: allowed.size ? `${path}?${allowed}` : path, label };
  }
  return null;
}

export function eventPath(id: string, origin?: string) {
  const path = `/news/event/${id}`;
  const from = eventOrigin(origin, "en");
  return from ? `${path}?${new URLSearchParams({ from: from.href })}` : path;
}

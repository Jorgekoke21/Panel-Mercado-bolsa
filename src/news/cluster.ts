import type { EventType, ProcessedArticle } from "@/domain/news";
import type { NodeKey } from "@/knowledge/types";
import { isSpecificNode, primaryCompany } from "./process";
import { eventTypeDef } from "./taxonomy";

/**
 * Clustering ARTÍCULO → EVENTO.
 *
 * Dos niveles de deduplicación:
 *   1. Artículo (antes de llegar aquí): URL canónica idéntica ⇒ se descarta; titular normalizado
 *      idéntico en 48 h ⇒ republicación (sindicación), se suma a la fila existente sin crear otra.
 *   2. Evento (aquí): artículos distintos que cuentan el mismo hecho se agrupan.
 *
 * Similitud artículo–evento (0–1):
 *   text   = solapamiento PONDERADO de tokens del titular con el evento (peso ≈ IDF: "stocks",
 *            "market" o "China" pesan poco; "export", "curbs", "Nvidia" pesan mucho)
 *   entity = solapamiento de entidades específicas (empresas, materias primas, industrias…)
 *   type   = 1 mismo tipo · 0.6 tipo secundario · 0.4 misma familia · 0 distinto
 *
 * La firma de comparación corresponde siempre al primer artículo. Las publicaciones siguientes
 * no amplían la ventana desde ese ancla ni incorporan nuevos términos que permitan encadenar hechos.
 * Cada documento oficial tiene su propio evento. Un titular de prensa requiere coincidencia léxica.
 */
export interface EventSeed {
  id: string;
  isNew: boolean;
  type: EventType;
  secondaryTypes: EventType[];
  tokenCounts: Map<string, number>;
  entities: Set<NodeKey>;
  primaryCompany: NodeKey | null;
  firstSeenAt: number;
  lastSeenAt: number;
  languages: Set<string>;
  articleCount: number;
  officialDocument: boolean;
  anchorTitle: string;
}

export interface SerializedSeed {
  tokens: Record<string, number>;
  entities: string[];
  primaryCompany: string | null;
  languages: string[];
  officialDocument?: boolean;
  anchorTitle?: string;
  anchorType?: EventType;
  anchorSecondaryTypes?: EventType[];
}

export function serializeSeed(seed: EventSeed): SerializedSeed {
  // Se guardan los 40 tokens más frecuentes: suficiente para comparar y acotado en tamaño.
  const top = [...seed.tokenCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40);
  return { tokens: Object.fromEntries(top), entities: [...seed.entities].slice(0, 30), primaryCompany: seed.primaryCompany, languages: [...seed.languages], officialDocument: seed.officialDocument, anchorTitle: seed.anchorTitle, anchorType: seed.type, anchorSecondaryTypes: seed.secondaryTypes };
}

export function deserializeSeed(
  row: { id: string; type: EventType; secondaryTypes: EventType[]; firstSeenAt: string; lastSeenAt: string; articleCount: number },
  s: SerializedSeed,
): EventSeed {
  return {
    id: row.id,
    isNew: false,
    type: s.anchorType ?? row.type,
    secondaryTypes: s.anchorSecondaryTypes ?? row.secondaryTypes,
    tokenCounts: new Map(Object.entries(s.tokens ?? {})),
    entities: new Set((s.entities ?? []) as NodeKey[]),
    primaryCompany: (s.primaryCompany as NodeKey | null) ?? null,
    firstSeenAt: Date.parse(row.firstSeenAt),
    lastSeenAt: Date.parse(row.lastSeenAt),
    languages: new Set(s.languages ?? []),
    articleCount: row.articleCount,
    officialDocument: s.officialDocument ?? true,
    anchorTitle: s.anchorTitle ?? "",
  };
}

export const NEWS_CLUSTER_VERSION = "news-rules-2026.11.26";
export const NEWS_CLUSTER_WINDOW_MS = 48 * 3_600_000;
const MARKET_WINDOW_MS = 12 * 3_600_000;
const DIRECTOR_WINDOW_MS = 24 * 3_600_000;
const CORRECTION = /\b(?:correction|corrected|retraction|retracted|denies|denied|correcci[oó]n|rectifica|desmiente)\b/i;
const DIRECTOR_DEPARTURE = /\b(?:resign\w*|depart\w*|retir\w*|step(?:s|ped)? down|oust\w*|dismiss\w*|fired|dimit\w*|renunci\w*|destitu\w*)\b/i;
const DIRECTOR_APPOINTMENT = /\b(?:return\w*|rejoin\w*|reappoint\w*|appoint\w*|reincorpora\w*|nombr\w*)\b/i;
const MARKET_FALL = /\b(?:falls?|fell|drop\w*|declin\w*|tumbles?|cae\w*|baja\w*)\b/i;
const MARKET_RISE = /\b(?:ris\w*|rose|jump\w*|gains?|climb\w*|sube\w*|avanza\w*)\b/i;

type ClusterArticle = Pick<ProcessedArticle, "tier" | "title" | "publishedAt" | "canonicalUrl" | "language"> & {
  signals: Pick<ProcessedArticle["signals"], "type" | "secondaryTypes" | "tokens" | "links">;
};

export interface Similarity {
  score: number;
  text: number;
  entity: number;
  type: number;
  shared: number;
  rule: "text" | "text_entity" | null;
}

function specificEntities(article: ClusterArticle): NodeKey[] {
  return article.signals.links.filter((l) => l.relation === "DIRECT" && isSpecificNode(l.node) && !l.node.startsWith("index:")).map((l) => l.node);
}

export class TokenWeights {
  private readonly df = new Map<string, number>();
  private docs = 0;

  add(tokens: Iterable<string>) {
    this.docs++;
    for (const t of new Set(tokens)) this.df.set(t, (this.df.get(t) ?? 0) + 1);
  }

  weight(token: string): number {
    const df = this.df.get(token) ?? 0;
    // IDF suavizado; los números pesan un poco menos (fechas, cifras genéricas).
    const idf = Math.log(1 + (this.docs + 1) / (df + 1));
    return /^\d+$/.test(token) ? idf * 0.6 : idf;
  }
}

function typeCompat(a: EventType, aSecondary: readonly EventType[], seed: EventSeed): number {
  if (a === seed.type) return 1;
  if (aSecondary.includes(seed.type) || seed.secondaryTypes.includes(a)) return 0.6;
  if (eventTypeDef(a).family === eventTypeDef(seed.type).family) return 0.4;
  return 0;
}

export function similarity(article: ClusterArticle, seed: EventSeed, weights: TokenWeights): Similarity {
  const tokens = article.signals.tokens;
  let inter = 0;
  let total = 0;
  for (const t of tokens) {
    const w = weights.weight(t);
    total += w;
    if (seed.tokenCounts.has(t)) inter += w;
  }
  // Fracción del contenido informativo del titular presente en el evento, penalizada si el evento es mucho más amplio.
  const anchorWeight = [...seed.tokenCounts.keys()].reduce((sum, token) => sum + weights.weight(token), 0);
  const text = total + anchorWeight > 0 ? (2 * inter) / (total + anchorWeight) : 0;

  const ents = specificEntities(article);
  const shared = ents.filter((e) => seed.entities.has(e)).length;
  const entity = ents.length && seed.entities.size ? shared / Math.min(ents.length, seed.entities.size) : 0;
  const type = typeCompat(article.signals.type, article.signals.secondaryTypes, seed);
  const score = 0.55 * text + 0.3 * entity + 0.15 * type;

  const subject = primaryCompany(article);
  let rule: Similarity["rule"] = null;
  const corporate = eventTypeDef(article.signals.type).corporate || eventTypeDef(seed.type).corporate;
  const anchor = seed.anchorTitle;
  const against = (a: RegExp, b: RegExp) => (a.test(article.title) && b.test(anchor)) || (b.test(article.title) && a.test(anchor));
  if (seed.officialDocument || article.tier === 1 || CORRECTION.test(article.title) || CORRECTION.test(anchor)
    || (corporate && (!subject || subject !== seed.primaryCompany || type !== 1))
    || (corporate && against(DIRECTOR_DEPARTURE, DIRECTOR_APPOINTMENT))
    || (article.signals.type === "MARKET_MOVE" && against(MARKET_FALL, MARKET_RISE))) return { score, text, entity, type, shared, rule };
  if (text >= 0.73 && type >= 0.4) rule = "text";
  else if (text >= 0.6 && shared >= 1 && entity >= 0.5 && type === 1) rule = "text_entity";
  return { score, text, entity, type, shared, rule };
}

function seedFromArticle(id: string, article: ClusterArticle): EventSeed {
  const t = Date.parse(article.publishedAt);
  return {
    id,
    isNew: true,
    type: article.signals.type,
    secondaryTypes: [...article.signals.secondaryTypes],
    tokenCounts: new Map(article.signals.tokens.map((tok) => [tok, 1])),
    entities: new Set(specificEntities(article)),
    primaryCompany: primaryCompany(article),
    firstSeenAt: t,
    lastSeenAt: t,
    languages: new Set(article.language ? [article.language] : []),
    articleCount: 1,
    officialDocument: article.tier === 1,
    anchorTitle: article.title.slice(0, 500),
  };
}

function absorb(seed: EventSeed, article: ClusterArticle) {
  const t = Date.parse(article.publishedAt);
  seed.lastSeenAt = Math.max(seed.lastSeenAt, t);
  seed.articleCount++;
  seed.primaryCompany ??= primaryCompany(article);
}

export interface ClusterResult {
  /** Índice del artículo (en la lista de entrada) ⇒ id del evento (existente o "new:n"). */
  assignments: Map<number, string>;
  seeds: Map<string, EventSeed>;
  merges: { article: number; event: string; similarity: Similarity }[];
}

/**
 * Asigna artículos relevantes a eventos existentes o nuevos. Determinista: mismo input ⇒ mismo resultado
 * (orden por fecha y URL).
 */
export function clusterArticles(articles: readonly ClusterArticle[], existing: readonly EventSeed[]): ClusterResult {
  const seeds = new Map<string, EventSeed>(existing.map((s) => [s.id, s]));
  const weights = new TokenWeights();
  for (const s of existing) weights.add(s.tokenCounts.keys());
  for (const a of articles) weights.add(a.signals.tokens);

  const order = articles.map((a, i) => ({ a, i })).sort((x, y) => Date.parse(x.a.publishedAt) - Date.parse(y.a.publishedAt) || x.a.canonicalUrl.localeCompare(y.a.canonicalUrl));
  const assignments = new Map<number, string>();
  const merges: ClusterResult["merges"] = [];
  let next = 0;
  for (const { a, i } of order) {
    const t = Date.parse(a.publishedAt);
    let best: { seed: EventSeed; sim: Similarity } | null = null;
    for (const seed of seeds.values()) {
      const limit = a.signals.type === "MARKET_MOVE" ? MARKET_WINDOW_MS
        : eventTypeDef(a.signals.type).corporate ? DIRECTOR_WINDOW_MS : NEWS_CLUSTER_WINDOW_MS;
      if (t < seed.firstSeenAt || t - seed.firstSeenAt > limit) continue;
      const sim = similarity(a, seed, weights);
      if (!sim.rule) continue;
      if (!best || sim.score > best.sim.score) best = { seed, sim };
    }
    if (best) {
      absorb(best.seed, a);
      assignments.set(i, best.seed.id);
      merges.push({ article: i, event: best.seed.id, similarity: best.sim });
    } else {
      const id = `new:${next++}`;
      seeds.set(id, seedFromArticle(id, a));
      assignments.set(i, id);
    }
  }
  return { assignments, seeds, merges };
}

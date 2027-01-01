export function projectHref(path: string, projectId: string | null | undefined, params?: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  if (projectId) search.set("proyek", projectId);
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value) search.set(key, value);
  }
  const query = search.toString();
  return query.length > 0 ? `${path}?${query}` : path;
}

/** Pantau routes that share the dashboard analysis window (`rentang`, `sumber`). */
export const PANTAU_NAV_WINDOW_PATHS = new Set([
  "/dasbor",
  "/sebutan",
  "/banding",
  "/laporan",
  "/perlu-perhatian",
  "/belum-yakin",
  "/pengumpulan",
]);

export type PantauWindow = {
  rentang?: string;
  sumber?: string;
};

/** Read shared window params from the current URL query (only explicit values). */
export function pantauWindowFromQuery(query: {
  rentang?: string;
  sumber?: string;
  source?: string;
}): PantauWindow | undefined {
  const rentang = query.rentang?.trim() || undefined;
  const sumber = (query.sumber ?? query.source)?.trim() || undefined;
  if (!rentang && !sumber) return undefined;
  return {
    ...(rentang ? { rentang } : {}),
    ...(sumber ? { sumber } : {}),
  };
}

/** Explicit Pantau window query params for handoff links (sidebar and Ringkasan body). */
export function pantauHandoffParams(window?: PantauWindow): Record<string, string | undefined> {
  if (!window) return {};
  const params: Record<string, string | undefined> = {};
  if (window.rentang) params.rentang = window.rentang;
  if (window.sumber) params.sumber = window.sumber;
  return params;
}

function pantauNavParams(window?: PantauWindow): Record<string, string | undefined> | undefined {
  const params = pantauHandoffParams(window);
  return Object.keys(params).length > 0 ? params : undefined;
}

export function pantauNavHref(path: string, projectId: string | null | undefined, window?: PantauWindow): string {
  if (!PANTAU_NAV_WINDOW_PATHS.has(path)) {
    return projectHref(path, projectId);
  }
  return projectHref(path, projectId, pantauNavParams(window));
}

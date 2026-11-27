import { getRepositories } from "@/data/registry";
import { EVENT_BATCH_LIMIT, EVENT_ID_PATTERN } from "@/lib/watchlist";

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("ids") ?? "";
  if (!raw || raw.length > EVENT_BATCH_LIMIT * 37) return Response.json({ error: "Invalid event IDs" }, { status: 400 });
  const ids = [...new Set(raw.toLowerCase().split(","))];
  if (ids.length > EVENT_BATCH_LIMIT || ids.some((id) => !EVENT_ID_PATTERN.test(id))) {
    return Response.json({ error: "Invalid event IDs" }, { status: 400 });
  }
  try {
    const events = await getRepositories().news.eventUpdates(ids);
    return Response.json(events, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Updates unavailable" }, { status: 503 });
  }
}

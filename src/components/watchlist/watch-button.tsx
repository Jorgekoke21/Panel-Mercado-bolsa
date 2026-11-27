"use client";

import { useEffect, useState } from "react";
import { Bookmark } from "lucide-react";
import { buttonClass } from "@/components/ui/styles";
import { useI18n } from "@/i18n/provider";
import { normalizeWatchTarget, watchKey, type WatchTarget } from "@/lib/watchlist";
import { markEventSeen, setWatched, useWatchlist } from "./store";

export function WatchButton({ target, compact = false, markSeen = false }: { target: WatchTarget; compact?: boolean; markSeen?: boolean }) {
  const { locale } = useI18n();
  const es = locale === "es";
  const { entries, ready } = useWatchlist();
  const validTarget = normalizeWatchTarget(target);
  const saved = validTarget !== null && entries.some((entry) => watchKey(entry) === watchKey(validTarget));
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const { href, eventUpdatedAt } = target;
  useEffect(() => {
    if (markSeen && saved && eventUpdatedAt) void markEventSeen(href, eventUpdatedAt).catch(() => {});
  }, [markSeen, saved, href, eventUpdatedAt]);
  if (!validTarget) return null;
  const action = saved ? (es ? "Quitar de Seguimiento" : "Remove from Watchlist") : (es ? "Guardar en Seguimiento" : "Save to Watchlist");
  const label = saved ? (es ? "Guardado" : "Saved") : (target.kind === "view" ? (es ? "Seguir vista" : "Follow view") : (es ? "Guardar" : "Save"));
  return (
    <span className="relative z-[1] inline-flex shrink-0 flex-col items-start">
      <button
        type="button"
        className={buttonClass("ghost", "sm", compact ? "size-8 border-transparent px-0" : "h-8")}
        aria-label={`${action} · ${target.title}`}
        aria-pressed={saved}
        title={action}
        disabled={!ready || pending}
        onClick={async () => {
          setFailed(false);
          setPending(true);
          try { await setWatched(validTarget, !saved); } catch { setFailed(true); }
          finally { setPending(false); }
        }}
      >
        <Bookmark size={15} fill={saved ? "currentColor" : "none"} aria-hidden />
        {!compact && label}
      </button>
      {failed && <span role="alert" className="absolute right-0 top-full z-10 mt-1 w-40 rounded-ctl border border-border-strong bg-surface p-1.5 text-xs text-negative">{es ? "El navegador no pudo guardar el cambio." : "Your browser could not save the change."}</span>}
    </span>
  );
}

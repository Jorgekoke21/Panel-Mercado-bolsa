"use client";

import { useEffect, useState } from "react";
import { getMessages, type Locale } from "@/i18n/messages";
export interface BusinessAnchor { id: string; label: string }
export function BusinessNavigation({ items, locale }: { items: BusinessAnchor[]; locale: Locale }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) { if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top); else visible.delete(entry.target.id); }
      const first = [...visible].sort((a, b) => a[1] - b[1])[0];
      if (first) setActive(first[0]);
    }, { rootMargin: "-110px 0px -35% 0px", threshold: 0 });
    const observed = new Set<Element>();
    const discover = () => { for (const item of items) { const node = document.getElementById(item.id); if (node && !observed.has(node)) { observed.add(node); observer.observe(node); } } };
    discover();
    // A translated events section may stream after the rest of the business profile.
    const updates = new MutationObserver(discover);
    updates.observe(document.getElementById("main") ?? document.body, { childList: true, subtree: true });
    return () => { observer.disconnect(); updates.disconnect(); };
  }, [items]);
  return <nav aria-label={getMessages(locale).business.navigation} className="business-sticky-nav">
    {items.map((item) => <a key={item.id} href={`#${item.id}`} onClick={() => setActive(item.id)} aria-current={active === item.id ? "location" : undefined} className={`shrink-0 rounded-ctl border-2 px-3 py-2 text-xs font-bold ${active === item.id ? "border-border-brand bg-brand-yellow text-ink" : "border-transparent hover:bg-surface-hover"}`}>{item.label}</a>)}
  </nav>;
}

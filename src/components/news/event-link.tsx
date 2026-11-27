"use client";

import { Suspense, type ComponentProps } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { eventOrigin, eventPath } from "@/lib/event-routes";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { eventId: string };

function ContextualLink({ eventId, ...props }: Props) {
  const pathname = usePathname();
  const query = useSearchParams();
  // Related stories retain the original entry point throughout the reading flow.
  const origin = pathname?.startsWith("/news/event/")
    ? eventOrigin(query?.get("from"), "en")?.href
    : pathname ? pathname + (query?.size ? `?${query}` : "") : undefined;
  return <Link {...props} href={eventPath(eventId, origin)} />;
}

export function EventLink({ eventId, ...props }: Props) {
  return <Suspense fallback={<Link {...props} href={eventPath(eventId)} />}>
    <ContextualLink eventId={eventId} {...props} />
  </Suspense>;
}

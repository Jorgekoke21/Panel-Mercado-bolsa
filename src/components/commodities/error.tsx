"use client";
import { commodityCopy } from "@/i18n/commodities";
import { useI18n } from "@/i18n/provider";
import { buttonClass } from "@/components/ui/styles";
export function CommodityError({ reset }: { reset: () => void }) {
  const { locale } = useI18n(), c = commodityCopy(locale);
  return <div role="alert" className="space-y-3 p-5"><p>{c.error}</p><button className={buttonClass("secondary")} onClick={reset}>{c.retry}</button></div>;
}

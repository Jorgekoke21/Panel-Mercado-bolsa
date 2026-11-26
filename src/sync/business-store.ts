import "server-only";
import type { MarketRadarSupabase } from "@/data/supabase/server-client";
import { businessProfileSchema, type BusinessProfile } from "@/domain/business";
import type { Json } from "@/data/supabase/database.types";
import type { BusinessStore } from "./business-job";

export class SupabaseBusinessStore implements BusinessStore {
  constructor(private db: MarketRadarSupabase) {}
  async read(companyId: string) {
    const { data, error } = await this.db.from("company_business_profiles").select("profile").eq("company_id", companyId).maybeSingle();
    if (error) throw new Error(`Business storage read: ${error.code}`);
    if (!data?.profile) return null;
    return businessProfileSchema.parse(data.profile);
  }
  async write(profile: BusinessProfile, checkedAt: string) {
    businessProfileSchema.parse(profile);
    // Conservative UTF-8 ceiling also includes source quotes and translations.
    if (Buffer.byteLength(JSON.stringify(profile), "utf8") > 90000) throw new Error("Business profile exceeds compact storage budget");
    const { error } = await this.db.from("company_business_profiles").upsert({ company_id: profile.companyId, profile: profile as unknown as Json, status: profile.status, checked_at: checkedAt, last_error: null });
    if (error) throw new Error(`Business storage write: ${error.code}`);
  }
  async failure(companyId: string, status: "failed" | "unsupported", reason: string, checkedAt: string) {
    // Omit profile from UPSERT: preserve last good profile on failed refresh.
    const { error } = await this.db.from("company_business_profiles").upsert({ company_id: companyId, status, checked_at: checkedAt, last_error: reason.slice(0, 500) });
    if (error) throw new Error(`Business storage status: ${error.code}`);
  }
  async checked(companyId: string, status: "partial" | "ready", checkedAt: string) {
    const { error } = await this.db.from("company_business_profiles").update({ status, checked_at: checkedAt, last_error: null }).eq("company_id", companyId);
    if (error) throw new Error(`Business storage freshness: ${error.code}`);
  }
}

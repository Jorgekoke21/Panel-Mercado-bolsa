import "server-only";
import { businessProfileSchema, type BusinessProfileState } from "@/domain/business";
import type { BusinessRepository } from "@/data/repositories/business-repository";
import type { MarketRadarSupabase } from "./server-client";

export class SupabaseBusinessRepository implements BusinessRepository {
  constructor(private db: MarketRadarSupabase) {}
  async get(companyId: string): Promise<BusinessProfileState> {
    const { data, error } = await this.db.from("company_business_profiles").select("profile,status,checked_at,last_error").eq("company_id", companyId).maybeSingle();
    if (error) {
      // Deploying UI before its migration is safe, but operational errors are not reported as empty data.
      if (error.code === "PGRST205" || error.code === "42P01") return { profile: null, status: "unavailable", checkedAt: null, error: "storage_unavailable" };
      throw new Error(`Business profile read: ${error.code}`);
    }
    if (!data) return { profile: null, status: "pending", checkedAt: null, error: null };
    const parsed = businessProfileSchema.safeParse(data.profile);
    const valid = parsed.success && parsed.data.companyId === companyId;
    return { profile: valid ? parsed.data : null, status: valid ? data.status as BusinessProfileState["status"] : data.profile ? "failed" : data.status as BusinessProfileState["status"], checkedAt: data.checked_at, error: data.last_error ? "ingestion_failed" : data.profile && !valid ? "invalid_profile" : null };
  }
}

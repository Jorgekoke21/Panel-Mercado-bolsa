import type { BusinessProfileState } from "@/domain/business";
export interface BusinessRepository { get(companyId: string): Promise<BusinessProfileState> }

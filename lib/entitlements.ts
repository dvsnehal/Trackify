// Seam for freemium and lab plans (§7). Everything is free and unlimited in v1.
// null = unlimited.
export type Plan = { id: string; max_profiles: number | null; max_reports_per_month: number | null };

export function maxProfiles(plan: Plan): number | null {
  return plan.max_profiles;
}

export function canAddProfile(plan: Plan, currentProfiles: number): boolean {
  return plan.max_profiles === null || currentProfiles < plan.max_profiles;
}

export function canUpload(plan: Plan, reportsThisMonth: number): boolean {
  return plan.max_reports_per_month === null || reportsThisMonth < plan.max_reports_per_month;
}

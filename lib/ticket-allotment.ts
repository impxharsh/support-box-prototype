export const PRIMARY_CATEGORIES = [
  { value: "ACCOUNT", label: "Account & Profile" },
  { value: "JOBS", label: "Jobs & Applications" },
  { value: "ASSESSMENTS", label: "Assessments & IDE" },
  { value: "POLICIES", label: "Policies & Support" },
] as const;

export const PRIMARY_CATEGORY_VALUES = [
  "ACCOUNT",
  "JOBS",
  "ASSESSMENTS",
  "POLICIES",
] as const;

export const LEGACY_CATEGORY_VALUES = ["TECH", "OPS", "GENERAL"] as const;

export const ALL_CATEGORY_VALUES = [
  "ACCOUNT",
  "JOBS",
  "ASSESSMENTS",
  "POLICIES",
  "TECH",
  "OPS",
  "GENERAL",
] as const;

export type PrimaryCategory = (typeof PRIMARY_CATEGORY_VALUES)[number];
export type LegacyCategory = (typeof LEGACY_CATEGORY_VALUES)[number];
export type CategoryValue = (typeof ALL_CATEGORY_VALUES)[number];

export const CATEGORY_LABELS: Record<CategoryValue, string> = {
  ACCOUNT: "Account & Profile",
  JOBS: "Jobs & Applications",
  ASSESSMENTS: "Assessments & IDE",
  POLICIES: "Policies & Support",
  TECH: "Tech (Legacy)",
  OPS: "Ops (Legacy)",
  GENERAL: "General (Legacy)",
};

export function getCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category as CategoryValue] ?? category;
}

export function isLegacyCategory(category: string): boolean {
  return (LEGACY_CATEGORY_VALUES as readonly string[]).includes(category);
}

export function toPrimaryCategory(category: string): PrimaryCategory {
  if ((PRIMARY_CATEGORY_VALUES as readonly string[]).includes(category)) {
    return category as PrimaryCategory;
  }
  if (category === "TECH") return "ASSESSMENTS";
  if (category === "OPS") return "JOBS";
  return "POLICIES";
}

export const TICKET_STATUS_VALUES = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
] as const;

export type TicketStatus = (typeof TICKET_STATUS_VALUES)[number];

export const ACTIVE_TICKET_STATUSES = ["OPEN", "IN_PROGRESS"] as const;

export const TICKET_PRIORITY_VALUES = [
  "URGENT",
  "HIGH",
  "MEDIUM",
  "LOW",
] as const;

export type TicketPriority = (typeof TICKET_PRIORITY_VALUES)[number];

const URGENT_PATTERN =
  /\b(outage|service down|site down|locked out|active test|live exam|live assessment|during exam|during test|ide crash|proctor|security|breach|unauthorized|data loss|data leak|payment|billing|charged|critical|emergency)\b/;

const HIGH_PATTERN =
  /\b(login|sso|sign in|can't log in|cannot log in|2fa|otp|password reset|submission error|submit error|failed to submit|deadline today|due today|expires today|application mistake|wrong resume|withdrawn|crash|blocked|error)\b/;

export function deriveTicketPriority(
  category: string,
  title: string,
  description: string
): TicketPriority {
  const text = `${title} ${description}`.toLowerCase();

  if (URGENT_PATTERN.test(text)) {
    return "URGENT";
  }

  if (HIGH_PATTERN.test(text)) {
    return "HIGH";
  }

  if (category === "POLICIES" || category === "GENERAL") {
    return "LOW";
  }

  return "MEDIUM";
}

const SLA_HOURS_BY_PRIORITY: Record<string, number> = {
  URGENT: 4,
  HIGH: 12,
  MEDIUM: 24,
  NORMAL: 24,
  LOW: 48,
};

export function computeSlaDueAt(
  priority: string,
  fromDate: Date = new Date()
): Date {
  const hours = SLA_HOURS_BY_PRIORITY[priority] ?? 24;
  return new Date(fromDate.getTime() + hours * 60 * 60 * 1000);
}

export type AssigneeCandidate = {
  id: string;
  lastAssignedAt: Date | null;
};

export function pickNextAssignee<T extends AssigneeCandidate>(
  candidates: readonly T[],
  openCountById: Record<string, number>
): T | null {
  if (candidates.length === 0) {
    return null;
  }

  const sorted = [...candidates].sort((a, b) => {
    const countDiff = (openCountById[a.id] ?? 0) - (openCountById[b.id] ?? 0);
    if (countDiff !== 0) return countDiff;

    if (a.lastAssignedAt === null && b.lastAssignedAt !== null) return -1;
    if (a.lastAssignedAt !== null && b.lastAssignedAt === null) return 1;
    if (a.lastAssignedAt !== null && b.lastAssignedAt !== null) {
      const timeDiff =
        a.lastAssignedAt.getTime() - b.lastAssignedAt.getTime();
      if (timeDiff !== 0) return timeDiff;
    }

    return a.id.localeCompare(b.id);
  });

  return sorted[0] ?? null;
}

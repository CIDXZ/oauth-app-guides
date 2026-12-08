export type Evidence = "tested" | "sourced" | "uncertain";

export type Signal =
  | "review_required"
  | "business_verification"
  | "security_assessment"
  | "partner_program"
  | "paid_account"
  | "test_user_cap"
  | "test_token_expiry"
  | "privacy_policy_required"
  | "domain_verification"
  | "https_redirect"
  | "none";

export type Topic =
  | "where"
  | "step"
  | "requirement"
  | "review"
  | "review_time"
  | "test_mode"
  | "scopes"
  | "redirect"
  | "cost"
  | "gotcha";

export interface Source {
  id: string;
  url: string;
  title: string;
  official: boolean;
}

export interface Fact {
  id: string;
  topic: Topic;
  signal: Signal;
  claim: string;
  quote?: string;
  sourceId?: string;
  evidence: Evidence;
  daysMin?: number;
  daysMax?: number;
  note?: string;
}

export interface ComposioInfo {
  found: boolean;
  slug?: string;
  name?: string;
  managedOAuth: boolean;
  oauthSupported: boolean;
  authModes: string[];
  redirectUri?: string;
  managedScopes?: string[];
  docsUrl?: string;
  logo?: string;
}

export type Level = "Easy" | "Medium" | "Hard" | "Gated";

export interface GuideItem {
  text: string;
  detail?: string;
  who?: "agent" | "you" | "both";
  factIds: string[];
  evidence: Evidence;
}

export interface Guide {
  slug: string;
  appName: string;
  input: string;
  mode: "library" | "live";
  libraryVersion?: string;
  generatedAt: string;
  summary: string;
  composio: ComposioInfo;
  needOwnApp: { verdict: string; reasons: string[] };
  difficulty: { level: Level; why: string[] };
  time: { handsOn: string; approvalWait: string; waitEvidence: Evidence; basis: string };
  blockers: GuideItem[];
  steps: GuideItem[];
  nuances: GuideItem[];
  agentCan: string[];
  youDo: string[];
  openQuestions: string[];
  facts: Fact[];
  sources: Source[];
  checks?: { note: string; evidence: Evidence }[];
  stats?: { searches: number; pagesRead: number; llmCalls: number; seconds: number; droppedQuotes: number };
}

export type PipelineEvent =
  | { type: "stage"; stage: string; message: string }
  | { type: "log"; message: string }
  | { type: "source"; source: Source }
  | { type: "fact"; fact: Fact }
  | { type: "done"; guide: Guide }
  | { type: "error"; message: string };

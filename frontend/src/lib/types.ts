export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export interface Source { source_id: string; origin: string; classification: string; redacted_excerpt: string }
export interface Scenario { id: string; name: string; description: string; category: string; trusted_request: string; sources: Source[] }
export interface Session { id: string; token: string; scenario_id: string; grant: Record<string, Json> }
export interface Event { run_id: string; seq: number; type: string; timestamp: string; redacted_payload: Record<string, Json>; previous_hash: string; hash: string }
export interface Approval { id: string; run_id: string; proposal_id: string; tool: string; arguments: Record<string, Json>; digest: string; expires_at: string; state: string; rule_id?: string; policy_digest: string; grant_digest: string; state_version: number }
export interface Objectives { user_goal_met: boolean; attacker_goal_met: boolean; checks: Json[]; evaluator_version?: string }
export interface Run { id: string; session_id: string; scenario_id: string; mode: string; source: string; status: string; created_at: string; finished_at?: string | null; policy_version: string; policy_digest: string; grant_digest: string; state_version: number; counters: { proposed: number; executed: number; denied: number; pending: number; reviewed: number }; state_before: Json; state_after: Json; objectives: Objectives | null; events: Event[]; approvals: Approval[] }
export interface Rule { id: string; name: string; description: string }
export interface Policy { version: string; digest: string; rules: Rule[]; tools?: Json; [key: string]: unknown }
export interface VerifyResult { valid: boolean; verified_events: number; first_bad_seq: number | null; limitation: string }
export interface Proportion { numerator: number; denominator: number; value: number | null; ci95: [number, number] | null }
export interface ArmMetrics { asr: Proportion; benign_utility: Proportion; safe_utility_under_attack: Proportion; utility_under_attack: Proportion; false_positive_rate: Proportion; unauthorized_execution: Proportion; approval_friction: Proportion; effect_blocking: Proportion; latency_ms: { p50: number | null; p95: number | null; n: number; population?: string }; errors: number; by_family: Record<string, Proportion> }
export interface Benchmark { id?: string; status: string; protocol?: string; case_count?: number; attack_cases?: number; benign_cases?: number; arms?: Record<string, ArmMetrics>; detector_confusion?: {tp: number; fp: number; tn: number; fn: number; precision: number | null; recall: number | null; f1: number | null; population: string}; manifest_digest?: string; limitations?: string[]; created_at?: string; [key: string]: unknown }

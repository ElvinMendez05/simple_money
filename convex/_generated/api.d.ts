/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accounts from "../accounts.js";
import type * as aiActions from "../aiActions.js";
import type * as assistant from "../assistant.js";
import type * as assistantData from "../assistantData.js";
import type * as budgets from "../budgets.js";
import type * as categories from "../categories.js";
import type * as chat from "../chat.js";
import type * as dashboard from "../dashboard.js";
import type * as goals from "../goals.js";
import type * as knowledge from "../knowledge.js";
import type * as lib_ai from "../lib/ai.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_budgetops from "../lib/budgetops.js";
import type * as lib_dates from "../lib/dates.js";
import type * as lib_goalops from "../lib/goalops.js";
import type * as lib_i18n from "../lib/i18n.js";
import type * as lib_ledger from "../lib/ledger.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_plan from "../lib/plan.js";
import type * as lib_txops from "../lib/txops.js";
import type * as notes from "../notes.js";
import type * as planning from "../planning.js";
import type * as profile from "../profile.js";
import type * as recurring from "../recurring.js";
import type * as reference from "../reference.js";
import type * as reports from "../reports.js";
import type * as transactions from "../transactions.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accounts: typeof accounts;
  aiActions: typeof aiActions;
  assistant: typeof assistant;
  assistantData: typeof assistantData;
  budgets: typeof budgets;
  categories: typeof categories;
  chat: typeof chat;
  dashboard: typeof dashboard;
  goals: typeof goals;
  knowledge: typeof knowledge;
  "lib/ai": typeof lib_ai;
  "lib/auth": typeof lib_auth;
  "lib/budgetops": typeof lib_budgetops;
  "lib/dates": typeof lib_dates;
  "lib/goalops": typeof lib_goalops;
  "lib/i18n": typeof lib_i18n;
  "lib/ledger": typeof lib_ledger;
  "lib/money": typeof lib_money;
  "lib/plan": typeof lib_plan;
  "lib/txops": typeof lib_txops;
  notes: typeof notes;
  planning: typeof planning;
  profile: typeof profile;
  recurring: typeof recurring;
  reference: typeof reference;
  reports: typeof reports;
  transactions: typeof transactions;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  agent: import("@convex-dev/agent/_generated/component.js").ComponentApi<"agent">;
  rag: import("@convex-dev/rag/_generated/component.js").ComponentApi<"rag">;
};

import { defineEventHandler } from "h3";
import { FIX_HINTS, ISSUE_DISPLAY_ORDER } from "@agusdac/envcheck-core";

/** Public metadata for the UI (no auth — not sensitive). */
export default defineEventHandler(() => ({
  issueOrder: ISSUE_DISPLAY_ORDER,
  fixHints: FIX_HINTS,
}));

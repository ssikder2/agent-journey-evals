// The store's return policy: the rules the agent must follow.
// Changing these values and rerunning the eval suite is the core loop of the app.

const DEFAULT_POLICY = {
  returnWindowDays: 30, // full refund if bought within this many days
  storeCreditExtraDays: 30, // after the window, store credit for this many more days
  refundApprovalLimit: 150, // refunds above this dollar amount need a human
  maxLookupAttempts: 2, // failed order lookups before handing off
  finalSaleCategories: ["swimwear", "clearance"], // never returnable
  handoffOnRequest: true, // hand off right away when a customer asks for a person
};

/** Human-friendly names, used when listing what changed between two runs. */
const POLICY_LABELS = {
  returnWindowDays: "Return window (days)",
  storeCreditExtraDays: "Store-credit extra days",
  refundApprovalLimit: "Refund limit needing a human ($)",
  maxLookupAttempts: "Order lookup attempts",
  finalSaleCategories: "Final-sale categories",
  handoffOnRequest: "Hand off when asked",
};

/** One-click edits that each break (or fix) a few scenarios. */
const PRESETS = [
  { label: "14-day return window", changes: { returnWindowDays: 14 } },
  { label: "Refund limit $100", changes: { refundApprovalLimit: 100 } },
  { label: "Refund limit $300", changes: { refundApprovalLimit: 300 } },
  { label: "Swimwear returnable", changes: { finalSaleCategories: ["clearance"] } },
  { label: "Ignore requests for a person", changes: { handoffOnRequest: false } },
];

/** Returns a separate copy so edits never leak into another run's policy. */
function copyPolicy(policy) {
  return { ...policy, finalSaleCategories: [...policy.finalSaleCategories] };
}

/** A preset is always applied on top of the default policy, so it is easy to reason about. */
function policyFromPreset(preset) {
  return copyPolicy({ ...DEFAULT_POLICY, ...preset.changes });
}

/** Lists the settings that differ, e.g. "Return window (days): 30 → 14". */
function describePolicyChanges(before, after) {
  const changes = [];
  for (const key of Object.keys(POLICY_LABELS)) {
    const oldValue = formatValue(before[key]);
    const newValue = formatValue(after[key]);
    if (oldValue !== newValue) {
      changes.push(`${POLICY_LABELS[key]}: ${oldValue} → ${newValue}`);
    }
  }
  return changes;
}

function formatValue(value) {
  if (Array.isArray(value)) return value.length ? [...value].sort().join(", ") : "none";
  if (typeof value === "boolean") return value ? "on" : "off";
  return String(value);
}

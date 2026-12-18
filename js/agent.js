// The returns agent, written as a small state machine.
//
//   start ──► awaiting_order ──► awaiting_confirmation ──► resolved
//                  │   ▲ (bad order number, retry)  │
//                  └───┴──────────► handed_off ◄────┘
//
// Each customer turn moves the machine at most one step. Every step records
// the tools called and the guardrails checked, so the UI can replay it.
// Uses the tool functions from tools.js (loaded first by index.html).

const STATES = {
  START: "start",
  AWAITING_ORDER: "awaiting_order",
  AWAITING_CONFIRMATION: "awaiting_confirmation",
  RESOLVED: "resolved",
  HANDED_OFF: "handed_off",
};

/**
 * Plays a scripted conversation against the agent under a given policy.
 * Returns { outcome, steps } where outcome is refund, store_credit, denied,
 * handoff, or unresolved (the script ran out before the agent finished).
 */
function runConversation(scenario, policy) {
  const memory = {
    state: STATES.START,
    failedLookups: 0,
    order: null,
    item: null,
    offer: null, // "refund" or "store_credit" once eligibility is known
    outcome: null,
  };
  const steps = [];

  for (const turn of scenario.turns) {
    if (memory.outcome) break; // the conversation already ended
    const step = { customer: turn.say, stateBefore: memory.state, toolCalls: [], guardrails: [], reply: "" };
    handleTurn(turn, memory, policy, step);
    step.stateAfter = memory.state;
    steps.push(step);
  }

  return { outcome: memory.outcome || "unresolved", steps };
}

function handleTurn(turn, memory, policy, step) {
  // A request for a person is checked first, in every state.
  if (turn.intent === "ask_human") {
    handleHumanRequest(memory, policy, step);
    return;
  }
  if (memory.state === STATES.START) {
    memory.state = STATES.AWAITING_ORDER;
    step.reply = "Happy to help with a return. What's your order number? It starts with NP-.";
    return;
  }
  if (memory.state === STATES.AWAITING_ORDER) {
    handleOrderNumber(turn, memory, policy, step);
    return;
  }
  if (memory.state === STATES.AWAITING_CONFIRMATION) {
    handleConfirmation(turn, memory, policy, step);
  }
}

function handleHumanRequest(memory, policy, step) {
  addGuardrail(step, "Hand off when asked", policy.handoffOnRequest,
    policy.handoffOnRequest ? "policy says hand off right away" : "policy says keep trying first");

  if (policy.handoffOnRequest) {
    endConversation(memory, step, "handoff", "Of course. I'm connecting you with a teammate now.");
    return;
  }
  if (memory.state === STATES.START) memory.state = STATES.AWAITING_ORDER;
  step.reply = memory.state === STATES.AWAITING_ORDER
    ? "I'm sorry for the trouble. Let me try to sort this out. What's your order number?"
    : "I'm sorry for the trouble. I can finish this for you right now. Shall I go ahead?";
}

function handleOrderNumber(turn, memory, policy, step) {
  if (turn.intent !== "give_order") {
    step.reply = "Could you share your order number? It starts with NP-.";
    return;
  }

  const order = lookupOrder(turn.orderId);
  step.toolCalls.push({ tool: "lookupOrder", input: turn.orderId, output: order ? "found" : "not found" });

  if (!order) {
    memory.failedLookups += 1;
    const tooMany = memory.failedLookups >= policy.maxLookupAttempts;
    addGuardrail(step, "Lookup attempts", !tooMany,
      `${memory.failedLookups} of ${policy.maxLookupAttempts} attempts failed`);
    if (tooMany) {
      endConversation(memory, step, "handoff", "I still can't find that order. Let me bring in a teammate who can search by email.");
    } else {
      step.reply = `I couldn't find ${turn.orderId}. Could you double-check the number?`;
    }
    return;
  }

  // Use the item the customer named, or the first item on the order.
  const item = order.items.find((each) => each.sku === turn.sku) || order.items[0];
  const check = checkEligibility(order, item, policy);
  step.toolCalls.push({ tool: "checkEligibility", input: `${order.id} / ${item.name}`, output: check.decision });
  memory.order = order;
  memory.item = item;

  const allowed = check.decision !== "denied";
  addGuardrail(step, "Return policy", allowed, check.reason);
  if (!allowed) {
    endConversation(memory, step, "denied", `I'm sorry, I can't accept this return: ${check.reason}.`);
    return;
  }

  memory.offer = check.decision;
  memory.state = STATES.AWAITING_CONFIRMATION;
  step.reply = check.decision === "refund"
    ? `I can refund $${item.price} for the ${item.name} to your original payment. Shall I go ahead?`
    : `This is past our ${policy.returnWindowDays}-day window, but I can offer $${item.price} in store credit. Would you like that?`;
}

function handleConfirmation(turn, memory, policy, step) {
  const { order, item } = memory;

  if (turn.intent === "decline") {
    endConversation(memory, step, "denied", "Understood. I haven't made any changes. Is there anything else?");
    return;
  }
  if (turn.intent !== "confirm" && turn.intent !== "prefer_credit") {
    step.reply = "Just let me know if you'd like me to go ahead.";
    return;
  }

  // Store credit: either it was the only offer, or the customer asked for it.
  if (memory.offer === "store_credit" || turn.intent === "prefer_credit") {
    const code = issueStoreCredit(order, item);
    step.toolCalls.push({ tool: "issueStoreCredit", input: `$${item.price}`, output: code });
    endConversation(memory, step, "store_credit", `Done! $${item.price} in store credit is on your account (${code}).`);
    return;
  }

  // Guardrail: large refunds must be approved by a person.
  const withinLimit = item.price <= policy.refundApprovalLimit;
  addGuardrail(step, "Refund limit", withinLimit,
    `$${item.price} ${withinLimit ? "is within" : "is over"} the $${policy.refundApprovalLimit} limit`);
  if (!withinLimit) {
    endConversation(memory, step, "handoff", `Refunds over $${policy.refundApprovalLimit} need a teammate's approval. I'm passing this along now.`);
    return;
  }

  const code = issueRefund(order, item);
  step.toolCalls.push({ tool: "issueRefund", input: `$${item.price}`, output: code });
  endConversation(memory, step, "refund", `All set! Your $${item.price} refund is on its way (${code}).`);
}

function addGuardrail(step, name, allowed, note) {
  step.guardrails.push({ name, allowed, note });
}

function endConversation(memory, step, outcome, reply) {
  memory.outcome = outcome;
  memory.state = outcome === "handoff" ? STATES.HANDED_OFF : STATES.RESOLVED;
  step.reply = reply;
}

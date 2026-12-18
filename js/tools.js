// The "tools" the agent can call. In a real system these would hit an order
// database and a payments API; here they read the sample data and never change it.
// Uses ORDERS and TODAY from data.js (loaded first by index.html).

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole days between the purchase date and the demo's fixed "today". */
function daysSincePurchase(purchaseDate) {
  return Math.round((Date.parse(TODAY) - Date.parse(purchaseDate)) / MS_PER_DAY);
}

/** An item is final sale if it was flagged at checkout or its category is on the list. */
function isFinalSale(item, policy) {
  return item.finalSale || policy.finalSaleCategories.includes(item.category);
}

/** Tool: find an order by its number. Returns null when there is no match. */
function lookupOrder(orderId) {
  return ORDERS.find((order) => order.id === orderId) || null;
}

/**
 * Tool: decide what the policy allows for one item.
 * Returns { decision: "refund" | "store_credit" | "denied", reason }.
 */
function checkEligibility(order, item, policy) {
  const days = daysSincePurchase(order.purchaseDate);
  const creditCutoff = policy.returnWindowDays + policy.storeCreditExtraDays;

  if (item.finalSale) {
    return { decision: "denied", reason: "item was marked final sale at checkout" };
  }
  if (policy.finalSaleCategories.includes(item.category)) {
    return { decision: "denied", reason: `${item.category} is a final-sale category` };
  }
  if (days <= policy.returnWindowDays) {
    return { decision: "refund", reason: `bought ${days} days ago, within the ${policy.returnWindowDays}-day window` };
  }
  if (days <= creditCutoff) {
    return { decision: "store_credit", reason: `bought ${days} days ago, past the window but within ${creditCutoff} days` };
  }
  return { decision: "denied", reason: `bought ${days} days ago, past the ${creditCutoff}-day limit` };
}

/** Tool: issue a refund. Returns a made-up confirmation code. */
function issueRefund(order, item) {
  return `RF-${order.id.slice(3)}-${item.sku}`;
}

/** Tool: issue store credit. Returns a made-up confirmation code. */
function issueStoreCredit(order, item) {
  return `SC-${order.id.slice(3)}-${item.sku}`;
}

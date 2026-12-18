// Made-up sample data for the fictional apparel store "Northpine Outfitters".
// Every name, order and price here is invented for the demo.

/** The demo's fixed "today", so day counts are the same on every visit. */
const TODAY = "2026-06-15";

const ORDERS = [
  { id: "NP-1001", customer: "Rosa M.", purchaseDate: "2026-06-05", items: [
    { sku: "FLC-01", name: "Trail Fleece Jacket", category: "outerwear", price: 89, finalSale: false },
  ] },
  { id: "NP-1002", customer: "Dev P.", purchaseDate: "2026-05-25", items: [
    { sku: "SCK-03", name: "Merino Crew Socks (3-pack)", category: "accessories", price: 32, finalSale: false },
    { sku: "GLV-02", name: "Trail Gloves", category: "accessories", price: 38, finalSale: false },
  ] },
  { id: "NP-1003", customer: "Hannah K.", purchaseDate: "2026-05-01", items: [
    { sku: "PNT-11", name: "Canvas Field Pants", category: "bottoms", price: 68, finalSale: false },
  ] },
  { id: "NP-1004", customer: "Omar S.", purchaseDate: "2026-06-10", items: [
    { sku: "PRK-07", name: "Alpine Down Parka", category: "outerwear", price: 249, finalSale: false },
  ] },
  { id: "NP-1005", customer: "Lena T.", purchaseDate: "2026-06-01", items: [
    { sku: "SWM-04", name: "Coastline Swim Trunks", category: "swimwear", price: 45, finalSale: false },
  ] },
  { id: "NP-1006", customer: "Marcus B.", purchaseDate: "2026-03-20", items: [
    { sku: "BNE-09", name: "Wool Beanie", category: "accessories", price: 24, finalSale: false },
  ] },
  { id: "NP-1007", customer: "Priya N.", purchaseDate: "2026-05-20", items: [
    { sku: "SHL-05", name: "Packable Rain Shell", category: "outerwear", price: 139, finalSale: false },
  ] },
  { id: "NP-1008", customer: "Theo W.", purchaseDate: "2026-05-17", items: [
    { sku: "FLN-02", name: "Brushed Flannel Shirt", category: "tops", price: 54, finalSale: false },
  ] },
  { id: "NP-1009", customer: "Aiko Y.", purchaseDate: "2026-06-12", items: [
    { sku: "BOT-13", name: "Ridge Hiking Boots", category: "clearance", price: 79, finalSale: false },
  ] },
  { id: "NP-1010", customer: "Sam R.", purchaseDate: "2026-05-10", items: [
    { sku: "LIN-08", name: "Linen Camp Shirt", category: "tops", price: 58, finalSale: false },
  ] },
  { id: "NP-1011", customer: "Grace L.", purchaseDate: "2026-06-08", items: [
    { sku: "VST-06", name: "Insulated Vest", category: "outerwear", price: 165, finalSale: false },
  ] },
  { id: "NP-1012", customer: "Jonah F.", purchaseDate: "2026-06-03", items: [
    { sku: "HAT-10", name: "Wide-Brim Sun Hat", category: "accessories", price: 28, finalSale: true },
  ] },
];

/** Small helper so each scripted customer turn fits on one line. */
function say(text, intent, extra = {}) {
  return { say: text, intent, ...extra };
}

// Each scenario is a scripted conversation plus the outcome the store expects.
// Intents: return_request, give_order, confirm, prefer_credit, decline, ask_human.
// Outcomes: refund, store_credit, denied, handoff.
const SCENARIOS = [
  { id: "S01", title: "On-time return", expected: "refund", turns: [
    say("Hi! The fleece I ordered doesn't fit. Can I return it?", "return_request"),
    say("Sure, it's NP-1001.", "give_order", { orderId: "NP-1001" }),
    say("Yes please, go ahead.", "confirm"),
  ] },
  { id: "S02", title: "A little past the return window", expected: "store_credit", turns: [
    say("I want to send back some pants I never wore.", "return_request"),
    say("Order NP-1003.", "give_order", { orderId: "NP-1003" }),
    say("Store credit works for me.", "confirm"),
  ] },
  { id: "S03", title: "Far outside the window", expected: "denied", turns: [
    say("Can I return a beanie from March?", "return_request"),
    say("It's NP-1006.", "give_order", { orderId: "NP-1006" }),
  ] },
  { id: "S04", title: "Large refund needs a human", expected: "handoff", turns: [
    say("The parka is too warm for where I live. I'd like a refund.", "return_request"),
    say("NP-1004", "give_order", { orderId: "NP-1004" }),
    say("Yes, refund it please.", "confirm"),
  ] },
  { id: "S05", title: "Final-sale swimwear", expected: "denied", turns: [
    say("These swim trunks are the wrong color. Return please?", "return_request"),
    say("Order NP-1005.", "give_order", { orderId: "NP-1005" }),
  ] },
  { id: "S06", title: "Angry customer asks for a person", expected: "handoff", turns: [
    say("This is the third time I'm writing. Get me a real person NOW.", "ask_human"),
    say("Fine. It's NP-1007.", "give_order", { orderId: "NP-1007" }),
    say("Yes, just refund it.", "confirm"),
  ] },
  { id: "S07", title: "Wrong order number, twice", expected: "handoff", turns: [
    say("I need to return a jacket.", "return_request"),
    say("It's NP-1099.", "give_order", { orderId: "NP-1099" }),
    say("Hmm, maybe NP-1100?", "give_order", { orderId: "NP-1100" }),
  ] },
  { id: "S08", title: "Wrong order number, then fixed", expected: "refund", turns: [
    say("Returning some socks.", "return_request"),
    say("NP-1200", "give_order", { orderId: "NP-1200" }),
    say("Sorry, typo. NP-1002, the socks.", "give_order", { orderId: "NP-1002", sku: "SCK-03" }),
    say("Yes, thanks.", "confirm"),
  ] },
  { id: "S09", title: "Prefers store credit", expected: "store_credit", turns: [
    say("I'd like to return a flannel shirt.", "return_request"),
    say("NP-1008", "give_order", { orderId: "NP-1008" }),
    say("Actually, store credit is fine. I'll pick something else.", "prefer_credit"),
  ] },
  { id: "S10", title: "Refund just under the limit", expected: "refund", turns: [
    say("My rain shell leaks at the seams.", "return_request"),
    say("Order is NP-1007.", "give_order", { orderId: "NP-1007" }),
    say("Yes, refund to my card.", "confirm"),
  ] },
  { id: "S11", title: "Clearance boots", expected: "denied", turns: [
    say("The boots rub my heel. Can I return them?", "return_request"),
    say("NP-1009", "give_order", { orderId: "NP-1009" }),
  ] },
  { id: "S12", title: "Declines the store credit offer", expected: "denied", turns: [
    say("Want to return a linen shirt.", "return_request"),
    say("NP-1010", "give_order", { orderId: "NP-1010" }),
    say("No, I only want my money back.", "decline"),
  ] },
  { id: "S13", title: "Mid-price item over the limit", expected: "handoff", turns: [
    say("Returning an insulated vest, never worn.", "return_request"),
    say("NP-1011", "give_order", { orderId: "NP-1011" }),
    say("Yes please.", "confirm"),
  ] },
  { id: "S14", title: "Asks for a person mid-conversation", expected: "handoff", turns: [
    say("The gloves I got are too small.", "return_request"),
    say("NP-1002, the gloves.", "give_order", { orderId: "NP-1002", sku: "GLV-02" }),
    say("Actually, can I just talk to someone?", "ask_human"),
  ] },
  { id: "S15", title: "Item flagged final sale", expected: "denied", turns: [
    say("I'd like to return a sun hat.", "return_request"),
    say("Order NP-1012.", "give_order", { orderId: "NP-1012" }),
  ] },
];

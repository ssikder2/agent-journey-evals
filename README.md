# Handoff Lab

A browser playground for testing a customer-service agent's **return-and-refund journey**.
The agent is a small state machine that calls tools and checks policy guardrails. You run a
suite of 15 scripted customer conversations against it, see which pass, fail, or get handed
to a human, then change the policy, rerun, and compare the two runs side by side.

Inspired by problems in customer-service AI agents: an agent has to follow a brand's policy
reliably, and every policy change has to be retested before release. Handoff Lab is a small
version of that build → test → change → retest loop.

**Live demo:** https://ssikder2.github.io/agent-journey-evals/

## What you can do

- **Run the eval suite.** 15 scripted conversations, each labeled with the outcome the store
  expects (refund, store credit, denied, or human handoff). You get pass/fail per scenario and a pass rate.
- **Step through a trace.** Pick any scenario to replay it turn by turn: the agent's state
  before and after, each tool call (`lookupOrder`, `checkEligibility`, `issueRefund`,
  `issueStoreCredit`), and each guardrail that allowed or blocked the next step.
- **Edit the policy.** Return window, store-credit grace period, the refund amount that needs
  a human, lookup attempts, final-sale categories, and whether to hand off on request.
  Rerun, and the table shows **Before** and **After** columns plus which scenarios
  *started* or *stopped* passing. Presets make one-click changes so you can see a regression right away.

All data is made up: a fictional apparel store, **Northpine Outfitters**, with 12 orders.
The demo's "today" is fixed at 2026-06-15, so results are the same on every visit.

## How it works

```
 customer turn
      │
      ▼
 ┌─────────┐  any message   ┌────────────────┐  order found +   ┌───────────────────────┐
 │  start  │ ─────────────► │ awaiting_order │ ───────────────► │ awaiting_confirmation │
 └─────────┘                └────────────────┘  policy allows   └───────────────────────┘
      │                       │   ▲    │                           │            │
      │  asks for a person    │   └────┘ bad order number          │ confirm    │ over refund limit,
      │  (guardrail)          │          (retry)                   ▼            │ or asks for a person
      ▼                       ▼                               ┌──────────┐      ▼
 ┌────────────┐ ◄──── too many failed lookups                 │ resolved │  ┌────────────┐
 │ handed_off │ ◄──────────────────────────────────────────── │          │  │ handed_off │
 └────────────┘                                               └──────────┘  └────────────┘
```

1. **Agent (`js/agent.js`).** `runConversation(scenario, policy)` feeds each scripted customer turn
   into the state machine. Each turn can call tools and check guardrails, and every check is
   recorded as a step for the trace view. The conversation ends as `refund`, `store_credit`,
   `denied`, `handoff`, or `unresolved` if the script runs out first.
2. **Tools (`js/tools.js`).** `lookupOrder` finds an order. `checkEligibility` applies the rules in order:
   final-sale flag → final-sale category → within the return window (refund) → within the
   store-credit grace period (credit) → otherwise denied. `issueRefund` / `issueStoreCredit` return
   fake confirmation codes.
3. **Guardrails.** *Hand off when asked*, *Lookup attempts*, *Return policy*, and *Refund limit*.
   Each one records whether it allowed or blocked the step and why.
4. **Evals (`js/evals.js`).** `runSuite` runs every scenario. `summarize` counts passes and handoffs.
   `compareRuns` lines up the previous run and the new one scenario by scenario.
5. **UI (`js/ui.js`, `js/main.js`).** These draw the results. `main.js` keeps the latest and
   previous runs so you can compare them.

## Run it

Open `index.html` in any modern browser. No build step, no install, no network requests.
It also runs as a static site on GitHub Pages (`.nojekyll` is included).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page layout and script order |
| `styles.css` | Layout and look (system fonts, responsive) |
| `js/data.js` | Sample orders and the 15 scripted scenarios |
| `js/policy.js` | Default policy, presets, and the policy diff |
| `js/tools.js` | The agent's tools and date math |
| `js/agent.js` | The state machine and guardrails |
| `js/evals.js` | Suite runner, summary, and run comparison |
| `js/ui.js` | Rendering |
| `js/main.js` | App state and event wiring |

## Design decisions and tradeoffs

- **Scripted intents instead of a language model.** Each customer turn carries an intent
  (`give_order`, `confirm`, `ask_human`, and so on), so runs are deterministic and repeatable.
  An eval suite is only useful if the same input gives the same result. The tradeoff is that
  it doesn't test how well the agent understands language, only whether its journey logic follows policy.
- **An explicit state machine.** Every allowed transition is visible in one file, and the
  trace can show exactly where the agent was. It's more rigid than a free-form agent loop,
  but that rigidity is what makes policy guarantees checkable.
- **Expected outcomes are fixed to the shipped policy.** When you edit the policy, failures
  mean "behavior changed from what the store signed off on." That's how you spot regressions,
  and sometimes how you spot that the expectations need updating too.
- **Plain scripts, not ES modules.** Browsers block module imports from `file://`, so the
  files are classic scripts loaded in order. That keeps "just open index.html" working,
  at the cost of sharing one global scope.
- **Fixed "today".** Day counts never drift, so the sample results stay stable.

## What I'd do next

- Let users write their own scenarios in the page and save them to `localStorage`.
- Add partial refunds and multi-item returns in one conversation.
- Pin a "baseline" run instead of always comparing against the previous run.
- Add free-text input through a simple keyword matcher, with its own evals for intent detection.
- Add a small headless test file that runs the suite and fails if the pass rate drops.

## Credits

Built by Shams Sikder with **Claude Code** (AI-assisted). The code, data and store are original
and fictional. This project has no connection to any company.

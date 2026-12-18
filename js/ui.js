// Everything that touches the page. These functions only read data and draw it;
// the app state lives in main.js. Uses daysSincePurchase and isFinalSale from tools.js.

const OUTCOME_LABELS = {
  refund: "Refund",
  store_credit: "Store credit",
  denied: "Denied",
  handoff: "Human handoff",
  unresolved: "Unresolved",
};

const NUMBER_FIELDS = ["returnWindowDays", "storeCreditExtraDays", "refundApprovalLimit", "maxLookupAttempts"];

/** Creates an element with an optional class and text. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function policyForm() {
  return document.getElementById("policy-form");
}

// ---------- Policy editor ----------

function buildCategoryCheckboxes(categories) {
  const box = document.getElementById("final-sale-categories");
  box.replaceChildren();
  for (const category of categories) {
    const label = el("label", "check");
    const input = el("input");
    input.type = "checkbox";
    input.name = "finalSaleCategories";
    input.value = category;
    label.append(input, ` ${category}`);
    box.append(label);
  }
}

function fillPolicyForm(policy) {
  const form = policyForm();
  for (const name of NUMBER_FIELDS) form.elements[name].value = policy[name];
  form.elements.handoffOnRequest.checked = policy.handoffOnRequest;
  for (const box of form.querySelectorAll('input[name="finalSaleCategories"]')) {
    box.checked = policy.finalSaleCategories.includes(box.value);
  }
}

/** Reads the form into a policy object, turning bad input into safe whole numbers. */
function readPolicyForm() {
  const form = policyForm();
  const policy = {};
  for (const name of NUMBER_FIELDS) {
    const value = Math.floor(Number(form.elements[name].value));
    policy[name] = Number.isFinite(value) && value >= 0 ? value : 0;
  }
  if (policy.maxLookupAttempts < 1) policy.maxLookupAttempts = 1;
  policy.handoffOnRequest = form.elements.handoffOnRequest.checked;
  policy.finalSaleCategories = [...form.querySelectorAll('input[name="finalSaleCategories"]:checked')]
    .map((box) => box.value);
  return policy;
}

function buildPresetButtons(presets, onPick) {
  const box = document.getElementById("presets");
  box.replaceChildren();
  presets.forEach((preset) => {
    const button = el("button", "chip-button", preset.label);
    button.type = "button";
    button.addEventListener("click", () => onPick(preset));
    box.append(button);
  });
}

// ---------- Summary and policy changes ----------

function statCard(label, value, note) {
  const card = el("div", "stat");
  card.append(el("span", "stat-label", label), el("strong", "stat-value", value));
  if (note) card.append(el("span", "stat-note", note));
  return card;
}

function renderSummary(current, previous) {
  let note = "First run";
  if (previous) {
    const diff = current.passRate - previous.passRate;
    note = diff === 0 ? `Same as before (${previous.passRate}%)`
      : `${diff > 0 ? "+" : ""}${diff} pts vs ${previous.passRate}% before`;
  }
  const passCard = statCard("Pass rate", `${current.passRate}%`, note);
  if (previous && current.passRate < previous.passRate) passCard.classList.add("worse");
  if (previous && current.passRate > previous.passRate) passCard.classList.add("better");

  document.getElementById("summary").replaceChildren(
    passCard,
    statCard("Passed", `${current.passed} / ${current.total}`),
    statCard("Failed", String(current.failed)),
    statCard("Handed to a human", String(current.handoffs)),
  );
}

function renderPolicyChanges(changes, hasPrevious) {
  const box = document.getElementById("policy-changes");
  box.replaceChildren();
  if (!hasPrevious) {
    box.append(el("p", "muted", "Showing the shipped policy. Edit a rule or pick a preset, then rerun to compare."));
    return;
  }
  if (changes.length === 0) {
    box.append(el("p", "muted", "Rerun with no policy changes."));
    return;
  }
  box.append(el("p", "changes-title", "Changed since the last run:"));
  const list = el("ul", "changes-list");
  for (const change of changes) list.append(el("li", "", change));
  box.append(list);
}

// ---------- Results table ----------

function outcomeCell(result) {
  const cell = el("td");
  if (!result) {
    cell.append(el("span", "muted", "—"));
    return cell;
  }
  cell.append(
    el("span", `badge ${result.passed ? "pass" : "fail"}`, result.passed ? "Pass" : "Fail"),
    el("span", "outcome", OUTCOME_LABELS[result.actual]),
  );
  return cell;
}

function renderResults(rows, selectedId, onSelect) {
  const body = document.querySelector("#results-table tbody");
  body.replaceChildren();
  for (const row of rows) {
    const tr = el("tr");
    tr.tabIndex = 0;
    if (row.id === selectedId) tr.classList.add("selected");
    const name = el("td");
    name.append(el("span", "scenario-id", row.id), el("span", "", ` ${row.title}`));

    const changeCell = el("td");
    if (row.change === "started passing") changeCell.append(el("span", "badge pass", "Started passing"));
    else if (row.change === "stopped passing") changeCell.append(el("span", "badge fail", "Stopped passing"));
    else changeCell.append(el("span", "muted", row.change === "same" ? "No change" : "—"));

    tr.append(name, el("td", "", OUTCOME_LABELS[row.expected]), outcomeCell(row.before), outcomeCell(row.after), changeCell);
    tr.addEventListener("click", () => onSelect(row.id));
    tr.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect(row.id);
      }
    });
    body.append(tr);
  }
}

// ---------- Trace view ----------

function renderStep(step, number) {
  const item = el("li", "turn");
  item.append(el("div", "turn-head", `Turn ${number} · ${step.stateBefore} → ${step.stateAfter}`));
  item.append(el("p", "bubble customer", step.customer));

  for (const call of step.toolCalls) {
    item.append(el("div", "tool-call", `${call.tool}(${call.input}) → ${call.output}`));
  }
  for (const guard of step.guardrails) {
    const verdict = guard.allowed ? "allowed" : "blocked";
    item.append(el("div", `guardrail ${verdict}`, `${guard.name}: ${verdict} — ${guard.note}`));
  }
  item.append(el("p", "bubble agent", step.reply));
  return item;
}

function renderTrace(result, visibleSteps) {
  document.getElementById("trace-title").textContent = `${result.id} · ${result.title}`;
  document.getElementById("trace-counter").textContent = `Turn ${visibleSteps} of ${result.steps.length}`;
  document.getElementById("trace-prev").disabled = visibleSteps <= 1;
  document.getElementById("trace-next").disabled = visibleSteps >= result.steps.length;

  const list = document.getElementById("trace");
  list.replaceChildren();
  result.steps.slice(0, visibleSteps).forEach((step, index) => list.append(renderStep(step, index + 1)));

  const outcome = document.getElementById("trace-outcome");
  outcome.replaceChildren();
  if (visibleSteps >= result.steps.length) {
    outcome.append(
      el("span", `badge ${result.passed ? "pass" : "fail"}`, result.passed ? "Pass" : "Fail"),
      el("span", "", ` Ended with ${OUTCOME_LABELS[result.actual]}; expected ${OUTCOME_LABELS[result.expected]}.`),
    );
  }
}

// ---------- Sample orders ----------

function renderOrders(orders, policy) {
  const body = document.querySelector("#orders-table tbody");
  body.replaceChildren();
  for (const order of orders) {
    for (const item of order.items) {
      const tr = el("tr");
      const itemCell = el("td", "", item.name);
      if (isFinalSale(item, policy)) itemCell.append(" ", el("span", "badge fail", "Final sale"));
      tr.append(
        el("td", "scenario-id", order.id),
        el("td", "", order.customer),
        el("td", "", `${order.purchaseDate} (${daysSincePurchase(order.purchaseDate)} days ago)`),
        itemCell,
        el("td", "", item.category),
        el("td", "num", `$${item.price}`),
      );
      body.append(tr);
    }
  }
}

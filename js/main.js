// Entry point: holds the app state and connects the buttons to the eval runner.
//
// The files are plain scripts (not ES modules) so index.html works when opened
// straight from disk. index.html loads them in dependency order:
// data → policy → tools → agent → evals → ui → main.

const app = {
  policy: copyPolicy(DEFAULT_POLICY), // policy used for the latest run
  previousPolicy: null, // policy used for the run before that
  current: null, // latest results
  previous: null, // results from the run before, for the diff
  selectedId: SCENARIOS[0].id,
  visibleSteps: 1, // how many turns of the trace are shown
};

/** Runs the suite with whatever is in the form, keeping the last run for comparison. */
function runEvals() {
  const policy = readPolicyForm();
  fillPolicyForm(policy); // show any corrected values (e.g. blank → 0)

  if (app.current) {
    app.previous = app.current;
    app.previousPolicy = app.policy;
  }
  app.policy = policy;
  app.current = runSuite(SCENARIOS, policy);
  app.visibleSteps = 1;
  renderAll();
}

function selectScenario(id) {
  app.selectedId = id;
  app.visibleSteps = 1;
  renderAll();
}

function selectedResult() {
  return app.current.find((result) => result.id === app.selectedId);
}

function renderAll() {
  const currentSummary = summarize(app.current);
  const previousSummary = app.previous ? summarize(app.previous) : null;
  const changes = app.previous ? describePolicyChanges(app.previousPolicy, app.policy) : [];

  renderSummary(currentSummary, previousSummary);
  renderPolicyChanges(changes, Boolean(app.previous));
  renderResults(compareRuns(app.previous, app.current), app.selectedId, selectScenario);
  renderTrace(selectedResult(), app.visibleSteps);
  renderOrders(ORDERS, app.policy);
}

function moveTrace(amount) {
  const total = selectedResult().steps.length;
  app.visibleSteps = Math.min(total, Math.max(1, app.visibleSteps + amount));
  renderTrace(selectedResult(), app.visibleSteps);
}

function start() {
  // Every category that appears in the sample orders can be made final sale.
  const categories = [...new Set(ORDERS.flatMap((order) => order.items.map((item) => item.category)))].sort();
  buildCategoryCheckboxes(categories);
  fillPolicyForm(app.policy);

  buildPresetButtons(PRESETS, (preset) => {
    fillPolicyForm(policyFromPreset(preset));
    runEvals();
  });

  document.getElementById("policy-form").addEventListener("submit", (event) => {
    event.preventDefault();
    runEvals();
  });
  document.getElementById("reset-policy").addEventListener("click", () => {
    fillPolicyForm(DEFAULT_POLICY);
    runEvals();
  });
  document.getElementById("trace-prev").addEventListener("click", () => moveTrace(-1));
  document.getElementById("trace-next").addEventListener("click", () => moveTrace(1));
  document.getElementById("trace-all").addEventListener("click", () => moveTrace(Infinity));

  runEvals(); // first run with the shipped policy, so results show on load
}

start();

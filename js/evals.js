// The eval runner: play every scenario, compare outcomes to expectations,
// and diff two runs to find regressions. Uses runConversation from agent.js.

/** Runs every scenario under one policy. */
function runSuite(scenarios, policy) {
  return scenarios.map((scenario) => {
    const result = runConversation(scenario, policy);
    return {
      id: scenario.id,
      title: scenario.title,
      expected: scenario.expected,
      actual: result.outcome,
      passed: result.outcome === scenario.expected,
      steps: result.steps,
    };
  });
}

/** Counts for the summary cards. */
function summarize(results) {
  const total = results.length;
  const passed = results.filter((result) => result.passed).length;
  const handoffs = results.filter((result) => result.actual === "handoff").length;
  return {
    total,
    passed,
    failed: total - passed,
    handoffs,
    passRate: total === 0 ? 0 : Math.round((passed / total) * 100),
  };
}

/**
 * Lines up two runs scenario by scenario.
 * change is "started passing", "stopped passing", "same", or "" when there is no earlier run.
 */
function compareRuns(before, after) {
  return after.map((afterResult) => {
    const beforeResult = before ? before.find((result) => result.id === afterResult.id) : null;
    let change = "";
    if (beforeResult) {
      if (!beforeResult.passed && afterResult.passed) change = "started passing";
      else if (beforeResult.passed && !afterResult.passed) change = "stopped passing";
      else change = "same";
    }
    return { id: afterResult.id, title: afterResult.title, expected: afterResult.expected, before: beforeResult, after: afterResult, change };
  });
}

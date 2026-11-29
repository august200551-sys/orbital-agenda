import { describe, expect, it } from "vitest";
import { appendTelemetryHistory, parseChoiceEffects, type TelemetryPoint } from "./TelemetryViz";

describe("TelemetryViz helpers", () => {
  it("parses positive, negative, and debt-inverted effect pills", () => {
    const pills = parseChoiceEffects("财政 -8 · 民意 +7 · 科研 +5 · 债务 +20 · 债务 -10 · 特殊条款");
    expect(pills).toEqual([
      { text: "财政 -8", tone: "negative" },
      { text: "民意 +7", tone: "positive" },
      { text: "科研 +5", tone: "positive" },
      { text: "债务 +20", tone: "negative" },
      { text: "债务 -10", tone: "positive" },
      { text: "特殊条款", tone: "neutral" },
    ]);
  });

  it("updates same-turn telemetry point in place and caps history length", () => {
    const base: TelemetryPoint = { key: "1-1", label: "Q1", treasury: 190, research: 58, approval: 36, cooperation: 50, debt: 50 };
    const updated: TelemetryPoint = { ...base, treasury: 176, research: 52 };
    let history = appendTelemetryHistory([], base, 3);
    history = appendTelemetryHistory(history, updated, 3);
    expect(history).toHaveLength(1);
    expect(history[0].treasury).toBe(176);

    history = appendTelemetryHistory(history, { ...updated, key: "1-2", label: "Q2", treasury: 195 }, 3);
    history = appendTelemetryHistory(history, { ...updated, key: "1-3", label: "Q3", treasury: 210 }, 3);
    history = appendTelemetryHistory(history, { ...updated, key: "1-4", label: "Q4", treasury: 225 }, 3);
    expect(history.map((item) => item.key)).toEqual(["1-2", "1-3", "1-4"]);
  });
});

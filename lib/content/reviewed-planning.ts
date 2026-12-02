import type { CalculationResult } from "./calculations.ts";
import { table } from "./reviewed-reasoning.ts";

export const planningReviewModels = ["review-contingent", "review-graphplan", "review-htn", "review-uncertainty", "review-receding", "review-durations"] as const;
type Model = typeof planningReviewModels[number];
export const isPlanningReviewModel = (model: string): model is Model => (planningReviewModels as readonly string[]).includes(model);

export function calculatePlanningReview(model: Model, n: number): CalculationResult {
  if (!Number.isInteger(n) || n < 0 || n > 2) throw new Error("Choose case 0, 1 or 2.");
  switch (model) {
    case "review-contingent": {
      const names = ["North", "South"];
      const actions = n === 0 ? [0, 0] : n === 1 ? [0, 1] : [1, 0];
      const passes = actions.map((a, i) => a === i);
      return { ...table("Evaluate both possible sensor outcomes", names, ["Go north", "Go south", "Goal reached"], actions.map((a, i) => [+(a === 0), +(a === 1), +passes[i]]), `${passes.filter(Boolean).length} of 2 possible worlds reach the destination under this policy. A strong plan needs success in both worlds.`, ["Always north", "Follow observation", "Reverse observation"][n]),
        graph: { title: "One policy branches on the sensor reading", summary: "Each outgoing arrow selects the route specified for that observation.", height: 300, maxWidth: 385,
          nodes: [{ id: "sense", label: "?", x: 160, y: 44, observed: false, state: "Sense" },
            ...actions.map((a, i) => ({ id: String(i), label: a ? "S" : "N", x: 70 + 180 * i, y: 225, observed: false, state: passes[i] ? "goal reached" : "blocked" }))],
          edges: names.map((label, i) => ({ from: "sense", to: String(i), label, directed: true, accent: !passes[i] })) } };
    }
    case "review-graphplan": {
      // Each layer can add at most one goal because the makers have inconsistent effects.
      const frontier = new Set([0]);
      for (let step = 0; step < n; step++) for (const mask of [...frontier]) {
        if (!(mask & 1)) frontier.add(mask | 1);
        if (!(mask & 2)) frontier.add(mask | 2);
      }
      const a = [...frontier].some(s => s & 1);
      const b = [...frontier].some(s => s & 2);
      const both = frontier.has(3);
      return table("Proposition availability and incompatible support", ["Goal A", "Goal B", "A and B"], ["Individually available", "Jointly reachable"], [[+a, +a], [+b, +b], [+(a && b), +both]], n === 0 ? "Neither goal is present at proposition layer zero." : both ? "At layer two a maker and a persistence action support both goals together." : "A and B each appear at layer one. Their only supporting actions are mutex because one sets Flag and the other clears it.", `Proposition layer ${n}`);
    }
    case "review-htn": {
      const network = n === 0 ? ["Pack", "Ride"] : n === 1 ? ["Pack", "Walk"] : ["Ride", "Pack"];
      const bicycle = n !== 1;
      let packed = false;
      let atGoal = false;
      let running = true;
      const rows = network.map(action => {
        const executable = running && (action === "Pack" || (packed && (action === "Walk" || bicycle)));
        running = executable;
        if (action === "Pack" && executable) packed = true;
        else if (executable) atGoal = true;
        return [+executable, +packed, +atGoal];
      });
      return table("Replay primitive tasks in the proposed order", network, ["Executed", "Packed", "Arrived"], rows, atGoal ? `Pack sets the required fact. ${network[1]} then succeeds and achieves delivery.` : "Ride fails because packing has not happened. Execution stops before Pack.", ["Bicycle method", "Foot method", "Invalid reordered method"][n]);
    }
    case "review-uncertainty": {
      const p = [0.4, 0.7, 0.9][n];
      const express = 10 * p - 6 * (1 - p);
      return { kind: "bars", xDomain: [-0.5, 1.5], yDomain: [0, 10], xTicks: [0, 1], xTickLabels: ["Express", "Local"], xLabel: "Action", yLabel: "Expected return",
        series: [{ label: "Probability-weighted payoff", points: [[0, express], [1, 4]] }],
        controlValue: `Express success ${Math.round(100 * p)}%`,
        summary: `Express has expected return ${express.toFixed(1)}. Local gives 4 for sure. ${express > 4 ? "Express" : "Local"} maximizes expected return. The threshold is p=10/16 and express can still lose 6 when it fails.`,
        values: [{ label: "Express expected return", value: express, unit: "payoff units" }, { label: "Local return", value: 4, unit: "payoff units" }] };
    }
    case "review-receding": {
      const shock = [0, -1, -2][n];
      // Find an optimum over all pairs of legal actions with deterministic tie breaking.
      const plan = (start: number) => {
        let best = [0, 0];
        let score = Infinity;
        for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
          const cost = 2 * (start + a - 3) ** 2 + (start + a + b - 3) ** 2;
          if (cost < score) { best = [a, b]; score = cost; }
        }
        return best;
      };
      const original = plan(1);
      const measured = 1 + original[0] + shock;
      const revised = plan(measured);
      const before: [number, number][] = [[0, 1], [1, 1 + original[0]], [2, 1 + original[0] + original[1]]];
      const after: [number, number][] = [[1, measured], [2, measured + revised[0]], [3, measured + revised[0] + revised[1]]];
      return { kind: "lines", xDomain: [0, 3], yDomain: [0, 4], xTicks: [0, 1, 2, 3], xLabel: "Time step", yLabel: "Inventory units",
        series: [{ label: "Original prediction", points: before }, { label: "Prediction after measurement", points: after }],
        markers: [{ label: "Measured inventory", point: [1, measured] }],
        controlValue: `Disturbance ${shock}`,
        summary: `The original plan starts with +${original[0]} and predicts ${before[1][1]} units at step 1. After the disturbance, the measurement is ${measured}. Replanning recommends ${revised[0]}, then ${revised[1]}, predicting ${after[2][1]} at step 3. Only the first revised action is executed before the next measurement.`,
        values: [{ label: "Measured inventory", value: measured, unit: "units" }, { label: "Next control", value: revised[0], unit: "units" }, { label: "Replanned terminal prediction", value: after[2][1], unit: "units" }] };
    }
    case "review-durations": {
      const start = [1, 3, 4][n];
      const windows = [[0, 3], [start, start + 2]];
      const conflict = Math.min(windows[0][1], windows[1][1]) > Math.max(windows[0][0], windows[1][0]);
      const end = Math.max(...windows.map(interval => interval[1]));
      const points: [number, number][][] = windows.map(([a, b], i) => [[a, i + 1], [b, i + 1]]);
      return { kind: "lines", xDomain: [0, 6], yDomain: [0, 3], xTicks: [0, 1, 2, 3, 4, 5, 6], xLabel: "Time (minutes)", yLabel: "Task row",
        series: points.map((p, i) => ({ label: i === 0 ? "A uses the bench" : "B uses the bench", points: p })),
        controlValue: `B starts at minute ${start}`,
        summary: `A occupies [0,3) and B occupies [${start},${start + 2}). ${conflict ? "They overlap and violate the capacity-one bench constraint." : "The bench is never double-booked."} The candidate makespan is ${end} minutes.`,
        values: [{ label: "Candidate makespan", value: end, unit: "minutes" }, { label: "Resource conflict (1=yes)", value: +conflict, unit: "" }] };
    }
  }
}

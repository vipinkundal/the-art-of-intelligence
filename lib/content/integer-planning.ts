import type { CalculationResult } from "./calculations.ts";

export const integerPlanningModels = ["plan-integer-lattice", "plan-mixed-slices"] as const;
type Model = typeof integerPlanningModels[number];
type Point = [number, number];
export const isIntegerPlanningModel = (model: string): model is Model => (integerPlanningModels as readonly string[]).includes(model);
const profit = ([x, y]: Point) => 7 * x + 5 * y;
const value = (label: string, value: number, unit = "") => ({ label, value, unit });
const fmt = (n: number) => Number(n.toFixed(3));
const pair = ([x, y]: Point) => `(${fmt(x)}, ${fmt(y)})`;

export function calculateIntegerPlanning(model: Model, capacity: number): CalculationResult {
  if (!Number.isInteger(capacity) || capacity < 4 || capacity > 12) throw new Error("Capacity must be an integer from 4 to 12");
  const mixed = model === "plan-mixed-slices";
  const triangle: Point[] = [[0, 0], [capacity / 4, 0], [0, capacity / 3]];
  const lp = triangle[1];
  const slices = Array.from({ length: Math.floor(capacity / 4) + 1 }, (_, x) => {
    const limit = (capacity - 4 * x) / 3;
    return { x, limit, candidate: [x, mixed ? limit : Math.floor(limit)] as Point };
  });
  const lattice: Point[] = slices.flatMap(({ x, limit }) => Array.from({ length: Math.floor(limit) + 1 }, (_, y): Point => [x, y]));
  const best = slices.reduce((a, b) => profit(b.candidate) > profit(a.candidate) ? b : a).candidate;
  const optimum = profit(best);
  const lpBound = profit(lp);
  const coincident = lp[0] === best[0] && lp[1] === best[1];
  const rounded: Point = [Math.round(lp[0]), 0];
  const roundedCost = 4 * rounded[0];
  const feasibleSeries: CalculationResult["series"] = mixed
    ? slices.map(({ x, limit }) => ({ label: limit ? `Feasible y at x=${x}` : `Only y=0 at x=${x}`, points: limit ? [[x, limit], [x, 0]] : [[x, 0]], ...(limit ? {} : { style: "points" as const }) }))
    : [{ label: "Feasible whole-number pairs", points: lattice, style: "points" }];
  const explanation = mixed
    ? `There ${slices.length === 1 ? "is one legal batch count" : `are ${slices.length} legal batch counts`}. For each x, its vertical slice runs from y=0 to (C−4x)/3. Profit increases with y, so compare just the top of each slice.`
    : `There are ${lattice.length} feasible lattice points. Rounding the LP batch count to ${rounded[0]} uses ${roundedCost} capacity units and is ${roundedCost > capacity ? "infeasible" : profit(rounded) < optimum ? "feasible but suboptimal" : "optimal here"}.`;

  return {
    kind: "lines", xDomain: [-0.5, 4.5], yDomain: [-0.5, 4.5], equalAspect: true,
    xTicks: [0, 1, 2, 3, 4], xLabel: "Batches x", yLabel: mixed ? "Bulk units y" : "Packs y",
    series: [{ label: "Capacity boundary of the LP relaxation", points: [triangle[1], triangle[2]] }, ...feasibleSeries],
    shaded: triangle,
    markers: [
      ...(coincident ? [] : [{ label: "LP optimum (open marker)", point: lp, hollow: true }]),
      { label: mixed ? "Mixed-integer optimum (filled marker)" : "Integer optimum (filled marker)", point: best },
    ],
    matrices: [{ label: "Best feasible quantity for each batch count", rowLabels: slices.map(({ x }) => `x=${x}`), columnLabels: ["LP slice limit", "Chosen y", "Profit"], entries: slices.map(({ limit, candidate }) => [limit, candidate[1], profit(candidate)]) }],
    controlValue: `C=${capacity} · best profit ${fmt(optimum)}`,
    summary: `Capacity C=${capacity}. The shaded triangle is feasible in the LP relaxation. Its optimum ${pair(lp)} has profit ${fmt(lpBound)} and is ${coincident ? "the same filled marker as the legal optimum" : "shown by the open marker"}. ${explanation} The filled marker is the best legal plan ${pair(best)}, with profit ${fmt(optimum)}. The gap from the legal optimum to the upper bound is ${fmt(lpBound - optimum)} profit units.`,
    values: [value("Optimal batches x", best[0]), value("Optimal quantity y", best[1]), value("Best legal profit", optimum), value("LP upper bound", lpBound), value("Absolute gap to the LP bound", lpBound - optimum, "profit units")],
  };
}

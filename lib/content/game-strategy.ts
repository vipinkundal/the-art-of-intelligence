import type { CalculationResult } from "./calculations.ts";

export const gameStrategyModels = ["game-transpositions", "game-self-play", "game-counterfactual-regret"] as const;
type Model = typeof gameStrategyModels[number];
export const isGameStrategyModel = (model: string): model is Model => (gameStrategyModels as readonly string[]).includes(model);
const value = (label: string, value: number) => ({ label, value, unit: "" });
const diagram = { kind: "matrix", series: [], xLabel: "", yLabel: "", xDomain: [0, 1], yDomain: [0, 1] } satisfies Pick<CalculationResult, "kind" | "series" | "xLabel" | "yLabel" | "xDomain" | "yDomain">;

export function calculateGameStrategy(model: Model, input: number): CalculationResult {
  const maximum = model === "game-transpositions" ? 3 : model === "game-self-play" ? 12 : 1;
  if (!Number.isFinite(input) || input < 0 || input > maximum || (model !== "game-counterfactual-regret" && !Number.isInteger(input))) throw new Error(`Invalid ${model} input`);
  if (model === "game-transpositions") {
    // The stored value refers to the same depth-limited objective only at depth two.
    const depth = input === 1 ? 1 : 2;
    const lowerBound = input >= 2;
    const beta = input === 3 ? 7 : 5;
    const cutoff = lowerBound && 6 >= beta;
    const reusable = depth === 2 && (!lowerBound || cutoff);
    const visits: string[] = [];
    const children = [{ id: "X", terminalScores: [6, 8] }, { id: "Y", terminalScores: [9, 7] }];
    const search = () => Math.max(...children.map(({ id, terminalScores }) => {
      visits.push(id);
      return Math.min(...terminalScores);
    }));
    const score = reusable ? lowerBound ? 6 : 7 : search();
    return { ...diagram, controlValue: ["Exact match", "Shallow entry", "Lower bound cuts", "Lower bound insufficient"][input],
      graph: { title: "Two histories share one position", height: 385, maxWidth: 420,
        summary: "Both move histories end at the same MAX position T. Dashed coral marks a table result that ends the probe. Otherwise, a separate full-window search evaluates both MIN children, X and Y.",
        nodes: [
          { id: "A", label: "A", x: 65, y: 40, observed: false, state: "first route" },
          { id: "B", label: "B", x: 255, y: 40, observed: false, state: "second route" },
          { id: "T", label: "T", x: 160, y: 170, observed: false, state: cutoff ? "V ≥ 6" : "V = 7" },
          { id: "X", label: "X", x: 65, y: 300, observed: false, state: visits.length ? "MIN = 6" : "skipped" },
          { id: "Y", label: "Y", x: 255, y: 300, observed: false, state: visits.length ? "MIN = 7" : "skipped" },
        ],
        edges: [{ from: "A", to: "T", directed: true }, { from: "B", to: "T", directed: true, accent: reusable }, { from: "T", to: "X", directed: true }, { from: "T", to: "Y", directed: true }] },
      summary: `The second route probes a depth-${depth} ${lowerBound ? "lower bound of 6" : `exact entry of ${depth === 1 ? 4 : 7}`} for a depth-two request${lowerBound ? ` with β=${beta}` : ""}. ${reusable ? cutoff ? "6 ≥ β, so the lower bound suffices for a cutoff. The probe returns ≥6." : "The compatible exact score 7 answers the probe." : "The entry cannot answer the probe. A fresh full-window evaluation computes max(min(6,8),min(9,7))=7."} Terminal evaluations on this request: ${2 * visits.length}. The earlier work that produced the cached entry is outside this count.`,
      values: [value("Requested depth", 2), value("Stored depth", depth), value("Terminal evaluations", 2 * visits.length), value(cutoff ? "Returned lower bound" : "Returned exact value", score)] };
  }
  if (model === "game-self-play") {
    const names = ["Rock", "Paper", "Scissors"];
    const payoff = (a: number, b: number) => a === b ? 0 : (a - b + 3) % 3 === 1 ? 1 : -1;
    const bestResponse = (b: number) => names.reduce((best, _, a) => payoff(a, b) > payoff(best, b) ? a : best, 0);
    const history = [0];
    for (let round = 0; round < input; round++) history.push(bestResponse(history[round]));
    const current = history[input];
    const mixture = names.map((_, a) => history.filter(move => move === a).length / history.length);
    const worst = (mix: number[]) => Math.min(...names.map((_, b) => mix.reduce((sum, prob, a) => sum + prob * payoff(a, b), 0)));
    const pureFloor = worst(names.map((_, a) => Number(a === current)));
    const mixtureFloor = worst(mixture);
    return { kind: "bars", xLabel: "Move", yLabel: "Policy probability", xDomain: [-0.5, 2.5], yDomain: [0, 1], xTicks: [0, 1, 2], xTickLabels: names, controlValue: `Round ${input} · ${names[current]}`,
      series: [{ label: "Latest policy", points: names.map((_, a) => [a, Number(a === current)]) }, { label: "Uniform mixture of saved policies", points: mixture.map((p, a) => [a, p]) }],
      summary: `Latest policy: ${names[current]}. Its worst-case payoff is ${pureFloor}. The mixture of all ${history.length} saved policies has worst-case payoff ${mixtureFloor.toFixed(3)} against a single pure counter. The next best response to the latest policy is ${names[bestResponse(current)]}. Each new policy beats the preceding policy, so a previous-checkpoint win can coexist with a worst-case loss.`,
      values: [value("Saved policies", history.length), value("Latest worst-case payoff", pureFloor), value("Mixture worst-case payoff", mixtureFloor)] };
  }
  const weights = [0.25, 0.5];
  const payoffs = [[3, -1], [-1, 2]];
  const actionValues = payoffs.map(row => row.reduce((sum, reward, i) => sum + reward * weights[i], 0));
  const baseline = (actionValues[0] + actionValues[1]) / 2;
  const regrets = actionValues.map(score => score - baseline);
  const positive = regrets.map(regret => Math.max(0, regret));
  const next = positive.map(regret => regret / (positive[0] + positive[1]));
  return { kind: "bars", xLabel: "Action at I", yLabel: "Regret (payoff units)", xDomain: [-0.5, 1.5], yDomain: [-0.3, 0.3], xTicks: [0, 1], xTickLabels: ["A", "B"], controlValue: `Own entry probability ${Math.round(100 * input)}%`,
    series: [{ label: "Counterfactual regret increment", points: regrets.map((r, i) => [i, r]) }, { label: "Actual reach-weighted payoff difference", points: regrets.map((r, i) => [i, input * r]) }],
    summary: `Actual reach of I is ${(100 * input * (weights[0] + weights[1])).toFixed(1)}%. Excluding the player's earlier entry choice gives weighted action values A=${actionValues[0]}, B=${actionValues[1]} and a uniform-policy baseline of ${baseline}. Counterfactual increments are ${regrets[0]} and +${regrets[1]} at every setting. With zero prior regret, regret matching assigns A=${next[0]} and B=${next[1]} for the next local policy.`,
    values: [value("Actual reach of I", input * 0.75), value("Counterfactual reach of I", 0.75), value("A counterfactual increment", regrets[0]), value("B counterfactual increment", regrets[1])] };
}

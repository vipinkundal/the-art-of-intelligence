import type { CalculationResult } from "./calculations.ts";

type Point = [number, number];
type Reading = [string, number];
type Example = { label: string; readings: Reading[]; detail: string };
const example = (label: string, readings: Reading[], detail: string): Example => ({ label, readings, detail });
const fmt = (n: number) => Number(n.toFixed(5));
const euler = (steps: number) => Array.from({ length: steps + 1 }, (_, i): Point => [i / steps, (1 - 1 / steps) ** i]);
const scenarios = {
  "flow-change-variables": (i: number) => {
    const a = [0.5, 1, 2][i];
    return example(`Scale ${a}`, [["Support width", a], ["Density on support", 1 / a], ["Integrated mass", a * (1 / a)]], "A uniform base on [0,1] becomes uniform on [0,a]. The inverse derivative contributes 1/a.");
  },
  "flow-coupling": (i: number) => {
    const x = i - 1, y = 2;
    return example(`Conditioner input ${x}`, [["Kept coordinate", x], ["Translated coordinate", y + 2 * x], ["Recovered second coordinate", y + 2 * x - 2 * x]], "The first coordinate stays available during inversion, so subtract the same translation.");
  },
  "flow-nice": (i: number) => {
    const x = i + 1, b = i % 2;
    return example(`First coordinate ${x}`, [["After first shear (y)", b + x ** 2], ["After second shear (x)", x + b + x ** 2], ["Log absolute determinant", 0]], "Each triangular additive update has determinant one. The product also has determinant one.");
  },
  "flow-realnvp": (i: number) => {
    const a = [0.5, 1, 2][i];
    return example(`Conditioned scale ${a}`, [["Mapped second coordinate", a * 2 + 1], ["Recovered second coordinate", (a * 2 + 1 - 1) / a], ["Forward log determinant", Math.log(a)]], "Both the transformed coordinate and the density correction depend on the conditioned scale.");
  },
  "flow-glow": (i: number) => {
    const a = [0.5, 1, 2][i], det = a;
    return example(`First channel scale ${a}`, [["Mixed channel 1", a + 2], ["Mixed channel 2", 2], ["Per-site log determinant", Math.log(det)], ["Four-site log determinant", 4 * Math.log(det)]], "The same 2×2 channel matrix acts independently at four sites. Sum the per-site log determinants.");
  },
  "flow-autoregressive": (i: number) => {
    const x = [1, 2, 3][i], y = 4, z1 = x, z2 = (y - x) / 2;
    return example(`Observed first coordinate ${x}`, [["First base coordinate", z1], ["Second base coordinate", z2], ["Data-to-base log determinant", -Math.log(2)]], "The second transform uses the known first data coordinate. In the opposite direction, reconstruct x before y.");
  },
  "flow-cnf": (i: number) => {
    const t = i / 2;
    return example(`Time ${t}`, [["Transported coordinate", Math.exp(t)], ["Accumulated divergence", t], ["Change of log density", -t]], "The field expands space at a constant divergence of one. Log density falls along the moving trajectory.");
  },
  "flow-neural-ode": (i: number) => {
    const initial = i + 1;
    return example(`Initial state ${initial}`, [["Initial state", initial], ["Initial derivative", -initial], ["State at time one", initial / Math.E]], "This scalar learned-field surrogate decays exponentially. Different initial states use the same vector field.");
  },
  "flow-ode-solver": (i: number) => {
    const steps = [1, 2, 8][i], points = euler(steps), final = points[steps][1];
    return example(`${steps} Euler step${steps === 1 ? "" : "s"}`, [["Euler endpoint", final], ["Exact endpoint", 1 / Math.E], ["Absolute endpoint error", Math.abs(final - 1 / Math.E)]], "Reducing the step size improves the approximation in this fixture.");
  },
  "flow-probability-path": (i: number) => {
    const t = i / 2;
    return example(`Time ${t}`, [["Mean, linear sample path", 2 * t], ["Variance, linear sample path", (1 + t) ** 2], ["Variance, endpoint mixture", 1 + 3 * t + 4 * t * (1 - t)]], "This example compares displacement along paired samples with a mixture that changes the probability of drawing either endpoint distribution.");
  },
  "flow-conditional-match": (i: number) => {
    const t = i / 4, x = 0, a = (x - t) / (1 - t), b = (x + t) / (1 - t);
    const w1 = Math.exp(-a * a / 2), w2 = Math.exp(-b * b / 2);
    const u1 = (1 - x) / (1 - t), u2 = (-1 - x) / (1 - t);
    return example(`Time ${t} at x=0`, [["Velocity for target +1", u1], ["Velocity for target −1", u2], ["Posterior-weighted velocity", (w1 * u1 + w2 * u2) / (w1 + w2)]], "Each conditional path supplies its own velocity. At x=0 the two conditional densities have equal weight, so the marginal velocity cancels.");
  },
  "flow-ot": (i: number) => {
    const t = i / 2;
    return example(`Interpolation time ${t}`, [["Ordered pair 1", -1 - t], ["Ordered pair 2", 1 + t], ["Crossed pair 1", -1 + 3 * t], ["Crossed pair 2", 1 - 3 * t]], "The source atoms are −1 and 1 and the target atoms are −2 and 2. Ordered pairing costs 1 per sample; crossed pairing costs 9 per sample.");
  },
  "flow-rectified": (i: number) => {
    const steps = [1, 2, 8][i], curved = Array.from({ length: steps }, (_, j) => 2 * j / steps ** 2).reduce((a, b) => a + b, 0);
    return example(`${steps} Euler step${steps === 1 ? "" : "s"}`, [["Constant velocity endpoint", 1], ["Time-varying endpoint estimate", curved], ["Time-varying endpoint error", 1 - curved]], "Both exact trajectories end at one. The constant velocity path integrates exactly even on a coarse grid.");
  },
} satisfies Record<string, (i: number) => Example>;

export type NormalizingFlowModel = keyof typeof scenarios;
export const normalizingFlowModels = Object.keys(scenarios) as NormalizingFlowModel[];
export const isNormalizingFlowModel = (name: string): name is NormalizingFlowModel => Object.hasOwn(scenarios, name);

export function calculateNormalizingFlow(model: NormalizingFlowModel, input: number): CalculationResult {
  if (!Number.isInteger(input) || input < 0 || input > 2) throw new Error("Choose one of the three flow cases");
  const { label, readings, detail } = scenarios[model](input);
  const values = readings.map(([label, value]) => ({ label, value, unit: "" }));
  const summary = `${label}. ${readings.map(([name, v]) => `${name}: ${fmt(v)}`).join(" · ")}. ${detail}`;
  const shared = { summary, values, controlValue: label };
  if (model === "flow-change-variables") {
    const width = readings[0][1], height = readings[1][1];
    return { ...shared, kind: "lines", xDomain: [-0.1, 2.15], yDomain: [0, 2.15], xLabel: "Coordinate", yLabel: "Probability density",
      shaded: [[0, 0], [0, height], [width, height], [width, 0]],
      series: [{ label: "Transformed density", points: [[-0.1, 0], [0, 0], [0, height], [width, height], [width, 0], [2.15, 0]] },
        { label: "Uniform base density", points: [[0, 0], [0, 1], [1, 1], [1, 0]] }] };
  }
  if (model === "flow-ode-solver" || model === "flow-rectified") {
    const steps = [1, 2, 8][input], times = Array.from({ length: 33 }, (_, i) => i / 32);
    const exact = times.map((t): Point => [t, model === "flow-ode-solver" ? Math.exp(-t) : t ** 2]);
    const approx = model === "flow-ode-solver" ? euler(steps) : Array.from({ length: steps + 1 }, (_, i): Point => [i / steps, i * (i - 1) / steps ** 2]);
    const series = [{ label: "Exact reference", points: exact }, { label: "Euler estimate", points: approx }];
    if (model === "flow-rectified") series.push({ label: "Constant velocity path", points: [[0, 0], [1, 1]] });
    return { ...shared, kind: "lines", xDomain: [0, 1], yDomain: [0, 1.05], xLabel: "Time", yLabel: "State", series };
  }
  if (model === "flow-ot") {
    return { ...shared, kind: "lines", xDomain: [0, 1], yDomain: [-2.2, 2.2], xLabel: "Interpolation time", yLabel: "Atom position", selectedX: input / 2,
      series: [{ label: "Ordered pair 1", points: [[0, -1], [1, -2]] }, { label: "Ordered pair 2", points: [[0, 1], [1, 2]] }, { label: "Crossed pair 1", points: [[0, -1], [1, 2]] }, { label: "Crossed pair 2", points: [[0, 1], [1, -2]] }] };
  }
  const range = [0, 1, 2].flatMap(i => scenarios[model](i).readings.map(([, v]) => v));
  return { ...shared, kind: "bars", xDomain: [-0.5, readings.length - 0.5], yDomain: [Math.min(...range, 0), Math.max(...range, 0.1)], xLabel: "Quantity (in readout order)", yLabel: "Value",
    series: [{ label: "Computed quantities", points: readings.map(([, value], i) => [i, value]) }],
    xTicks: readings.map((_, i) => i), xTickLabels: readings.map((_, i) => String(i + 1)) };
}

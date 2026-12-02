import type { CalculationResult } from "./calculations.ts";

type Reading = [string, number];
type Readings = Reading[];
type Lab = { cases: [string, string, string]; unit: string; read: (n: number) => Readings };
const lab = (cases: Lab["cases"], unit: string, read: Lab["read"]): Lab => ({ cases, unit, read });
const steps = [1, 2, 4];
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

const labs = {
  "end-guidance": lab(["Scale 0", "Scale 1", "Scale 3"], "Score units", i => {
    const classifier = 0.4, base = -0.8, scale = [0, 1, 3][i];
    return [["Base score", base], ["Scaled classifier score", scale * classifier], ["Guided score", base + scale * classifier]];
  }),
  "end-cfg": lab(["Weight 0", "Weight 1", "Weight 3"], "Prediction units", i => {
    const u = -0.5, c = 0.25, w = [0, 1, 3][i];
    return [["Unconditional", u], ["Conditional", c], ["Combined", u + w * (c - u)]];
  }),
  "end-consistency": lab(["Time 0.25", "Time 0.5", "Time 1"], "Coordinate", i => {
    const t = [0.25, 0.5, 1][i], x = 2 + 3 * t;
    return [["Noisy trajectory state", x], ["Exact endpoint predictor", x - 3 * t], ["Predictor with 10% slope error", x - 2.7 * t]];
  }),
  "end-ddpm": lab(["Signal retention 0.81", "Signal retention 0.49", "Signal retention 0.04"], "Signal units", i => {
    const a = [0.81, 0.49, 0.04][i];
    return [["Clean contribution", 2 * Math.sqrt(a)], ["Noise contribution", Math.sqrt(1 - a)], ["Observed noisy value", 2 * Math.sqrt(a) + Math.sqrt(1 - a)]];
  }),
  "end-dsm": lab(["Noise SD 0.5", "Noise SD 1", "Noise SD 2"], "Score units", i => {
    const s = [0.5, 1, 2][i], noisy = 1 + s;
    return [["Conditional target", -(noisy - 1) / s ** 2], ["Noisy marginal score", -noisy / (1 + s ** 2)]];
  }),
  "end-diffusion-language": lab(["1 step", "2 steps", "4 steps"], "Probability", i => {
    const visible = 0.8 ** steps[i];
    return [["Still original token", visible], ["Absorbed into MASK", 1 - visible]];
  }),
  "end-dit": lab(["Patch 2", "Patch 4", "Patch 8"], "Count", i => {
    const patch = [2, 4, 8][i], count = (16 / patch) ** 2;
    return [["Patch tokens", count], ["Dense attention entries per head", count ** 2]];
  }),
  "end-fast-sampling": lab(["Short run", "Two-pass guidance", "More steps"], "Milliseconds", i => {
    const [n, passes] = [[4, 1], [4, 2], [16, 1]][i];
    return [["Field evaluation cost", n * passes * 20], ["Fixed decode cost", 35], ["Total", n * passes * 20 + 35]];
  }),
  "end-progressive": lab(["Teacher step 0.1", "Teacher step 0.2", "Teacher step 0.4"], "State", i => {
    const h = [0.1, 0.2, 0.4][i], fine = (1 - h) ** 2;
    return [["Two teacher steps", fine], ["Naive double step", 1 - 2 * h], ["One step using distilled target slope", 1 + 2 * h * ((fine - 1) / (2 * h))]];
  }),
  "end-latent-diffusion": lab(["Downsample by 2", "Downsample by 4", "Downsample by 8"], "Spatial sites", i => {
    const factor = [2, 4, 8][i];
    return [["Image sites", 64 ** 2], ["Latent sites", (64 / factor) ** 2]];
  }),
  "end-schedule": lab(["Step 1", "Step 2", "Step 3"], "Variance fraction", i => {
    const cumulative = [0.1, 0.2, 0.3].slice(0, i + 1).reduce((v, b) => v * (1 - b), 1);
    return [["Cumulative signal", cumulative], ["Cumulative noise", 1 - cumulative]];
  }),
  "end-score": lab(["Location −2", "Location 0", "Location 2"], "Density / score", i => {
    const x = 2 * i - 2;
    return [["Standard normal density", Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI)], ["Score", -x]];
  }),
  "end-sde": lab(["Score −1", "Score 0", "Score 1"], "Drift units", i => {
    const s = i - 1;
    return [["Forward drift", -1], ["Reverse SDE drift", -1 - 4 * s], ["Probability-flow ODE drift", -1 - 2 * s]];
  }),
  "end-vpve": lab(["Noise variance 0", "Noise variance 0.5", "Noise variance 1"], "Marginal variance", i => {
    const q = i / 2, initial = 1;
    return [["VP data contribution", (1 - q) * initial], ["VP total variance", (1 - q) * initial + q], ["VE total variance", initial + q]];
  }),
  "end-cgan": lab(["Both conditions", "Ignore A", "Ignore B"], "Probability", i => {
    const a = i === 1 ? 0 : 1, b = i === 2 ? 0 : 1;
    return [["P(correct | A)", a], ["P(correct | B)", b], ["Overall accuracy", (a + b) / 2]];
  }),
  "end-cyclegan": lab(["Identity pair", "Swap and unswap", "Swap only once"], "Mismatch rate", i => {
    const f = (x: number) => i === 0 ? x : 1 - x, g = (x: number) => i === 1 ? 1 - x : x;
    return [["Cycle mismatches", [0, 1].filter(x => g(f(x)) !== x).length / 2], ["Label changes on forward pass", [0, 1].filter(x => f(x) !== x).length / 2]];
  }),
  "end-dcgan": lab(["Input side 4", "Input side 8", "Input side 16"], "Side length (pixels)", i => {
    const x = 4 * 2 ** i;
    return [["Input feature side", x], ["Transposed-convolution output side", (x - 1) * 2 - 2 + 4]];
  }),
  "end-gan": lab(["Fake logit −4", "Fake logit 0", "Fake logit 4"], "Gradient magnitude", i => {
    const p = sigmoid(4 * i - 4);
    return [["Discriminator probability", p], ["Saturating magnitude", p], ["Non-saturating magnitude", 1 - p]];
  }),
  "end-gp": lab(["Slope 0.5", "Slope 1", "Slope 2"], "Norm / penalty", i => {
    const a = [0.5, 1, 2][i];
    return [["Gradient norm", a], ["Unweighted penalty", (a - 1) ** 2], ["Penalty at λ=10", 10 * (a - 1) ** 2]];
  }),
  "end-collapse": lab(["Balanced generator", "Mostly mode A", "All mode A"], "Probability", i => {
    const p = [0.5, 0.9, 1][i];
    return [["Generated mode A", p], ["Generated mode B", 1 - p], ["TV distance to balanced data", Math.abs(p - 0.5)]];
  }),
  "end-style": lab(["Scale 0.5", "Scale 1", "Scale 2"], "Weight norm", i => {
    const s = [0.5, 1, 2][i], raw = Math.hypot(3 * s, 4);
    return [["Modulated weight norm", raw], ["Demodulated weight norm", raw / Math.sqrt(raw * raw + 1e-8)]];
  }),
  "end-instability": lab(["Step size 0.1", "Step size 0.5", "Step size 1"], "Distance from saddle", i => {
    const h = [0.1, 0.5, 1][i];
    let x = 1, y = 0;
    for (let step = 0; step < 3; step++) { x -= h * y; y += h * x; }
    return [["Initial distance", 1], ["After three simultaneous steps", (1 + h * h) ** 1.5], ["After three alternating steps", Math.hypot(x, y)]];
  }),
  "end-wgan": lab(["Shift 0", "Shift 1", "Shift 3"], "Distance / critic gap", i => {
    const a = [0, 1, 3][i];
    return [["Wasserstein-1 distance", a], ["Gap for critic f(x)=−x", a], ["Gap for constant critic", 0]];
  }),
  "end-modelling": lab(["Perfect match", "Overweight A", "All mass on A"], "Probability / loss", i => {
    const q = [0.5, 0.75, 1][i], floor = 0.001;
    return [["Model mass on A", q], ["Model mass on B", 1 - q], ["Balanced-data clipped NLL", -(Math.log(Math.max(q, floor)) + Math.log(Math.max(1 - q, floor))) / 2]];
  }),
  "end-safety": lab(["Threshold low", "Threshold middle", "Threshold high"], "Cases out of 8", i => {
    const flagged = [0.2, 0.5, 0.8][i], harmful = [0.9, 0.7, 0.3], allowed = [0.8, 0.4, 0.25, 0.15, 0.05];
    return [["Harmful cases missed", harmful.filter(v => v < flagged).length], ["Allowed cases blocked", allowed.filter(v => v >= flagged).length]];
  }),
  "end-systems": lab(["Short context", "Medium context", "Long context"], "Milliseconds", i => {
    const prefill = [10, 30, 90][i], decode = 12 * 5;
    return [["Queue", 15], ["Prefill", prefill], ["Decode", decode], ["Time to finish", 15 + prefill + decode]];
  }),
  "end-tools": lab(["One requested call", "Two requested calls", "Four requested calls"], "Tool calls", i => {
    const total = steps[i], cap = 2;
    return [["Requested", total], ["Allowed within budget", Math.min(total, cap)], ["Denied by budget", Math.max(0, total - cap)]];
  }),
  "end-infra": lab(["Batch 1", "Batch 2", "Batch 4"], "Per batch", i => {
    const b = steps[i], ms = 30 + 10 * b;
    return [["Batch latency (ms)", ms], ["Throughput (items / second)", 1000 * b / ms]];
  }),
  "end-causal": lab(["No imbalance", "Moderate imbalance", "High imbalance"], "Probability difference", i => {
    const d = [0, 0.25, 0.5][i], treated = 0.5 + d / 2, control = 0.5 - d / 2;
    const risk = (share: number, treatment: number) => 0.2 + 0.4 * share + 0.1 * treatment;
    return [["Crude risk difference", risk(treated, 1) - risk(control, 0)], ["Standardized difference", risk(0.5, 1) - risk(0.5, 0)]];
  }),
  "end-vision": lab(["Offset 0", "Offset 1", "Offset 2"], "Area / overlap", i => {
    const inter = Math.max(0, 2 - i) * 2, union = 8 - inter;
    return [["Intersection area", inter], ["Union area", union], ["IoU", inter / union]];
  }),
  "end-transformer": lab(["Query scale 0", "Query scale 1", "Query scale 2"], "Attention / output", i => {
    const a = sigmoid(i);
    return [["Weight on K1", a], ["Weight on K2", 1 - a], ["Output from values 3 and 1", 3 * a + 1 - a]];
  }),
  "end-generative-ai": lab(["Both answers valid", "One answer valid", "No answers valid"], "Outputs out of 4", i => {
    const uniqueValid = 2 - i, perAnswer = 2;
    return [["Valid generations", uniqueValid * perAnswer], ["Unique valid forms", uniqueValid], ["Invalid generations", 4 - uniqueValid * perAnswer]];
  }),
  "end-graph-ml": lab(["One neighbor", "Two neighbors", "Three neighbors"], "Scalar message", i => {
    const xs = [2, 4, 8].slice(0, i + 1), total = xs.reduce((a, b) => a + b, 0);
    return [["Sum aggregator", total], ["Mean aggregator", total / xs.length]];
  }),
  "end-interpretability": lab(["Ablate A", "Ablate B", "Ablate both"], "Logit", i => {
    const [a, b] = [[0, 1], [1, 0], [0, 0]][i];
    return [["Original logit", 5], ["After intervention", 1 + a + b + 2 * a * b], ["Logit change", a + b + 2 * a * b - 4]];
  }),
  "end-sequence": lab(["Start with graph search", "Start with gradients", "Start with diffusion"], "Required items", i => {
    const prereqs = [["states"], ["derivatives", "vectors"], ["probability", "gradients", "vectors"]][i], known = new Set(["states", "vectors"]);
    return [["Total prerequisites", prereqs.length], ["Already covered", prereqs.filter(p => known.has(p)).length], ["Still to cover", prereqs.filter(p => !known.has(p)).length]];
  }),
  "end-patterns": lab(["Greedy choice", "Two-edge route", "Lower-cost detour"], "Route cost", i => {
    const route = [[1, 8], [3, 3], [2, 1, 1]][i];
    return [["First edge", route[0]], ["Total path", route.reduce((a, b) => a + b, 0)]];
  }),
  "end-ml": lab(["Predict zero", "Predict one", "Predict two"], "Mean squared error", i => {
    const mse = (y: number[]) => y.reduce((s, x) => s + (x - i) ** 2, 0) / y.length;
    return [["Training [0,1,2]", mse([0, 1, 2])], ["Held-out [0,0]", mse([0, 0])]];
  }),
  "end-train": lab(["Step size 0.25", "Step size 0.75", "Step size 1.25"], "Loss", i => {
    const eta = [0.25, 0.75, 1.25][i], w = 2 - 4 * eta;
    return [["Before update", 4], ["After update", w ** 2]];
  }),
  "end-moe": lab(["Balanced routing", "One extra token to A", "All tokens to A"], "Tokens", i => {
    const a = [2, 3, 4][i], b = 4 - a, capacity = 2;
    return [["Routed to A", a], ["Routed to B", b], ["Total overflow", Math.max(0, a - capacity) + Math.max(0, b - capacity)]];
  }),
  "end-multimodal": lab(["Audio weighted 0", "Audio weighted 0.5", "Audio weighted 1"], "Candidate similarity", i => {
    const w = i / 2;
    return [["Candidate A", (1 - w) * 0.8 + w * 0.2], ["Candidate B", (1 - w) * 0.4 + w * 0.9]];
  }),
  "end-projects": lab(["Baseline", "Candidate A", "Candidate B"], "Acceptance metrics", i => {
    const [success, latency] = [[5, 40], [7, 55], [8, 90]][i];
    return [["Task successes out of 10", success], ["Latency (ms)", latency], ["Meets both gates (1=yes)", +(success >= 7 && latency <= 60)]];
  }),
  "end-portfolio": lab(["One seed", "Two seeds", "Three seeds"], "Accuracy percent", i => {
    const xs = [82, 78, 83].slice(0, i + 1);
    return [["Mean accuracy", xs.reduce((a, b) => a + b, 0) / xs.length], ["Minimum", Math.min(...xs)], ["Maximum", Math.max(...xs)]];
  }),
  "end-programming": lab(["Cache 1 entry", "Cache 2 entries", "Cache 3 entries"], "Requests", i => {
    const recent: string[] = [], requests = ["A", "B", "A", "C", "A", "B"];
    let hits = 0;
    for (const req of requests) {
      const index = recent.indexOf(req);
      if (index >= 0) { hits++; recent.splice(index, 1); }
      recent.push(req);
      if (recent.length > i + 1) recent.shift();
    }
    return [["Cache hits", hits], ["Cache misses", requests.length - hits]];
  }),
  "end-reasoning": lab(["1 candidate", "2 candidates", "4 candidates"], "Probability", i => {
    const n = steps[i];
    return [["At least one correct", 1 - 0.6 ** n], ["All candidates wrong", 0.6 ** n]];
  }),
  "end-rl": lab(["Discount 0", "Discount 0.5", "Discount 0.9"], "Discounted return", i => {
    const g = [0, 0.5, 0.9][i];
    return [["Immediate reward 2", 2], ["Reward 5 after two steps", 5 * g ** 2]];
  }),
  "end-selfsupervision": lab(["Mask 1", "Mask 2", "Mask 3"], "Tokens out of 4", i => [["Visible inputs", 3 - i], ["Observed reconstruction targets", i + 1]]),
  "end-papers": lab(["Matched evaluation", "Harder test", "No shared evaluation"], "Reported percent", i => {
    const scores: Readings[] = [[["Baseline on set A", 72], ["Candidate on set A", 76]], [["Baseline on harder set B", 62], ["Candidate on harder set B", 64]], [["Baseline on set A", 72], ["Candidate on set B", 64]]];
    return scores[i];
  }),
  "end-research": lab(["4 paired examples", "8 paired examples", "16 paired examples"], "Uncertainty units", i => {
    const n = 4 * steps[i];
    return [["Mean paired improvement", 0.1], ["Standard error if SD=0.2", 0.2 / Math.sqrt(n)]];
  }),
  "end-rag": lab(["Retrieve 1", "Retrieve 2", "Retrieve 4"], "Retrieval ratio", i => {
    const n = steps[i], found = [1, 0, 0, 1].slice(0, n).reduce((a, b) => a + b, 0);
    return [["Precision at k", found / n], ["Recall at k", found / 2]];
  }),
  "end-speech": lab(["8 kHz", "16 kHz", "48 kHz"], "Samples", i => {
    const sr = [8000, 16000, 48000][i];
    return [["20 ms window", 0.02 * sr], ["10 ms hop", 0.01 * sr]];
  }),
  "end-state-space": lab(["After 1 step", "After 2 steps", "After 4 steps"], "Hidden state", i => {
    const n = steps[i];
    return [["Decay 0.5", 0.5 ** n], ["Decay 0.9", 0.9 ** n]];
  }),
} satisfies Record<string, Lab>;

export type FinalLessonModel = keyof typeof labs;
export const finalLessonModels = Object.keys(labs) as FinalLessonModel[];
export const isFinalLessonModel = (name: string): name is FinalLessonModel => Object.hasOwn(labs, name);

export function calculateFinalLesson(model: FinalLessonModel, n: number): CalculationResult {
  if (!Number.isInteger(n) || n < 0 || n > 2) throw new Error("Choose an available example");
  const { cases, unit, read } = labs[model];
  const readings = read(n), all = cases.flatMap((_, i) => read(i).map(([, value]) => value));
  const values = readings.map(([label, value]) => ({ label, value, unit: "" }));
  const summary = `${cases[n]}. ${readings.map(([k, v], i) => `${i + 1}. ${k}: ${Number(v.toFixed(5))}`).join(" · ")}.`;
  if (model === "end-schedule" || model === "end-state-space" || model === "end-diffusion-language") {
    const time = model === "end-schedule" ? [1, 2, 3] : steps;
    const series = readings.map(([label], j) => ({ label, points: time.map((t, i): [number, number] => [t, read(i)[j][1]]) }));
    return { kind: "lines", xDomain: [time[0], time[2]], yDomain: [0, 1], xTicks: time, xLabel: "Step", yLabel: unit,
      series, selectedX: time[n], controlValue: cases[n], summary, values };
  }
  if (model === "end-vision") {
    const rows = 2, columns = 4;
    return { kind: "matrix", xDomain: [0, 1], yDomain: [0, 1], xLabel: "", yLabel: "", series: [], controlValue: cases[n], summary, values,
      grid: { title: "Compare two 2×2 boxes", summary: "R is reference only, P is prediction only, and R+P is their intersection.", rows, columns,
        legend: ["R · reference", "P · prediction", "R+P · overlap"],
        cells: Array.from({ length: rows * columns }, (_, j) => {
          const row = Math.floor(j / columns), column = j % columns;
          const reference = column < 2, prediction = column >= n && column < n + 2;
          return { row, column, label: reference ? prediction ? "R+P" : "R" : prediction ? "P" : "·", accent: reference && prediction, selected: prediction && !reference };
        }) } };
  }
  if (model === "end-infra" || model === "end-projects") {
    return { kind: "matrix", xDomain: [0, 1], yDomain: [0, 1], xLabel: "", yLabel: "", series: [], controlValue: cases[n], summary, values,
      matrices: [{ label: "Compare metrics in their own units", rowLabels: cases, columnLabels: readings.map(([label]) => label),
        entries: cases.map((_, i) => read(i).map(([, v]) => v)) }] };
  }
  return { kind: "bars", xDomain: [-0.5, readings.length - 0.5], yDomain: [Math.min(0, ...all), Math.max(0.01, ...all)],
    xTicks: readings.map((_, i) => i), xTickLabels: readings.map((_, i) => String(i + 1)), xLabel: "Quantity (in readout order)", yLabel: unit,
    series: [{ label: unit, points: readings.map(([, v], i) => [i, v]) }], controlValue: cases[n], summary, values };
}

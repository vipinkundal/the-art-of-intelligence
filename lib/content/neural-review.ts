import type { CalculationResult } from "./calculations.ts";

type Reading = ReadonlyArray<readonly [string, number]>;
type Experiment = { cases: string[]; axis: string; read: (caseIndex: number) => Reading };
const experiment = (cases: string[], axis: string, read: Experiment["read"]): Experiment => ({ cases, axis, read });
const shape = (w: number, k: number, p = 0, s = 1, d = 1) => Math.floor((w + 2 * p - d * (k - 1) - 1) / s) + 1;
const correlation = (signal: number[], kernel: number[]) => Array.from({ length: signal.length - kernel.length + 1 }, (_, i) => kernel.reduce((sum, k, j) => sum + k * signal[i + j], 0));
const norm = (xs: number[]) => Math.hypot(...xs);
const softmax = (xs: number[], t: number) => {
  const exps = xs.map(x => Math.exp((x - Math.max(...xs)) / t));
  return exps.map(x => x / exps.reduce((a, b) => a + b, 0));
};
const statistics = (xs: number[]) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return { mean, sd: norm(xs.map(x => x - mean)) / Math.sqrt(xs.length), rms: norm(xs) / Math.sqrt(xs.length) };
};

const experiments = {
  "dl-activation": experiment(["x=−2", "x=0", "x=2"], "Activation value", n => {
    const x = n * 2 - 2;
    return [["ReLU", Math.max(0, x)], ["Sigmoid", 1 / (1 + Math.exp(-x))], ["Tanh", Math.tanh(x)]];
  }),
  "dl-alexnet": experiment(["ReLU unit", "Dropout 25%", "Dropout 50%"], "Training activation", n => {
    const keep = [1, 0.75, 0.5][n];
    return [["ReLU input −2", Math.max(0, -2)], ["Retained +2 unit", 2 / keep], ["Mean +2 unit", keep * (2 / keep)]];
  }),
  "dl-backprop": experiment(["x=1", "x=2", "x=3"], "Value", n => {
    const x = n + 1, w = 2, error = w * x - 1;
    return [["Prediction", w * x], ["Loss", error ** 2 / 2], ["Weight gradient", error * x]];
  }),
  "dl-batchnorm": experiment(["Batch [0,2]", "Batch [0,4]", "Batch [0,8]"], "Activation value", n => {
    const xs = [0, 2 ** (n + 1)], { mean, sd } = statistics(xs);
    return [["Batch mean", mean], ["Centered first", xs[0] - mean], ["Normalized first", (xs[0] - mean) / Math.sqrt(sd ** 2 + 1e-5)]];
  }),
  "dl-computational-graphs": experiment(["x=1", "x=2", "x=3"], "Derivative contribution", n => {
    const x = n + 1;
    return [["Via square", 2 * x], ["Via linear term", 3], ["Total", 2 * x + 3]];
  }),
  "dl-cross-correlation": experiment(["Offset 0", "Offset 1", "Offset 2"], "Signal / response", n => {
    const x = [1, 3, 2, 0];
    return [["First sample", x[n]], ["Second sample", x[n + 1]], ["Response", correlation(x, [1, -1])[n]]];
  }),
  "dl-augmentation": experiment(["Original", "Horizontal flip", "Darken 50%"], "Coordinate / brightness (normalized)", n => {
    const left = n === 1 ? 0.5 : 0.2, right = n === 1 ? 0.8 : 0.5;
    return [["Box left", left], ["Box right", right], ["Brightness", n === 2 ? 0.4 : 0.8]];
  }),
  "dl-overview": experiment(["One layer", "Two layers", "Three layers"], "Gradient magnitude", n => {
    const count = n + 1;
    return [["Slope ½", 0.5 ** count], ["Slope 1", 1], ["Slope 2", 2 ** count]];
  }),
  "dl-densenet": experiment(["Layer 1", "Layer 2", "Layer 3"], "Channels", n => [["Input", 16 + 8 * n], ["New", 8], ["After concatenate", 16 + 8 * (n + 1)]]),
  "dl-separable": experiment(["8 output channels", "16 output channels", "32 output channels"], "Kernel weights", n => {
    const o = 8 * 2 ** n;
    return [["Dense 3×3", 9 * 8 * o], ["Depthwise", 9 * 8], ["Pointwise", 8 * o], ["Factorized total", 9 * 8 + 8 * o]];
  }),
  "dl-dilation": experiment(["Dilation 1", "Dilation 2", "Dilation 3"], "Samples", n => [["Kernel taps", 3], ["Covered span", 2 * (n + 1) + 1], ["Valid length", shape(12, 3, 0, 1, n + 1)]]),
  "dl-convolution": experiment(["Offset 0", "Offset 1", "Offset 2"], "Response", n => {
    const x = [1, 3, 2, 0], k = [1, -1];
    return [["Correlation", correlation(x, k)[n]], ["Convolution", correlation(x, [...k].reverse())[n]]];
  }),
  "dl-dropout": experiment(["Keep all", "Keep 75%", "Keep 50%"], "Activation / variance", n => {
    const q = [1, 0.75, 0.5][n];
    return [["Retained", 3 / q], ["Expected", 3], ["Variance", 9 * (1 - q) / q]];
  }),
  "dl-efficientnet": experiment(["Scale exponent 0", "Scale exponent 1", "Scale exponent 2"], "Relative multiplier", n => {
    const d = 1.2 ** n, w = 1.1 ** n, r = 1.15 ** n;
    return [["Depth", d], ["Width", w], ["Resolution", r], ["Compute proxy", d * w ** 2 * r ** 2]];
  }),
  "dl-encoder-decoder": experiment(["Latent 1", "Latent 2", "Latent 3"], "Coordinate / squared error", n => {
    const x = [3, 2, 1], decoded = x.map((v, i) => i <= n ? v : 0);
    return [["Decoded 1", decoded[0]], ["Decoded 2", decoded[1]], ["Decoded 3", decoded[2]], ["Error", x.reduce((s, v, i) => s + (v - decoded[i]) ** 2, 0)]];
  }),
  "dl-clip": experiment(["Threshold 2", "Threshold 4", "Threshold 8"], "Gradient value / norm", n => {
    const scale = Math.min(1, [2, 4, 8][n] / 5);
    return [["First component", 3 * scale], ["Second component", 4 * scale], ["Resulting norm", 5 * scale]];
  }),
  "dl-inception": experiment(["Bottleneck 4", "Bottleneck 8", "Bottleneck 16"], "Branch weights", n => {
    const b = 4 * 2 ** n;
    return [["Direct 3×3", 9 * 32 * 16], ["Reduce 1×1", 32 * b], ["Reduced 3×3", 9 * b * 16], ["Reduced total", 32 * b + 9 * b * 16]];
  }),
  "dl-distillation": experiment(["Temperature 1", "Temperature 2", "Temperature 4"], "Teacher probability", n => softmax([3, 1, 0], 2 ** n).map((p, i) => [`Class ${i + 1}`, p])),
  "dl-smoothing": experiment(["ε=0", "ε=0.15", "ε=0.30"], "Target probability", n => {
    const e = n * 0.15;
    return [["Correct", 1 - e + e / 3], ["Other A", e / 3], ["Other B", e / 3]];
  }),
  "dl-layernorm": experiment(["Offset 0", "Offset 3", "Offset 6"], "Centered normalized feature", n => {
    const xs = [1, 2, 3].map(x => x + 3 * n), { mean, sd } = statistics(xs);
    return xs.map((x, i) => [`Feature ${i + 1}`, (x - mean) / Math.sqrt(sd ** 2 + 1e-5)]);
  }),
  "dl-lenet": experiment(["Input side 28", "Input side 32", "Input side 36"], "Spatial side (pixels)", n => {
    const x = 28 + 4 * n, c1 = shape(x, 5), p1 = shape(c1, 2, 0, 2), c2 = shape(p1, 5);
    return [["Convolution 1", c1], ["Subsample 1", p1], ["Convolution 2", c2], ["Subsample 2", shape(c2, 2, 0, 2)]];
  }),
  "dl-mobilenet": experiment(["Width factor ¼", "Width factor ½", "Width factor 1"], "Weights", n => {
    const a = [0.25, 0.5, 1][n], i = 32 * a, o = 64 * a;
    return [["Depthwise", 9 * i], ["Pointwise", i * o], ["Total", 9 * i + i * o]];
  }),
  "dl-mlp": experiment(["Input (0,0)", "Input (0,1)", "Input (1,1)"], "Activation value", n => {
    const x = n, h1 = Math.max(0, x), h2 = Math.max(0, x - 1);
    return [["Hidden 1", h1], ["Hidden 2", h2], ["XOR output", h1 - 2 * h2]];
  }),
  "dl-neural-networks": experiment(["Bias −1", "Bias 0", "Bias +1"], "Neuron value", n => {
    const dot = 2 * 0.5 - 3 * 0.25, z = dot + n - 1;
    return [["Weighted sum", dot], ["With bias", z], ["ReLU output", Math.max(0, z)]];
  }),
  "dl-normalization": experiment(["Raw value 4", "Raw value 10", "Raw value 16"], "Standard score", n => {
    const x = 4 + 6 * n;
    return [["Training stats", (x - 10) / 3], ["Shifted stats", (x - 16) / 6]];
  }),
  "dl-padding": experiment(["No padding", "One zero each side", "Two zeros each side"], "Samples", n => [["Original length", 7], ["Padded length", 7 + 2 * n], ["Valid outputs", shape(7, 3, n)]]),
  "dl-perceptron": experiment(["x=(0,0)", "x=(1,0)", "x=(1,1)"], "Score / class", n => {
    const score = n - 1.5;
    return [["Score", score], ["Predicted class", +(score >= 0)]];
  }),
  "dl-pooling": experiment(["Window [1,5]", "Window [5,5]", "Window [5,9]"], "Pooled value", n => {
    const x = [[1, 5], [5, 5], [5, 9]][n];
    return [["Maximum", Math.max(...x)], ["Mean", (x[0] + x[1]) / 2]];
  }),
  "dl-receptive": experiment(["Layer 1", "Layer 2", "Layer 3"], "Input positions", n => {
    let field = 1, jump = 1;
    for (let i = 0; i <= n; i++) { field += 2 * jump; jump *= i === 1 ? 1 : 2; }
    return [["Field span", field], ["Output spacing", jump]];
  }),
  "dl-regularization": experiment(["λ=0", "λ=0.5", "λ=2"], "Objective value", n => {
    const l = [0, 0.5, 2][n];
    return [["Weight 1", 2 + l], ["Weight 2", 0.5 + 4 * l]];
  }),
  "dl-representation": experiment(["Keep x", "Keep y", "Keep x+y"], "Euclidean distance", n => {
    const encode = ([x, y]: number[]) => [x, y, x + y][n], a = encode([0, 0]);
    return [["A to B", Math.abs(a - encode([0, 2]))], ["A to C", Math.abs(a - encode([1, 0]))]];
  }),
  "dl-residual-connections": experiment(["Residual slope −½", "Residual slope 0", "Residual slope ½"], "Derivative", n => {
    const a = (n - 1) / 2;
    return [["Residual branch", a], ["Identity branch", 1], ["Sum", 1 + a]];
  }),
  "dl-residual-networks": experiment(["1 block", "2 blocks", "3 blocks"], "End-to-end derivative", n => [["Plain chain", 0.2 ** (n + 1)], ["Residual chain", 1.2 ** (n + 1)]]),
  "dl-resnet": experiment(["Bottleneck 16", "Bottleneck 32", "Bottleneck 64"], "Main-path weights", n => {
    const b = 16 * 2 ** n;
    return [["Reduce 1×1", 128 * b], ["Spatial 3×3", 9 * b * b], ["Expand 1×1", b * 128], ["Total", 256 * b + 9 * b * b]];
  }),
  "dl-rmsnorm": experiment(["Offset 0", "Offset 2", "Offset 4"], "Normalized feature", n => {
    const xs = [-1, 0, 1].map(x => x + 2 * n), { mean, sd, rms } = statistics(xs);
    return [["RMS first", xs[0] / Math.sqrt(rms ** 2 + 1e-5)], ["LayerNorm first", (xs[0] - mean) / Math.sqrt(sd ** 2 + 1e-5)], ["RMS output mean", mean / Math.sqrt(rms ** 2 + 1e-5)]];
  }),
  "dl-stride": experiment(["Stride 1", "Stride 2", "Stride 3"], "Valid outputs / last start", n => {
    const s = n + 1, length = shape(10, 3, 0, s);
    return [["Output count", length], ["Last window start", (length - 1) * s]];
  }),
  "dl-equivariance": experiment(["Shift 0", "Shift 1", "Shift 2"], "Sample value", n => {
    const shift = (xs: number[], k: number) => xs.map((_, i) => xs[(i - k + xs.length) % xs.length]);
    const roll = (xs: number[]) => xs.map((x, i) => x - xs[(i + 1) % xs.length]);
    const input = [1, 2, 0, 0], a = roll(shift(input, n)), b = shift(roll(input), n);
    return [["Filter then shift (index 0)", b[0]], ["Shift then filter (index 0)", a[0]], ["Maximum discrepancy", Math.max(...a.map((v, i) => Math.abs(v - b[i])))]];
  }),
  "dl-unet": experiment(["Decoder side 32", "Decoder side 48", "Decoder side 64"], "Spatial side", n => {
    const d = 32 + 16 * n, skip = 64;
    return [["Skip", skip], ["Decoder", d], ["Crop per side", (skip - d) / 2]];
  }),
  "dl-unet-architectures": experiment(["Skip 16 ch", "Skip 32 ch", "Skip 64 ch"], "Channels", n => {
    const s = 16 * 2 ** n;
    return [["Encoder skip", s], ["Decoder", 32], ["Concatenated", s + 32]];
  }),
  "dl-universal": experiment(["2 intervals", "4 intervals", "8 intervals"], "Worst interpolation error", n => {
    const m = 2 ** (n + 1);
    return [["Linear interpolation", 1 / (4 * m ** 2)], ["Single secant", 1 / 4]];
  }),
  "dl-vgg": experiment(["One 3×3", "Two 3×3", "Three 3×3"], "Weights per channel pair", n => {
    const k = n + 1;
    return [["Stack", 9 * k], ["One same-span kernel", (1 + 2 * k) ** 2]];
  }),
  "dl-decay": experiment(["1 update", "2 updates", "3 updates"], "Weight value", n => [["With decay", 2 * 0.95 ** (n + 1)], ["Without decay", 2]]),
  "dl-initialization": experiment(["Fan-in 16", "Fan-in 32", "Fan-in 64"], "Preactivation variance", n => {
    const fan = 16 * 2 ** n;
    return [["Var(w)=0.01", fan * 0.01], ["Var(w)=1/fan-in", fan / fan], ["Var(w)=2/fan-in", 2 * fan / fan]];
  }),
  "review-analogy": experiment(["A→X, B→Y, C→Z", "A→Y, B→X, C→Z", "A→Z, B→Y, C→X"], "Edges preserved (0 or 1)", n => {
    const m = [[0, 1, 2], [1, 0, 2], [2, 1, 0]][n];
    const has = (a: number, b: number) => b - a === 1;
    return [["A→B", +has(m[0], m[1])], ["B→C", +has(m[1], m[2])]];
  }),
  "review-cdcl": experiment(["Decide A=false", "Propagate B", "Learn and backjump"], "Decision level / Boolean indicator", n => {
    const reason = [1, 2], conflict = [1, -2], pivot = 2;
    const resolvent = new Set([...reason.filter(x => x !== pivot), ...conflict.filter(x => x !== -pivot)]);
    return [["B assigned", +(n === 1)], ["Conflict seen", +(n >= 1)], ["Learned A", +(n === 2 && resolvent.has(1))], ["Current level", +(n < 2)]];
  }),
  "review-fuzzy": experiment(["18°C", "22°C", "26°C"], "Membership", n => {
    const warm = (18 + 4 * n - 16) / 12, humid = 0.6;
    return [["Warm", warm], ["Humid", humid], ["AND (min)", Math.min(warm, humid)], ["OR (max)", Math.max(warm, humid)]];
  }),
  "review-multiagent": experiment(["Both through center", "A waits one step", "A takes bypass"], "Number of conflicts", n => {
    const a = [[0, 1, 2], [0, 0, 1, 2], [0, 3, 2]][n], b = [4, 1, 5];
    const pos = (p: number[], t: number) => p[Math.min(t, p.length - 1)];
    let vertices = 0, swaps = 0;
    for (let t = 1; t < Math.max(a.length, b.length); t++) {
      if (pos(a, t) === pos(b, t)) vertices++;
      if (pos(a, t - 1) !== pos(a, t) && pos(a, t - 1) === pos(b, t) && pos(b, t - 1) === pos(a, t)) swaps++;
    }
    return [["Vertex conflicts", vertices], ["Edge swaps", swaps]];
  }),
  "review-walksat": experiment(["Assignment 00", "Assignment 01", "Assignment 10"], "Unsatisfied clauses", n => {
    const breaks = (a: number, b: number) => +!(a || b) + +!(a || !b);
    const [a, b] = [[0, 0], [0, 1], [1, 0]][n];
    return [["Current", breaks(a, b)], ["Flip A", breaks(1 - a, b)], ["Flip B", breaks(a, 1 - b)]];
  }),
  "foundation-overview": experiment(["0 errors", "1 error", "2 errors"], "Accuracy on 4 examples", n => [["Fixed reference", 0.75], ["Measured classifier", (4 - n) / 4]]),
  "foundation-what": experiment(["Both positives found", "One positive found", "Neither positive found"], "Count per 8 cases", n => {
    const [tp, fp] = [[2, 2], [1, 1], [0, 0]][n];
    return [["True positives", tp], ["False positives", fp], ["False negatives", 2 - tp], ["True negatives", 6 - fp]];
  }),
};

export type NeuralReviewModel = keyof typeof experiments;
export const neuralReviewModels = Object.keys(experiments) as NeuralReviewModel[];
export const isNeuralReviewModel = (model: string): model is NeuralReviewModel => Object.hasOwn(experiments, model);
export function calculateNeuralReview(model: NeuralReviewModel, n: number): CalculationResult {
  const { cases, read, axis } = experiments[model];
  if (!Number.isInteger(n) || n < 0 || n >= cases.length) throw new Error("Invalid experiment case");
  const readings = read(n);
  const values = readings.map(([label, value]) => ({ label, value, unit: "" }));
  const controlValue = cases[n];
  const summary = `${controlValue}. ${readings.map(([label, v], i) => `${i + 1}. ${label} = ${Number(v.toFixed(5))}`).join(" · ")}`;
  if (model === "dl-activation") {
    const functions = [
      { label: "ReLU", fn: (x: number) => Math.max(0, x) },
      { label: "Sigmoid", fn: (x: number) => 1 / (1 + Math.exp(-x)) },
      { label: "Tanh", fn: Math.tanh },
    ];
    return { kind: "lines", xDomain: [-3, 3], yDomain: [-1, 3], xTicks: [-3, -2, 0, 2, 3],
      xLabel: "Preactivation", yLabel: axis, selectedX: n * 2 - 2, controlValue, summary, values,
      series: functions.map(({ label, fn }) => ({ label, points: Array.from({ length: 61 }, (_, i) => { const x = i / 10 - 3; return [x, fn(x)]; }) })) };
  }
  if (model === "review-cdcl") {
    const nodes = [
      { id: "a", label: "¬A", x: 57, y: 50, observed: true, state: "Decision L1" },
      { id: "b", label: "B", x: 160, y: 167, observed: false, state: "Forced by C1" },
      { id: "conflict", label: "×", x: 263, y: 288, observed: false, state: "C2 conflict" },
    ];
    const edges = [
      { from: "a", to: "b", directed: true, label: "C1" },
      { from: "a", to: "conflict", directed: true, accent: true, label: "C2" },
      { from: "b", to: "conflict", directed: true, accent: true },
    ];
    return { kind: "matrix", xDomain: [0, 1], yDomain: [0, 1], xLabel: "", yLabel: "", series: [], controlValue, values,
      summary: ["Decide A=false at level one. The first clause now requires B.", "C1 forces B=true and C2 is false. Analyze that conflict before taking another decision.", "Resolving C1 and C2 on B yields A. Backjump to zero and assert A=true."][n],
      graph: { title: "Reasons for the failed decision", height: 363, maxWidth: 400,
        summary: "C1 is A∨B and C2 is A∨¬B. The diagram shows the level-one branch. In the last case the learned unit replaces that branch.",
        nodes: n === 2 ? [{ id: "root", label: "A", x: 160, y: 105, observed: true, state: "Learned at L0" }] : nodes.slice(0, n ? 3 : 1),
        edges: n === 1 ? edges : [], ...(n === 2 ? { height: 190 } : {}) } };
  }
  if (model === "review-multiagent") {
    const a = [[0, 1, 2, 2], [0, 0, 1, 2], [0, 3, 2, 2]][n], b = [4, 1, 5, 5];
    const collision = a.flatMap((v, i) => v === b[i] ? [i] : []);
    return { kind: "lines", xDomain: [0, 3], yDomain: [-0.5, 5.5], xTicks: [0, 1, 2, 3], xLabel: "Discrete step", yLabel: "Vertex ID",
      series: [{ label: "A", points: a.map((v, i) => [i, v]) }, { label: "B", points: b.map((v, i) => [i, v]) }],
      markers: collision.map(i => ({ label: `Shared vertex at step ${i}`, point: [i, a[i]] })),
      controlValue, values, summary: `${controlValue}. A visits ${a.join("→")} and B visits ${b.join("→")}. ${collision.length ? "Both occupy vertex 1 at step 1." : "There is no shared vertex or opposite-edge swap."} Read vertices at integer steps. Lines join successive labels and do not show physical coordinates.` };
  }
  const all = cases.flatMap((_, i) => read(i).map(([, v]) => v));
  const lo = Math.min(0, ...all), hi = Math.max(0, ...all);
  return {
    kind: "bars", xDomain: [-0.5, readings.length - 0.5], yDomain: [lo, hi === lo ? hi + 1 : hi],
    xTicks: readings.map((_, i) => i), xTickLabels: readings.map((_, i) => String(i + 1)),
    xLabel: "Quantity (see readout)", yLabel: axis,
    series: [{ label: axis, points: readings.map(([, v], i) => [i, v]) }],
    controlValue, summary, values,
  };
}

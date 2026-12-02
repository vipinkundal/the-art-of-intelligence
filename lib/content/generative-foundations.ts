import type { CalculationResult } from "./calculations.ts";

type Case = { label: string; axis: string; values: [string, number][] };
const view = (label: string, axis: string, values: [string, number][]): Case => ({ label, axis, values });
const gaussianKL = (mean: number, variance: number) => (mean ** 2 + variance - 1 - Math.log(variance)) / 2;
const fmt = (n: number) => Number(n.toFixed(5));
const cases = {
  "gen-autoencode": (i: number) => {
    const directions = [[1, 0], [Math.SQRT1_2, Math.SQRT1_2], [0, 1]];
    const [u, v] = directions[i], code = 3 * u + v, a = code * u, b = code * v;
    return view(`Bottleneck direction ${45 * i}°`, "Value / squared error", [["Latent coordinate", code], ["Decoded x", a], ["Decoded y", b], ["Squared error", (3 - a) ** 2 + (1 - b) ** 2]]);
  },
  "gen-latent": (i: number) => {
    const prior = [0.2, 0.5, 0.8][i];
    const a = 0.9 * prior, b = 0.3 * (1 - prior);
    return view(`P(Z=A)=${prior}`, "Probability", [["A contribution", a], ["B contribution", b], ["Marginal P(X=1)", a + b], ["Posterior P(A|X=1)", a / (a + b)]]);
  },
  "gen-vae": (i: number) => {
    const mean = i, variance = 0.25, kl = gaussianKL(mean, variance);
    return view(`Posterior mean ${mean}`, "Nats", [["Reconstruction NLL", 2], ["KL to prior", kl], ["Negative ELBO", 2 + kl]]);
  },
  "gen-beta": (i: number) => {
    const beta = [0.5, 1, 4][i];
    return view(`β=${beta}`, "Objective units", [["Code A: 1 + β·1", 1 + beta], ["Code B: 2 + β·0.2", 2 + 0.2 * beta]]);
  },
  "gen-vq": (i: number) => {
    const z = [-0.8, 0.2, 1.6][i], codes = [-1, 0, 2];
    const distances = codes.map(c => (z - c) ** 2);
    const winner = codes[distances.indexOf(Math.min(...distances))];
    return view(`Encoder output ${z} selects code ${winner}`, "Squared distance", codes.map((c, j) => [`Code ${c}`, distances[j]]));
  },
  "gen-sparse": (i: number) => {
    const lambda = [0, 0.5, 2][i];
    return view(`λ=${lambda}`, "Objective units", [["Dense [1,1,1]", 0.5 + 3 * lambda], ["Sparse [2,0,0]", 1.2 + 2 * lambda]]);
  },
  "gen-contract": (i: number) => {
    const x = [-2, 0, 2][i], h = Math.tanh(x), deriv = 1 - h ** 2;
    return view(`Input x=${x}`, "Code / local sensitivity", [["Code tanh(x)", h], ["Local derivative", deriv], ["Squared Jacobian penalty", deriv ** 2]]);
  },
  "gen-denoise": (i: number) => {
    const noiseVariance = [0.25, 1, 4][i], gain = 1 / (1 + noiseVariance);
    return view(`Noise variance ${noiseVariance}`, "Estimate / gain", [["Observed input", 2], ["Shrinkage gain", gain], ["Posterior mean", 2 * gain]]);
  },
  "gen-language": (i: number) => {
    const prefix = ["BOS", "BOS A", "BOS B"][i], p = [0.6, 0.25, 0.8][i];
    return view(`Prefix ${prefix}`, "Conditional probability", [["Next token A", p], ["Next token B", 1 - p]]);
  },
  "gen-logprob": (i: number) => {
    const ps = [0.8, 0.5, 0.25].slice(0, i + 1), likelihood = ps.reduce((a, b) => a * b, 1);
    return view(`Score ${i + 1} token${i ? "s" : ""}`, "Nats", [...ps.map((p, j): [string, number] => [`Token ${j + 1} surprisal`, -Math.log(p)]), ["Total negative log likelihood", -Math.log(likelihood)]]);
  },
  "gen-mask": (i: number) => view(`Query position ${i + 1}`, "Visibility (1=allowed)", [0, 1, 2, 3].map(j => [`Key ${j + 1}`, +(j <= i)])),
  "gen-teacher": (i: number) => {
    const prefix = ["Gold A", "Model B", "Model A"][i], p = i === 1 ? 0.2 : 0.9;
    return view(`${prefix} used as previous token`, "Probability / loss (nats)", [["P(target A)", p], ["Negative log likelihood", -Math.log(p)]]);
  },
  "gen-exposure": (i: number) => {
    const steps = [1, 3, 5][i], survival = 0.9 ** steps;
    return view(`${steps} generated steps`, "Probability", [["No prefix error", survival], ["At least one prefix error", 1 - survival]]);
  },
  "gen-pixel": (i: number) => {
    const query = [0, 4, 8][i];
    return view(`Pixel ${query + 1} in raster order`, "Pixel count", [["Past pixels", query], ["Current pixel", 1], ["Future pixels", 8 - query]]);
  },
  "gen-audio": (i: number) => {
    const layers = i + 1;
    const dilations = Array.from({ length: layers }, (_, j) => 2 ** j);
    const span = 1 + dilations.reduce((a, b) => a + b, 0);
    return view(`${layers} dilated layer${layers === 1 ? "" : "s"}`, "Input samples", [["Receptive field", span], ["Unity-dilation reference", 1 + layers]]);
  },
} satisfies Record<string, (i: number) => Case>;

export type GenerativeFoundationModel = keyof typeof cases;
export const generativeFoundationModels = Object.keys(cases) as GenerativeFoundationModel[];
export const isGenerativeFoundationModel = (key: string): key is GenerativeFoundationModel => Object.hasOwn(cases, key);

export function calculateGenerativeFoundation(model: GenerativeFoundationModel, i: number): CalculationResult {
  if (!Number.isInteger(i) || i < 0 || i > 2) throw new Error("Choose one of the three experiment cases");
  const { label, axis, values } = cases[model](i);
  const summary = `${label}. ${values.map(([name, value]) => `${name}: ${fmt(value)}`).join(" · ")}.`;
  const readings = values.map(([label, value]) => ({ label, value, unit: "" }));
  if (model === "gen-autoencode") {
    const projection: [number, number] = [values[1][1], values[2][1]];
    const endpoint: [number, number] = [[4, 0], [4, 4], [0, 4]][i] as [number, number];
    return { kind: "lines", equalAspect: true, xDomain: [-0.25, 4.25], yDomain: [-0.25, 4.25], xTicks: [0, 1, 2, 3, 4],
      xLabel: "First input coordinate", yLabel: "Second input coordinate", controlValue: label, values: readings,
      summary: `The filled original point (3,1) projects onto the selected line at the open point (${fmt(projection[0])}, ${fmt(projection[1])}). The residual segment has squared length ${fmt(values[3][1])}.`,
      series: [{ label: "Selected bottleneck line", points: [endpoint, [0, 0]] }, { label: "Reconstruction residual", points: [projection, [3, 1]] }],
      markers: [{ label: "Original point", point: [3, 1] }, { label: "Decoded point", point: projection, hollow: true }] };
  }
  if (model === "gen-mask" || model === "gen-pixel") {
    const pixels = model === "gen-pixel", size = pixels ? 3 : 4, query = pixels ? [0, 4, 8][i] : i;
    const grid = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => pixels ? +(r * size + c < query) : +(c <= r)));
    return { kind: "matrix", series: [], xDomain: [0, 1], yDomain: [0, 1], xLabel: "", yLabel: "", controlValue: label, summary, values: readings,
      grid: { title: pixels ? "Pixels visible before the current prediction" : "Each query's allowed keys", rows: size, columns: size,
        summary: pixels ? "1 marks past context in raster order. The outlined square is the current prediction target and is hidden." : "1 permits attention, 0 blocks it. The outlined diagonal cell identifies the selected query; inspect its row.",
        rowLabels: grid.map((_, r) => pixels ? `R${r + 1}` : `Q${r + 1}`),
        columnLabels: grid.map((_, c) => pixels ? String(c + 1) : `K${c + 1}`),
        legend: ["1 · visible", "0 · hidden", "Outline · selected"],
        cells: grid.flatMap((row, r) => row.map((v, c) => ({ row: r, column: c, label: String(v), accent: !!v, selected: pixels ? r * size + c === query : r === query && r === c }))) } };
  }
  const range = [0, 1, 2].flatMap(c => cases[model](c).values.map(([, v]) => v));
  const domain: [number, number] = [Math.min(0, ...range), Math.max(0.01, ...range)];
  // Reserve four category slots on the likelihood plot to keep the sum at a fixed position.
  const positions = values.map((_, j) => model === "gen-logprob" && j === values.length - 1 ? 3 : j);
  return { kind: "bars", xDomain: [-0.5, model === "gen-logprob" ? 3.5 : values.length - 0.5], yDomain: domain,
    xTicks: positions, xTickLabels: values.map((_, j) => model === "gen-logprob" && j === values.length - 1 ? "Σ" : String(j + 1)),
    xLabel: "Quantity (in readout order)", yLabel: axis, controlValue: label, summary, values: readings,
    series: [{ label: axis, points: values.map(([, value], j) => [positions[j], value]) }] };
}

import type { CalculationResult } from "./calculations.ts";

export const reasoningModels = [
  "reason-abduction", "reason-refutation", "reason-counterfactual", "reason-deduction",
  "reason-default", "reason-description", "reason-induction", "reason-kb", "reason-program",
  "reason-modal", "reason-retraction", "reason-ontology", "reason-temporal", "reason-unify",
] as const;
export type ReasoningModel = typeof reasoningModels[number];
export const isReasoningModel = (model: string): model is ReasoningModel => (reasoningModels as readonly string[]).includes(model);
type Matrix = NonNullable<CalculationResult["matrices"]>[number];

export function table(title: string, rows: string[], columns: string[], entries: number[][], summary: string, controlValue: string): CalculationResult {
  const matrix: Matrix = { label: title, rowLabels: rows, columnLabels: columns, entries };
  return { kind: "matrix", series: [], xLabel: "", yLabel: "", xDomain: [0, 1], yDomain: [0, 1], matrices: [matrix], summary, controlValue, values: [{ label: "Selected rows shown", value: rows.length, unit: "" }] };
}

export function calculateReasoning(model: ReasoningModel, n: number): CalculationResult {
  if (!Number.isInteger(n) || n < 0 || n > 2) throw new Error("Choose case 0, 1 or 2.");
  switch (model) {
    case "reason-abduction": {
      const hypotheses = [0, 1, 2, 3];
      const explains = (h: number) => n === 0 ? h > 0 : n === 1 ? Boolean(h & 2) : Boolean(h & 1);
      const minimal = (h: number) => explains(h) && !hypotheses.some(other => other !== h && (other & h) === other && explains(other));
      const names = ["Neither", "Leak", "Drain", "Both"];
      return { ...table("Explanations ordered by set inclusion", names, ["Entails evidence", "Minimal"], hypotheses.map(h => [Number(explains(h)), Number(minimal(h))]), `Subset-minimal explanations: ${names.filter((_, h) => minimal(h)).join(" and ")}. A larger set can explain the same evidence and still contain an unnecessary assumption.`, ["Wet floor", "Wet floor + backup", "Wet floor + drip"][n]),
        graph: { title: "Which fault can produce each observation?", height: 306, maxWidth: 390,
          summary: "Arrows show rule consequences. Dashed coral identifies the incoming rules for observed effects.",
          nodes: [
            { id: "L", label: "L", x: 73, y: 48, observed: false, state: "Leak" },
            { id: "D", label: "D", x: 247, y: 48, observed: false, state: "Drain fault" },
            { id: "T", label: "T", x: 47, y: 218, observed: n === 2, state: n === 2 ? "Drip seen" : "Drip" },
            { id: "W", label: "W", x: 160, y: 218, observed: true, state: "Wet floor seen" },
            { id: "B", label: "B", x: 273, y: 218, observed: n === 1, state: n === 1 ? "Backup seen" : "Backup" },
          ],
          edges: [
            { from: "L", to: "T", directed: true, accent: n === 2 },
            { from: "L", to: "W", directed: true, accent: true },
            { from: "D", to: "W", directed: true, accent: true },
            { from: "D", to: "B", directed: true, accent: n === 1 },
          ] } };
    }
    case "reason-refutation": {
      const clauses: number[][] = [[-1, 2], [-2, 3], [1], [-3]];
      const steps = [...clauses];
      for (let i = 0; i < n; i++) {
        const unit = steps[i === 0 ? 2 : steps.length - 1][0];
        steps.push(clauses[i].filter(literal => literal !== -unit));
      }
      if (n === 2) steps.push(clauses[3].filter(literal => literal !== -steps[5][0]));
      const names = ["¬P ∨ Q", "¬Q ∨ R", "P", "¬R", "Q", "R", "Empty □"];
      return table("Resolution certificate (1 positive, −1 negative, 0 absent)", names.slice(0, steps.length), ["P", "Q", "R"], steps.map(c => [1, 2, 3].map(atom => c.includes(atom) ? 1 : c.includes(-atom) ? -1 : 0)), n === 2 ? "Resolve R with the denied goal ¬R to derive the empty clause. The premises therefore entail R." : n === 1 ? "The premise P resolves with ¬P ∨ Q to give Q. The refutation is still incomplete." : "Start with the premises and the denied goal ¬R. The proof search must still find a contradiction.", ["Load clauses", "Derive Q", "Close refutation"][n]);
    }
    case "reason-counterfactual": {
      const factualTreatment = n === 0 ? 0 : 1;
      const factualOutcome = n === 2 ? 3 : 5;
      const noise = factualOutcome - 2 * factualTreatment;
      const rows = [0, 1].map(t => [t, noise, 2 * t + noise]);
      return table("Two potential outcomes for the same unit", ["Set T=0", "Set T=1"], ["Treatment", "Recovered U", "Outcome"], rows, `Observed T=${factualTreatment}, Y=${factualOutcome} implies U=${noise}. Setting T=${1 - factualTreatment} for this unit yields Y=${rows[1 - factualTreatment][2]}. The factual and hypothetical calculations share U.`, `Observed (${factualTreatment}, ${factualOutcome})`);
    }
    case "reason-deduction": {
      const worlds = [[0, 0], [0, 1], [1, 0], [1, 1]];
      const rows = worlds.map(([p, q]) => {
        const consistent = Number(Boolean(!p || q) && (n === 0 ? p === 1 : q === 1));
        const target = n === 0 ? q : n === 1 ? p : Number(Boolean(!p));
        return [p, q, consistent, target, consistent * (1 - target)];
      });
      const counterexample = rows.find(row => row[4]);
      return table("Valuations and counterexamples", worlds.map(w => w.join(",")), ["P", "Q", "Premises", "Target", "Refutes"], rows, counterexample ? `P=${counterexample[0]}, Q=${counterexample[1]} satisfies both premises and falsifies the proposed conclusion. Entailment fails.` : "Every valuation satisfying the premises also satisfies the target. Entailment holds.", ["Infer Q from P", "Infer P from Q?", "Infer ¬P from Q?"][n]);
    }
    case "reason-default": {
      const bird = n !== 2;
      const negative = n === 1;
      const apply = bird && !negative;
      return table("One normal default: Bird : Fly / Fly", ["Explicit Bird", "Explicit ¬Fly", "Default fires", "Extension contains Fly"], ["True = 1"], [[+bird], [+negative], [+apply], [+apply]], apply ? "Bird is a fact and Fly is consistent with the extension. The default adds Fly." : negative ? "The explicit ¬Fly blocks the justification for Fly. The extension keeps ¬Fly." : "The prerequisite Bird is missing. The extension derives neither Fly nor ¬Fly.", ["Bird only", "Bird and ¬Fly", "No facts"][n]);
    }
    case "reason-description": {
      const links = n === 0 ? [] : n === 1 ? ["Article"] : ["Book", "Article"];
      const exists = links.includes("Book");
      return table("One fully specified interpretation", ["Item b is related", "Item a is related", "Owner has some Book"], ["Holds = 1"], [[+exists], [+links.includes("Article")], [+exists]], exists ? "Related item b is a Book, so it witnesses ∃hasItem.Book." : n === 1 ? "The owner has a neighbor, but it is only an Article. The Book restriction is false in this interpretation." : "The owner has no neighbors in this complete interpretation, so the existential restriction is false. Partial assertions under the open-world assumption could leave the result undecided.", ["No related item", "Related Article only", "Related Book and Article"][n]);
    }
    case "reason-induction": {
      const examples = [[1, 1, 1], [1, 0, 0], [1, 1, 0]];
      const candidates = [([x]: number[]) => x, ([, y]: number[]) => y, ([x, y]: number[]) => x * y];
      const errors = candidates.map(h => examples.slice(0, n + 1).filter(row => h(row) !== row[2]).length);
      return table("Empirical errors and predictions for a held-out input (0,1)", ["Predict x", "Predict y", "Predict x∧y"], ["Errors", "Prediction"], candidates.map((h, i) => [errors[i], h([0, 1])]), `Minimum training errors: ${Math.min(...errors)}. ${errors.filter(e => e === Math.min(...errors)).length} candidate rules tie at that minimum. Their performance on new data still requires evidence.`, `${n + 1} labeled examples`);
    }
    case "reason-kb": {
      const asserted = ["A", ...(n >= 1 ? ["B"] : []), ...(n === 2 ? ["D"] : [])];
      const facts = new Set(asserted);
      const rules: [string[], string][] = [[["A", "B"], "C"], [["C"], "D"]];
      for (let pass = 0; pass < rules.length; pass++) for (const [body, head] of rules) if (body.every(atom => facts.has(atom))) facts.add(head);
      return table("Assertion and query provenance", ["A", "B", "C", "D"], ["Asserted", "In closure"], ["A", "B", "C", "D"].map(x => [+asserted.includes(x), +facts.has(x)]), n === 2 ? "C follows from A and B. D has two supports: a direct assertion and a proof from C." : n === 1 ? "C follows from A and B. D follows from C and has no direct assertion in this case." : "A alone cannot discharge the conjunctive body for C, so the rules do not prove C or D.", ["A recorded", "A and B recorded", "A, B and D recorded"][n]);
    }
    case "reason-program": {
      const edges = [["a", "b"], ["b", "c"], ["c", "d"]].slice(0, n + 1);
      const answers = new Map([["a", 0]]);
      for (let pass = 1; pass <= edges.length; pass++) {
        const known = new Map(answers);
        for (const [from, to] of edges) if (known.has(from) && !answers.has(to)) answers.set(to, pass);
      }
      const nodes = ["b", "c", "d"];
      return table("Ground answers to reach(a,Y)", nodes, ["Answer", "First round (0 absent)"], nodes.map(x => [+answers.has(x), answers.get(x) ?? 0]), `Bindings for Y: ${nodes.filter(x => answers.has(x)).join(", ")}. Each synchronous round extends paths by one edge.`, `${edges.length} edge facts`);
    }
    case "reason-modal": {
      const accessible = [[1, 1], [1, 0], [0, 0]][n];
      const p = [1, 0];
      const necessary = accessible.every((r, i) => !r || p[i]);
      const possible = accessible.some((r, i) => r && p[i]);
      return table("Potential successors of the evaluation world w", ["u", "v"], ["Reachable from w", "p holds"], p.map((truth, i) => [accessible[i], truth]), `At w, □p is ${necessary ? "true" : "false"} and ◇p is ${possible ? "true" : "false"}.${n === 2 ? " With no accessible worlds the universal claim is vacuously true and the existential claim is false." : " Only accessible worlds participate in either claim."}`, ["Both accessible", "Only u accessible", "No successors"][n]);
    }
    case "reason-retraction": {
      const revoked = n === 1;
      const audited = n === 2;
      const approved = !revoked;
      return table("Recompute a stratified default after a fact change", ["Eligible", "Revoked", "Audited", "Approved"], ["Base fact", "Holds"], [[1, 1], [+revoked, +revoked], [+audited, +audited], [0, +approved]], audited ? "Audited is now recorded. Revoked still fails to derive, so the existing approval remains." : approved ? "Eligible is known and revoked fails to derive. The approval rule applies." : "Adding revoked blocks the default approval. Eligible remains true and approval is withdrawn.", ["Eligible only", "Add revoked", "Add unrelated audit instead"][n]);
    }
    case "reason-ontology": {
      const placement = n >= 1;
      const visitor = n === 2;
      const consistent = !(placement && visitor);
      return table("Axioms, inferred type and consistency", ["locatedIn asserted", "Room follows from domain axiom", "Visitor asserted", "Ontology has a model"], ["Check = 1"], [[+placement], [+placement], [+visitor], [+consistent]], consistent ? placement ? "The subject of locatedIn must be a Room under the declared domain axiom." : "The domain axiom alone does not establish that any named individual is a Room." : "The domain axiom requires the subject to be a Room and the assertion makes it a Visitor. Disjointness makes these commitments inconsistent. The table shows the local conflict witness.", ["No placement", "Assert placement", "Also assert Visitor"][n]);
    }
    case "reason-temporal": {
      const requests = [1, 0, 1, 0];
      const ack = [[0, 1, 0, 1], [0, 1, 0, 0], [0, 0, 0, 0]][n];
      const passes = requests.map((r, i) => !r || ack.slice(i).some(Boolean));
      return table("Four steps followed by endless repeats of the final step", ["t=0", "t=1", "t=2", "t=3 ↻"], ["Request", "Ack", "Obligation met"], requests.map((r, i) => [r, ack[i], +passes[i]]), passes.every(Boolean) ? "Every request has an acknowledgement at its step or later. The infinite trace satisfies G(req → F ack)." : `The first unanswered request is at t=${passes.indexOf(false)}. Repeating the final state never supplies an acknowledgement, so the property is false on this trace.`, ["Both answered", "Second unanswered", "Neither answered"][n]);
    }
    case "reason-unify": {
      type Term = { variable: string } | { symbol: string; args: Term[] };
      const x: Term = { variable: "X" };
      const symbol = (s: string, ...args: Term[]): Term => ({ symbol: s, args });
      const a = symbol("a"), b = symbol("b");
      const pairs: [Term, Term][][] = [[[x, a], [x, a]], [[x, a], [x, b]], [[x, symbol("f", x)]]];
      let bound: Term | undefined;
      const occurs = (term: Term): boolean => "variable" in term || term.args.some(occurs);
      const rows: number[][] = [];
      for (const [rawLeft, right] of pairs[n]) {
        const left = "variable" in rawLeft && bound ? bound : rawLeft;
        const isVariable = "variable" in left;
        const cycle = isVariable && occurs(right);
        const ok = isVariable ? !cycle : "symbol" in right && left.symbol === right.symbol;
        if (ok && isVariable) bound = right;
        rows.push([+isVariable, +cycle, +ok]);
        if (!ok) break;
      }
      return table("Argument equations after decomposition", ["First", "Second"].slice(0, rows.length), ["Can bind X", "Occurs failure", "Accepted"], rows, ["Both equations agree. The most general unifier is {X ↦ a}.", "After X ↦ a the second equation becomes a=b. Distinct constants prevent unification.", "X occurs within f(X). A finite first-order term cannot satisfy that equation."][n], ["p(X,X) vs p(a,a)", "p(X,X) vs p(a,b)", "p(X) vs p(f(X))"][n]);
    }
  }
}

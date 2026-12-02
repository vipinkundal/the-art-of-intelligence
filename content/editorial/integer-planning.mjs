import { reviewed, source } from "./lesson-helpers.mjs";

const topic = slug => `classical-artificial-intelligence/topics/${slug}`;
const sources = [
  source("Google OR-Tools, MIP modeling and LP relaxation example", "https://developers.google.com/optimization/mip/mip_example"),
  source("SCIP, supported optimization models and variable domains", "https://www.scipopt.org/doc-7.0.3/html/WHATPROBLEMS.php"),
];

export const integerPlanningLessons = {
  [topic("integer-programming")]: reviewed({
    title: "Integer programming",
    labTitle: "Find the best plan on the whole-number grid",
    summary: "An integer linear program optimizes a linear objective over whole-number decisions constrained by linear inequalities. Dropping integrality gives a linear programming (LP) relaxation with a larger feasible region. For maximization, its optimum bounds the value of any legal integer plan from above.",
    hook: "A fractional plan can give a useful upper bound. The legal plans sit at the lattice points.",
    model: "plan-integer-lattice",
    control: ["Available capacity", 4, 12, 1, 6],
    equation: "Maximize 7x + 5y subject to 4x + 3y ≤ C and x,y ∈ {0,1,2,…}.",
    assumptions: "A batch x uses four capacity units and returns seven profit units. A pack y uses three and returns five. Both are indivisible. Capacity is an integer from 4 to 12. There are no other costs or constraints. The lab compares the exact LP corner, rounds its batch count to the nearest integer with ties up, and enumerates the whole-number choices.",
    takeaway: "At C=6 the LP uses 1.5 batches. Rounding to two exceeds capacity and rounding down to one leaves profit on the table. Two packs earn 10 and are optimal.",
    prerequisites: ["mathematical-foundations/topics/unconstrained-and-constrained-optimization"],
    sources,
    ideas: [
      ["Only marked lattice points are legal plans", "The shaded triangle enforces the budget and nonnegativity. Integrality admits only the plotted grid points inside or on that triangle. The line between two legal points usually contains fractional decisions."],
      ["The relaxation quantifies what remains possible", "A batch earns 7/4 per capacity unit, above the pack's 5/3. With both variables continuous, allocating everything to batches attains the upper bound 7C/4. At C=6, the 10.5 bound leaves an absolute gap of 0.5 from the integer optimum."],
      ["An integer solution needs a feasibility check", "At C=6, nearest rounding yields two batches using eight units. Rounding down yields a legal plan of value seven, below the two-pack plan of value ten. Tight constraints or extra variables can make independent rounding even less reliable."],
      ["Enumeration works when the domain is small", "For each integer batch count, take the largest whole number of packs that fits the remaining capacity. In larger models, branch-and-bound uses relaxation bounds to avoid enumerating entire regions."],
    ],
    process: ["Choose variable domains that match how quantities are purchased or deployed.", "Solve or bound the continuous relaxation.", "Check integer feasibility and compare legal plans until you can justify the chosen objective value."],
    example: ["Capacity six exposes two rounding failures", "A batch needs four units and a pack needs three.", ["The relaxation spends all six units on 1.5 batches, for profit 10.5.", "With zero batches, two packs earn 10. With one batch, the two leftover units cannot fit a pack and profit is 7.", "Two batches would cost eight units and exceed capacity."], "Choose zero batches and two packs. The best integer profit is 10."],
    pitfalls: ["An LP upper bound does not give an implementable schedule unless its optimizer also satisfies every integer domain.", "A rounded feasible LP plan can still be worse than another feasible integer plan."],
    implementation: ["Keep the capacity and payoff units attached to the input data, and verify both integrality and constraint residuals on the returned plan.", "If solving stops early, report the feasible incumbent and the solver's valid remaining bound separately."],
    outcomes: ["Read an integer feasible set from a lattice plot.", "Use a relaxation bound to interpret the quality of a feasible maximization plan."],
  }),
  [topic("mixed-integer-programming")]: reviewed({
    title: "Mixed-integer programming",
    labTitle: "See where a whole-number decision leaves room for fractions",
    summary: "A mixed-integer linear program (MILP) combines integer and continuous variables in the same linear model. Counts, assignments and commitments can be integer. Flows or amounts that can be split can stay continuous. Fixing the integer choices leaves a linear subproblem in the continuous variables.",
    hook: "Each legal batch count leaves a continuous interval of allowable bulk quantities.",
    model: "plan-mixed-slices",
    control: ["Available capacity", 4, 12, 1, 6],
    equation: "Maximize 7x + 5y subject to 4x + 3y ≤ C, x ∈ {0,1,2,…}, and real y ≥ 0.",
    assumptions: "Keep the same capacity and profit coefficients as Integer programming. Batches x still come in whole numbers. Bulk quantity y can now be bought in fractions. For each legal x, the lab solves the continuous one-variable subproblem by taking its largest feasible y. The full LP relaxation also makes x continuous.",
    takeaway: "At C=6, a batch and 2/3 of a bulk unit earn 31/3. Requiring whole packs instead gives 10. Relaxing the batch count too gives an LP upper bound of 10.5.",
    prerequisites: [topic("integer-programming")],
    sources,
    ideas: [
      ["Continuous choices live inside each integer choice", "The feasible region is a union of vertical slices at legal integer x values. Each slice contains every real y from zero to (C−4x)/3. The space between slices becomes feasible only when x is relaxed."],
      ["Positive marginal profit moves the best point to the top", "At any fixed x, an extra unit of y raises profit by five, so the upper endpoint maximizes profit within that slice. A model with different signs or constraints would need its own continuous subproblem solution."],
      ["Relaxing a domain orders the attainable values", "Here the all-integer feasible set is contained in the mixed set, which is contained in the LP triangle. With the same maximization objective, their values are ordered the same way. They can coincide at capacities that are multiples of four."],
      ["A fractional integer variable gives a branch", "At C=6 the LP proposes x=1.5. The two branches x≤1 and x≥2 cover every legal x. The second branch is infeasible. Solving the first branch's LP fills capacity at x=1 and y=2/3, which already meets the mixed domain."],
    ],
    process: ["Identify choices that must be discrete and quantities that can be split.", "Use the full LP relaxation to get an upper bound and inspect fractional integer variables.", "Compare feasible mixed decisions with the bound, solving or bounding unresolved branches as needed."],
    example: ["One batch leaves a usable fraction", "Use capacity six and allow divisible bulk quantity.", ["With x=0, the largest y is 2 and total profit is 10.", "With x=1, y=2/3 and profit is 7+10/3=31/3.", "The LP value 21/2 leaves a gap of 21/2−31/3=1/6."], "The best mixed plan uses one batch and two thirds of a bulk unit."],
    pitfalls: ["Marking all decisions continuous can permit fractional commitments. Marking all decisions integer can remove valid split quantities.", "A gap against the initial LP bound can persist even after other reasoning has proved an incumbent optimal."],
    implementation: ["Document integer and continuous domains separately and verify the reported solution against the physical decisions they represent.", "Check solver termination and its bound before labeling an incumbent optimal. Report the gap definition and any relevant numerical tolerances."],
    outcomes: ["Interpret the mixed feasible set as continuous slices indexed by integer decisions.", "Compare the all-integer, mixed and fully relaxed objectives on shared data."],
  }),
};

for (const lesson of Object.values(integerPlanningLessons)) lesson.updatedAt = "2026-12-02";

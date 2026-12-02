import { reviewed, source } from "./lesson-helpers.mjs";

const topic = slug => `classical-artificial-intelligence/topics/${slug}`;
export const gameStrategyLessons = {
  [topic("transposition-tables")]: reviewed({
    title: "Transposition tables", labTitle: "Two routes can reuse one search result",
    summary: "A transposition table caches search evidence for a position reached through different move histories. A compatible exact entry can answer a later query. A lower or upper bound can justify a cutoff when it crosses the current window. Match the state, evaluation perspective and search contract before trusting either kind of entry.",
    hook: "Read the depth and bound flag before using the score.", model: "game-transpositions", control: ["Table probe case", 0, 3, 1, 0],
    equation: "LOWER(b) permits cutoff if b ≥ β. UPPER(b) permits cutoff if b ≤ α.",
    assumptions: "Histories A and B reach the same MAX position T. Its two MIN children have terminal values (6,8) and (9,7). The lab requests depth two and uses exact depth matching because a different horizon can change a heuristic value. The first route has already stored the selected entry. On a probe that cannot answer, this lab starts a fresh full-window search to expose the exact reference value.",
    takeaway: "Depth-two LOWER(6) cuts at β=5. At β=7 the same entry leaves work to do. The stored number still gives useful information about T.",
    prerequisites: [topic("alpha-beta-pruning"), topic("duplicate-state-detection")],
    sources: [source("Rasmussen, Parallel Chess Searching and Bitboards, transposition table section", "https://www.cs.cmu.edu/afs/cs/academic/class/15418-s12/www/competition/www.contrib.andrew.cmu.edu/~jvirdo/rasmussen-2004.pdf#page=34"), source("Breuker, Memory versus Search in Games, depth and bound reuse", "https://project.dke.maastrichtuniversity.nl/games/files/phd/Breuker_thesis.pdf#page=34")],
    ideas: [
      ["State identity includes the rules", "The routes share one entry only if they lead to the same future game. Side to move and any rights or history that affect legal moves or draw conditions belong in the key or in an explicit compatibility check."],
      ["A bound answers only some windows", "A lower bound at or above beta proves the score already meets the caller's cutoff threshold. If the bound lies below beta, it may tighten alpha in a compatible search. The lab instead reopens the full window to show what remains unresolved."],
      ["Depth describes the evidence", "At one ply a heuristic can return 4 for T, while two plies expose a backed-up value of 7. Exactness refers to the search objective and horizon that produced the value. Some engines reuse deeper results under a deliberate policy that can change the nominal fixed-depth result."],
    ],
    process: ["Compute a key from the position and rule-relevant context.", "Check the stored depth, score convention and bound flag.", "Return compatible evidence when it answers the window or search the remaining work."],
    example: ["A cutoff without an exact score", "Probe T with a depth-two lower bound of 6.", ["At β=5, six meets the cutoff condition.", "At β=7, the same bound leaves the cutoff unresolved.", "The lab's full-window fallback visits four terminals and returns 7."], "The first probe returns a lower bound. The fallback establishes an exact value."],
    pitfalls: ["Transpositions share a state. Repetition along the current path can require a separate rule check.", "A table index collision can send a lookup to a different position. Verify the stored key before treating a probe as a hit."],
    implementation: ["Store depth, bound type and score from a documented evaluation perspective.", "Measure hits, usable cutoffs and actual node work separately. A compatible cached move can also help order the search."],
    outcomes: ["Decide when a cached score satisfies a search window.", "Distinguish saved evaluation work from the prior cost of filling the table."],
  }),
  [topic("self-play")]: reviewed({
    title: "Self-play", labTitle: "The latest winner can still lose to an earlier policy",
    summary: "Self-play generates experience by putting agents trained within the same system on both sides. Opponents can be copies of the current policy or sampled from saved policies. The opponent selection rule changes the experience the learner sees and can determine whether progress transfers across opponents.",
    hook: "Watch a policy win each update while its worst-case payoff stays flat.", model: "game-self-play", control: ["Training round", 0, 12, 1, 2],
    equation: "πₜ₊₁ = best response to πₜ. Worst-case value = min over opponent moves of expected payoff.",
    assumptions: "Rock–paper–scissors has win/draw/loss payoffs +1/0/−1. Start with Rock. Each round computes an exact pure best response to the latest saved policy. Compare that latest policy with a uniform mixture of policies saved so far, including the initial policy. Opponents know the mixture but choose before seeing its sampled move.",
    takeaway: "Rock → Paper → Scissors produces three successive saved policies. Their equal mixture guarantees expected payoff zero while the latest pure policy can still lose every game against its counter.",
    prerequisites: [topic("monte-carlo-tree-search")],
    sources: [source("Silver et al., AlphaZero self-play", "https://arxiv.org/abs/1712.01815"), source("Lanctot et al., A Unified Game-Theoretic Approach to Multiagent Reinforcement Learning", "https://arxiv.org/abs/1711.00832")],
    ideas: [
      ["The opponent defines the training distribution", "A learner focused on one checkpoint may improve against that checkpoint while losing to another. Here each deterministic best response shifts the weakness to another move."],
      ["Sampling a saved policy can change robustness", "The chart gives equal weight to each checkpoint, so repeated checkpoints receive repeated weight. At three checkpoints the action probabilities are all one third. The opponent has zero expected advantage against that mixture."],
      ["A larger system uses a different update rule", "AlphaZero uses search-informed action targets and game outcomes to train a policy and value network. This lab isolates the opponent effect with exact best responses in a three-action game."],
    ],
    process: ["Fix a game, payoff convention and opponent selection rule.", "Generate experience or evaluate a response using that opponent policy.", "Compare new checkpoints against a frozen opponent pool and report the matchup distribution."],
    example: ["Three checkpoints expose the cycle", "Start with a policy that always chooses Rock.", ["Paper beats Rock. Scissors then beats Paper.", "A policy that always chooses Scissors loses to Rock.", "Mix all three checkpoints equally. Each opponent move now wins, draws and loses with equal probability."], "The latest policy has worst-case payoff −1. The mixture has worst-case expected payoff zero."],
    pitfalls: ["Win rate against a copy of the same policy can hide weaknesses in a symmetric game.", "The toy mixture's equilibrium follows from this game's symmetry. Larger games can require weighted mixtures or other solution methods."],
    implementation: ["Log checkpoint identities, side assignments and opponent sampling weights.", "Keep tournament opponents stable when comparing runs and report variation when games are sampled."],
    outcomes: ["Explain cycling under latest-policy best responses.", "Compare a checkpoint's performance with the worst-case value of an explicit mixture."],
  }),
  [topic("counterfactual-regret-minimization")]: reviewed({
    title: "Counterfactual regret minimization", labTitle: "Evaluate a decision even when the player usually skips it",
    summary: "Counterfactual regret minimization (CFR) computes local regrets at information sets. An information set groups histories that the acting player cannot distinguish. When computing the local regret, the reach weights include chance and the other players while excluding the updating player's earlier choices. Repeated regret matching updates the strategies at those sets.",
    hook: "Move the earlier entry probability to see which payoff differences shrink.", model: "game-counterfactual-regret", control: ["Player's earlier entry probability", 0, 1, 0.05, 0.4],
    equation: "v(a) = Σₕ π₋ᵢ(h)u(h,a). ΔR(a) = v(a) − Σᵦ σ(b|I)v(b).",
    assumptions: "The player first chooses whether to enter. After entry, chance routes to two indistinguishable histories with probabilities 0.25 and 0.50. A third outcome with probability 0.25 bypasses the decision. At the shared information set I, A pays (3,−1) and B pays (−1,2). Both use the same local 50/50 policy at the start of the update. Earlier choices use one adjustable entry probability. This lab computes one local update from zero prior regret.",
    takeaway: "Even when actual entry is zero, forcing entry in the counterfactual gives increments −0.25 for A and +0.25 for B. The next local policy assigns all probability to B.",
    prerequisites: [topic("self-play"), "mathematical-foundations/topics/conditional-expectation"],
    sources: [source("Zinkevich et al., Regret Minimization in Games with Incomplete Information, §3", "https://proceedings.neurips.cc/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf"), source("Lanctot et al., Monte Carlo Sampling for Regret Minimization in Extensive Games, §2", "https://proceedings.neurips.cc/paper_files/paper/2009/file/00411460f7c92d2124a67ea0f4cb5f85-Paper.pdf")],
    ideas: [
      ["One policy governs both hidden histories", "A would be best at the first history and B at the second. The player cannot tell which history occurred, so the same action probabilities apply to both. The weighted values keep the original chance weights, whose sum at I is 0.75."],
      ["Own reach drops out of the local update", "At entry probability 0.40, actual reach is 0.30. The global payoff change from replacing the local policy with B is +0.10. The counterfactual update is +0.25 because it omits the player's earlier 0.40 factor."],
      ["Positive cumulative regret drives the next policy", "After adding the increments, normalize positive cumulative regrets into action probabilities. Use a uniform fallback when all cumulative regrets are nonpositive. In this one-step example only B has positive regret."],
      ["The average strategy has a separate role", "In finite two-player zero-sum games with perfect recall, standard CFR uses the reach-weighted average strategy for its equilibrium guarantee. Computing one information-set update here illustrates the ingredient rather than establishing convergence for a full game."],
    ],
    process: ["Group histories by the information available to the acting player.", "Weight each action's continuation payoff by opponent and chance reach.", "Subtract the current policy's weighted payoff, accumulate regrets and normalize their positive parts."],
    example: ["One update at a hidden decision", "Set earlier entry to 40%.", ["A gives 0.25×3+0.50×(−1)=0.25. B gives 0.25×(−1)+0.50×2=0.75.", "The uniform baseline is 0.50, so the local increments are −0.25 and +0.25.", "Multiply by 0.40 to get actual-reach payoff differences −0.10 and +0.10."], "With zero previous regret, positive-regret normalization selects B for the next local policy."],
    pitfalls: ["Letting the policy depend on the hidden history gives the agent information it cannot use in the game.", "Multiplying local counterfactual regret by the player's own earlier reach suppresses updates at sets the current policy avoids."],
    implementation: ["Accumulate regrets per information set and legal action, and track chance, opponent and player reach separately.", "For the average strategy, keep a separate accumulator weighted by the player's reach to each information set."],
    outcomes: ["Calculate one counterfactual regret update by hand.", "Explain why actual and counterfactual reach produce different updates."],
  }),
};

for (const lesson of Object.values(gameStrategyLessons)) lesson.updatedAt = "2026-12-02";

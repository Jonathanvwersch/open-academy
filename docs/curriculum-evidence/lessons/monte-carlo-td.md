# Monte Carlo and temporal differences

[Sutton and Barto, ch. 5, Monte Carlo prediction, and ch. 6, TD prediction and batch updating](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| mc-td-mc-prediction — tldr L18, explain L23, Learning values without a model L24, Two episodes in a ticket pipeline L30, figure/accessible description L37, First-visit and every-visit Monte Carlo L93, Limitations L103, worked L106 | First occurrences of B yield returns 6,3 giving 4.5. Including its later visit adds another 6 for mean 5. Episodic MC observes subsequent rewards through termination. |
| mc-td-incremental-mc — tldr L146, explain L151, Averaging without storing every return L152, Constant-alpha Monte Carlo L166, figure/accessible description L181, worked L217, Python L228 | Updating with step 1/n reproduces the arithmetic mean; inserting return 6 at n=3 into 4.5 gives 5. Constant step .5 instead weights recent observations more; code returned 5 and 4.5. |
| mc-td-td0-update — tldr L265, explain L270, Learning from a single transition L271, TD target, TD error, and bootstrapping L279, figure/accessible description L290, Does bootstrapping converge? L321, worked L326, Python L355 | Starting (1,4,10), online TD(0) with γ=α=.5 gives A=1.5,B=4.5,C=11. The terminal target has no continuation. Code produced these three entries. |
| mc-td-compare-mc-td — tldr L384, explain L388, Online learning, bias, and noise L389, Batch training on eight short episodes L401, figure/accessible description L412, Batch updates and sharing information across states L447, worked L450 | Both batch estimates at B equal 6/8=.75. A occurred only in the return-zero episode, so its batch MC value is 0; the TD fixed point for A is .75. The comparison concerns this empirical batch. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L473 | mc-td-mc-prediction | A complete episode supplies a realized return without a transition model. A repeated visit is counted once or repeatedly according to the estimator definition. |
| Bullet 2, L474 | mc-td-incremental-mc | Using α=1/N gives the exact incremental sample mean; fixed α discounts older returns geometrically. |
| Bullet 3, L475 | mc-td-td0-update | One TD step uses a realized reward plus estimated next-state value. The next-state term vanishes at terminal transitions. |
| Bullet 4, L476 | mc-td-compare-mc-td | Bootstrapping can reduce variance by substituting a prediction, while errors in that prediction can influence the update. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/monte-carlo-td.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. MC uses the sampled remaining return. One-step TD replaces that tail with the next-state estimate, dropping the bootstrap after genuine termination.

- Opening L11 (“Monte Carlo prediction and TD(0) prediction are…”) → mc-td-mc-prediction, L26 (“Monte Carlo (MC) prediction is a model-free method that…”).
- Opening L13 (“An exact Bellman backup needs the next-state…”) → mc-td-td0-update, L281 (“Compare this with constant- \alpha Monte Carlo. Monte Carlo…”).
- Recap L7, value-functions. Vπ(s) averages r+γVπ(s′) under the policy and environment law. Qπ(s,a) instead conditions the first action and follows π thereafter. [Prerequisite lesson](../../../content/lessons/value-functions.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| mc-td-mc-prediction | L19 → L26, L20 → L34, L21 → L26, L22 → L118 | L37, Two episodes in a four-stage ticket pipeline with states A, B, C and… (visible labels include Episode 1 (one visit to…, G = 1.5, First-visit V(B)…) |
| mc-td-incremental-mc | L147 → L156, L148 → L156, L149 → L218, L150 → L168 | L181, A number line from 3.5 to 6.5 showing old estimate V(B) equals 4 and… (visible labels include 3.5, α = 0.5, error G − V(B) = +2) |
| mc-td-td0-update | L266 → L273, L267 → L277, L268 → L281, L269 → L283 | L290, Side-by-side update diagrams for Monte Carlo and TD(0). On the left,… (visible labels include Monte Carlo (waits for…, sₜ, target: rₜ₊₁ + γ V(sₜ₊₁)) |
| mc-td-compare-mc-td | L385 → L395, L386 → L451, L387 → L462 | L412, Diagram of an eight-episode batch with states A, B, and terminal… (visible labels include A, 1/1, r = 0, Batch TD(0): V(A) = 0 +…) |

# Reward models

All three figures were rendered and inspected with their alt text.

| Passage | Occurrences and checks |
| --- | --- |
| RM-L01, Ouyang et al. §3.5, Eq. 1 and Appendix C pp. 41–42 | Objective, recaps, introduction, rm-comparisons.tldr, explain “Scores that don't line up”, “Comparing two responses”, worked 1–4, SVG 1 and summary 1. Toy ratings (9,6) and (5,2) differ by four between raters and preserve the same ordering. The graphic places all four points correctly. A strict four-way ranking gives 3+2+1=6 unordered comparisons; k(k−1)/2 in general. The historical setup used 4–9 completions, dropped ties and fitted a scalar reward output; comparison pairs from one ranking are related. [Paper](https://arxiv.org/pdf/2203.02155v1#page=8) · [Ties](https://arxiv.org/pdf/2203.02155v1#page=42) |
| RM-L02, DPO §3 Eq. 1, InstructGPT §3.5 | rm-bradley-terry.tldr, explain “From two rewards to a chance”, “The Bradley–Terry model”, “Only the difference counts”, worked 1–4, comparison table, SVG 2 and summary. σ(Δ) gives .1192029,.5,.8807971 at Δ=−2,0,2, matching the three points and complementary preference probabilities. Adding an arbitrary common per-prompt offset leaves every predicted comparison unchanged. A score alone has no identifiable cross-prompt origin. [DPO](https://arxiv.org/pdf/2305.18290v3#page=3) |
| RM-L03, Ouyang §3.5 Eq. 1 and §§5.2–5.3 | rm-preference-loss.tldr, explain “A loss for one comparison”, “Which way the rewards move”, “It copies the raters' habits”, worked 1–4, SVG 3 and summary/Next. Loss ln(1+exp(−Δ)) is 2.12693,.69315,.12693 at the three drawn gaps. For chosen .5, rejected 1.5, gap −1 implies p=.26894 and loss 1.31326. Differentiating w.r.t. each raw reward gives −.73106 and +.73106. Shared model parameters need not increase every chosen reward individually after an update. Learned preferences depend on labels, prompts and instructions. RLHF is next in the course. [Loss](https://arxiv.org/pdf/2203.02155v1#page=8) · [Scope](https://arxiv.org/pdf/2203.02155v1#page=18) |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/reward-models.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A pairwise preference favors a higher score difference r(chosen)−r(rejected). An equal additive shift to both scores cancels.

- Opening L13 (“A reward model reads a prompt and a response…”) → rm-bradley-terry, L126 (“A reward model gives each response its own reward. We'll write…”).
- Opening L15 (“Why is it useful? A language model's own…”) → rm-preference-loss, L270 (“A reward model can pick up patterns the chosen responses have in…”).
- Recap L7, sft. With response-only loss, prompt tokens enter the conditioning context but only labeled response predictions contribute directly to the objective. [Prerequisite lesson](../../../content/lessons/sft.yaml).
- Recap L9, logistic-regression. For binary logistic loss −y log p−(1−y)log(1−p), using p′=p(1−p) gives score derivative p−y. [Prerequisite lesson](../../../content/lessons/logistic-regression.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| rm-comparisons | L21 → L75, L22 → L107, L23 → L89 | L32, Two raters score the same two responses on a scale from 0 to 10.… (visible labels include 0, 0, Both raters put A above B) |
| rm-bradley-terry | L120 → L126, L121 → L132, L122 → L128 | L141, The blue sigmoid curve of the chance that A is preferred, against the… (visible labels include 0, 2, chance that A is…) |
| rm-preference-loss | L208 → L214, L209 → L280, L210 → L274 | L225, The red curve is the loss for one comparison, against the reward… (visible labels include 0, 0, loss for one comparison) |

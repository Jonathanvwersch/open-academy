# Regularization

[Goodfellow, Bengio and Courville, §§7.1.1–7.1.2, L2 and L1 penalties](https://www.deeplearningbook.org/contents/regularization.html)

| Passage and checked fields | Verification |
|---|---|
| rg-penalty — tldr L23, explain L27, Why large weights are a warning sign L28, The L2 penalty L34, One weight, one example L42, figure/accessible description L57, worked L97 | The derivative of (w−3)²+.5w² is 3w−6, so the minimum moves from 3 to 2 and total loss falls from 4.5 to 3. |
| rg-weight-decay — tldr L149, explain L153, What the penalty does to one update L154, Two updates on our example L174, figure/accessible description L187, worked L220 | At step .1 the update is .7w+.6, with fixed point 2. Starting at zero gives .6,1.02,1.314. The weight-decay equivalence uses ordinary gradient descent. |
| rg-strength — tldr L264, explain L269, Too little, too much L270, Choosing it with validation error L274, Which weights to penalize L280, Other ways to regularize L284, worked L298 | Weights 3,2,1,.5 respectively result from λ=0,.5,2,5. Target weight 2 makes the second the validation winner. |
| rg-l1 — tldr L334, explain L338, The L1 penalty L339, Shrinking towards zero, update by update L349, figure/accessible description L363, worked L414 | At w=0 the L1 subgradient spans [−λ,+λ]. For squared loss centered at .5 the data slope −1 is canceled when λ=2; the optimum is exactly zero. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L475 | rg-penalty | The quadratic penalty adds λ||w||² to the training objective. It can change training and held-out losses in different directions. |
| Bullet 2, L476 | rg-weight-decay | Differentiating adds 2λw to the data gradient. Plain descent groups the old coefficient into (1−2ηλ)w. |
| Bullet 3, L477 | rg-strength | The validation example favors λ=.5; increasing it to 2 raises validation loss, illustrating excess shrinkage. |
| Bullet 4, L478 | rg-strength | Random masking regularizes training. The inverted dropout scale 1/p preserves an individual retained activation in expectation. |
| Bullet 5, L479 | rg-l1 | For a nonzero coefficient, the L1 penalty contributes λ times its sign. At zero its subgradient interval can contain the opposing data gradient. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/regularization.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Training dropout masks units stochastically. Standard inverted dropout divides surviving activations by the keep probability and evaluation uses the unmasked activations.

- Opening L14 (“Regularization changes training to reduce…”) → rg-l1, L411 (“The L1 penalty can make the loss lowest at exactly 0 for a…”).
- Opening L16 (“In the overfitting lesson we switched to a…”) → rg-strength, L272 (“The penalty strength \lambda is a hyperparameter , a setting we…”).
- Opening L18 (“Our example has one weight, \hat y=wx , and one…”) → rg-strength, L320 (“With \lambda=0 , the training loss is 0 but the validation loss…”).
- Recap L6, overfitting. A rule that memorizes sample-specific noise can reduce empirical training loss without lowering the expected loss of a new independent observation. [Prerequisite lesson](../../../content/lessons/overfitting.yaml).
- Recap L8, loss-functions. For residual e≠0, derivatives of e² and absolute error are 2e and sign(e). Absolute error has no unique derivative at 0. [Prerequisite lesson](../../../content/lessons/loss-functions.yaml).
- Recap L10, gradient-descent. For MSE (wx+b−y)² the w slope is 2(wx+b−y)x. Subtracting a small positive multiple of the slope decreases a smooth loss locally when its gradient is nonzero. [Prerequisite lesson](../../../content/lessons/gradient-descent.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| rg-penalty | L24 → L30, L25 → L36, L26 → L126 | L57, Loss against the weight w from 0 to 4. The blue data-loss curve (w −… (visible labels include 0, 9, total) |
| rg-weight-decay | L150 → L162, L151 → L172, L152 → L217 | L187, A number line for the weight w from 2 to 3. Update 1 starts at w = 3,… (visible labels include 2, Update 1, from w = 3:…, settles at 2) |
| rg-strength | L265 → L272, L266 → L276, L267 → L276, L268 → L288 | No embedded SVG |
| rg-l1 | L335 → L347, L336 → L341, L337 → L420 | L363, A weight starting at 1, followed for six updates with no pull from… (visible labels include 0, 0.5, 0 from update 5) |

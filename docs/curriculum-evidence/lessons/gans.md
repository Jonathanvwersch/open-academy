# Generative adversarial networks

[Goodfellow et al., §3 Algorithm 1 and §4.1 Proposition 1 and Theorem 1](https://arxiv.org/pdf/1406.2661)

| Passage and checked fields | Verification |
|---|---|
| gan-two-networks — tldr L22, explain L26, Two functions with opposite jobs L27, figure/accessible description L36, Running the smallest pair by hand L55, How the gradient reaches the generator L61, worked L66 | Given G(z)=3z+2 and D(x)=σ(x−5), real 7 scores .881, z=1 generates 5 scoring .5 and z=0 generates 2 scoring .0474. The source discriminator estimates real membership under the specified real/fake sampling mixture. |
| gan-minimax-game — tldr L89, explain L94, One shared value function L95, The optimal discriminator and the game's equilibrium L111, figure/accessible description L128, worked L152 | For equal prior weighting, maximizing a log d+b log(1−d) gives d=a/(a+b) on their joint support. At equality d=.5 and objective −ln 4. For two homogeneous batches scored .8 on real and .2 on fake the value is 2 ln .8=−.4463. |
| gan-alternating-training — tldr L180, explain L184, Why training alternates L185, How gradients reach the generator L196, worked L207, Python L229 | Starting with zero D parameters produces real/fake output .5; its gradient for the weight is 2, bias 0. Step .5 yields w_d=1. With frozen weights, the input path still differentiates, sending −.5 to generator bias, updated to .25. Code printed (1,0,.25). |
| gan-training-failures — tldr L264, explain L268, Why the minimax generator gradient vanishes L269, figure/accessible description L282, Mode collapse and other limitations L300, worked L305 | At score −3, σ=.04743 so the minimax score slope is −.04743 and non-saturating slope −.95257; at zero both are −.5. Generator collapse concerns lost diversity; these derivatives describe signal strength, not a universal cure. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L333 | gan-two-networks | The generator maps prior samples to observations while the discriminator returns a probability of real versus generated. |
| Bullet 2, L334 | gan-minimax-game | Pointwise maximization of p log D+q log(1−D) gives D=p/(p+q) where the denominator is positive. |
| Bullet 3, L335 | gan-alternating-training | During a generator update the discriminator weights remain fixed but its input derivative is needed to train the generator. |
| Bullet 4, L336 | gan-training-failures | When D is near zero, the non-saturating generator logit derivative has magnitude near one. This remedy supplies gradient signal without guaranteeing coverage of all modes. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/gans.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With equal real and generated distributions and balanced priors the optimal discriminator predicts 1/2. A real/fake objective does not require data labels for semantic classes.

- Opening L15 (“A generative adversarial network (GAN) trains…”) → gan-minimax-game, L158 (“2. Evaluate the equilibrium value. If the generator can match…”).
- Opening L17 (“Classifiers predict a label for an existing…”) → gan-minimax-game, L99 (“The GAN minimax game is a two-player zero-sum game , where one…”).
- Recap L7, mlp-forward-pass. With x=(1,2), w=(2,−1), b=3, the affine score is 3 and ReLU leaves it 3. A batch repeats the layer for each row. [Prerequisite lesson](../../../content/lessons/mlp-forward-pass.yaml).
- Recap L9, logistic-regression. Sigmoid(0)=.5 and sigmoid(ln 3)=.75. Its probability rises with the scalar score, with finite real input yielding strictly between 0 and 1. [Prerequisite lesson](../../../content/lessons/logistic-regression.yaml).
- Recap L11, backpropagation. For h=wx and L=h², a reverse pass multiplies the arriving slope 2h by local slopes x or w. If w occurs twice its separate contributions add. [Prerequisite lesson](../../../content/lessons/backpropagation.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| gan-two-networks | L23 → L31, L24 → L33, L25 → L59 | L36, Architecture of a generative adversarial network. On the top branch,… (visible labels include noise z, prob., Training rewards D for…) |
| gan-minimax-game | L90 → L109, L91 → L103, L92 → L113, L93 → L169 | L128, Optimal discriminator curve D star of x plotted with two… (visible labels include p_g, 0.5, data value x) |
| gan-alternating-training | L181 → L187, L182 → L187, L183 → L206 | No embedded SVG |
| gan-training-failures | L265 → L306, L266 → L323, L267 → L302 | L282, Comparison of two generator losses against the discriminator score s… (visible labels include non-saturating: −ln σ(s), −2, discriminator score s on…) |

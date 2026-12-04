# transformer-block grader review

[Recorded blind answers](transformer-block-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `tb-residual-basics` — Submitted a, b, c. Only a earned credit. Field review: Identity and learned branches add componentwise; no subtraction or multiplication.
- `tbp-residual-self-explain` — Submitted a, b, c. Only a earned credit. Field review: Differentiating x+f(x) sums the identity's unit slope and the local derivative .1.
- `tbp-residual-add-template` — Blind 4. Checked 96 legal parameter combinations with adjacent submissions ±0.01 and 192 authored wrong-answer feedback submissions. Field review: The first coordinate is 2+2.
- `tbp-residual-width` — Submitted a, b, c. Only a earned credit. Field review: Elementwise addition needs matching shape, while values may differ.
- `tbp-residual-slope-template` — Blind 1.69. Checked 16 legal parameter combinations with adjacent submissions ±0.01 and 16 authored wrong-answer feedback submissions. Unrounded calculation received credit on 1/16 cases. Field review: Each layer has derivative 1.3 and the chain multiplies two factors.
- `tbp-residual-zero-sublayer` — Submitted a, b, c. Only a earned credit. Field review: Identically zero update and derivative leave x and the unit Jacobian.
- `tbp-residual-skip-myth` — Submitted a, b, c. Only a earned credit. Field review: The forward expression evaluates the sublayer and adds the bypassed input.
- `tbp-residual-robot` — Blind 2. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Second component evolves -4 to -3 to 2.
- `tb-two-sublayers-basics` — Submitted a, b, c. Only a earned credit. Field review: Attention mixes across positions, then a shared nonlinear MLP transforms each token independently.
- `tbp-sublayers-self-explain` — Submitted a, b, c. Only a earned credit. Field review: ReLU acts coordinatewise and yields (2,1,1,0). It does not normalize or implement the shortcut.
- `tbp-sublayers-mix-template` — Blind -1. Checked 31 legal parameter combinations with adjacent submissions ±0.01 and 31 authored wrong-answer feedback submissions. Field review: First output entry .5*2+.5*(-4)=-1.
- `tbp-sublayers-order` — Submitted a, b, c. Only a earned credit. Field review: Both sublayers have shortcuts and the MLP receives the updated u.
- `tbp-sublayers-mlp-value` — Blind 9. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: ReLU yields (3,0); multiplying gives (6,0) and adding (3,-2) gives first entry 9.
- `tbp-sublayers-which-mixes` — Submitted a, b, c. Only a earned credit. Field review: Only attention reads other token values. Sharing MLP parameters does not mix tokens.
- `tbp-sublayers-hidden-width` — Blind 768. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Four times 192.
- `tbp-sublayers-robot` — Blind 8. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Attention yields (2,4); u=(4,3), the MLP returns (4,-3), yielding first entry 8.
- `tb-pre-norm-basics` — Submitted a, b, c. Only a earned credit. Field review: Pre-norm applies normalization to each sublayer input copy and preserves the residual stream.
- `tbp-prenorm-self-explain` — Submitted a, b, c. Only a earned credit. Field review: The copied branch is normalized and the shortcut adds the original token.
- `tbp-prenorm-mean-template` — Blind 2. Checked 11 legal parameter combinations with adjacent submissions ±0.01 and 22 authored wrong-answer feedback submissions. Field review: The second vector sums to eight over four entries.
- `tbp-prenorm-std` — Blind -0.2. Checked 1 fixed case with adjacent submissions ±0.01 and 3 authored wrong-answer feedback submissions. Field review: The mean is 3, population variance 25, hence (2-3)/5.
- `tbp-prenorm-add-original` — Blind -2. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Add 2 to original -4 rather than the normalized -1.4.
- `tbp-prenorm-placement` — Submitted a, b, c. Only a earned credit. Field review: Pre-norm reads normalized inputs; post-norm normalizes the completed sum.
- `tbp-prenorm-final-ln` — Submitted a, b, c. Only a earned credit. Field review: The final LayerNorm operates on the post-stack residual stream before readout, whereas internal ones normalize only sublayer copies.
- `tbp-prenorm-post-vs-pre` — Submitted a, b, c. Only a earned credit. Field review: The identity gradient path in pre-norm crosses additions. Post-norm puts a LayerNorm Jacobian on the path.
- `tbp-prenorm-gain-shift-residual` — Blind 1. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Mean 4 and SD 2 give normalized first entry -1. Gain 2 and shift 1 give -1 again; adding original 2 gives 1.
- `tb-stack-basics` — Submitted a, b, c. Only a earned credit. Field review: T and d are preserved across blocks.
- `tbp-stack-self-explain` — Submitted a, b, c. Only a earned credit. Field review: Two norms each use separate d-component gain and shift. Mean and variance are computed from data.
- `tbp-stack-count-template` — Blind 4122. Checked 10 legal parameter combinations with adjacent submissions ±0.01 and 10 authored wrong-answer feedback submissions. Field review: Weights 12*18^2=3888, biases 9*18=162 and norms 4*18=72.
- `tbp-stack-shape` — Submitted a, b, c. Only a earned credit. Field review: Block depth changes representations but leaves 7 tokens of width 12.
- `tbp-stack-mlp-share` — Blind 0.67. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: 8d squared divided by 12d squared is two thirds.
- `tbp-stack-heads-count` — Submitted a, b, c. Only a earned credit. Field review: 6*24*4=576. Each head projects the whole input to its own four query entries.
- `tbp-stack-robot` — Blind 2616. Checked 1 fixed case with adjacent submissions ±0.01 and 2 authored wrong-answer feedback submissions. Field review: Each block has 12*64+13*8=872 parameters. Three independently parameterized blocks have 2616.
- `tbp-stack-shifted-softmax` — Submitted a, b, c. Only a earned credit. Field review: Subtract the common maximum 1000, which cancels after normalization and makes exp(0)=1 the top mass.
- `tbp-stack-tied-embedding-choice` — Blind 1. Checked 1 fixed case with adjacent submissions ±0.01 and 1 authored wrong-answer feedback submissions. Field review: The tied scores in ID order are -1,5,-2; ID 1 wins.
- `tb-explain-block` — Required sublayers, mlp, shortcuts. Optional stack. Submitted all required rows, each single omission, and no rows. Field review: The order, independent token MLP and both matching additions explain the requested block computation.
- `tb-recall-residual-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The bypass contributes a path with unit slope without guaranteeing that total gradients can never vanish.
- `tb-recall-residual-contrast` — Submitted a, b, c. Only a earned credit. Field review: Original input addition creates the identity route. Normalization and head concatenation do other operations.
- `tb-recall-residual-formula` — Accepted 1+a and (1+a)+0. Rejected a. Field review: Differentiate both summands.
- `tb-recall-sublayers-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Cross-token communication is through attention while positionwise hidden units add nonlinearity.
- `tb-recall-sublayers-contrast` — Submitted a, b, c. Only b earned credit. Field review: The positionwise MLP builds features after the attention update.
- `tb-recall-sublayers-formula` — Accepted u_t and u_{t}. Rejected x_t. Field review: Both the MLP and its shortcut start from u_t.
- `tb-recall-prenorm-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The MLP branch repeats this pattern on the attention-updated stream.
- `tb-recall-prenorm-contrast` — Submitted a, b, c. Only b earned credit. Field review: Post-norm wraps each completed residual sum. A single final norm does not define the internal layout.
- `tb-recall-prenorm-formula` — Accepted LayerNorm and LN. Rejected softmax. Field review: The MLP consumes the normalized u while the shortcut carries u directly.
- `tb-recall-stack-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Shape compatibility places no equality constraint on parameter values.
- `tb-recall-stack-contrast` — Submitted a, b, c. Only a earned credit. Field review: The two MLP matrices contain 8d squared weights, twice the attention total.
- `tb-recall-stack-formula` — Accepted 12*d^2+13*d and (12*d^2+13*d)+0. Rejected 12*d^2+9*d. Field review: Matrices contribute 12d squared, biases contribute 4d+5d, and the two norms contribute 4d.
- `tbp-code-mlp-input` — Submitted a, b, c. Only b earned credit. Field review: mlp(x) misses updated context; add(u,m) uses the intended residual base.
- `tbp-code-prenorm-shortcut` — Submitted a, b, c. Only b earned credit. Field review: Use x on the shortcut and attn(z) with z normalized on the sublayer branch.
- `tbp-code-stack-flow` — Submitted a, b, c. Only b earned credit. Field review: first then second, followed by final normalization and scoring.
- `tbp-code-postnorm-placement` — Submitted a, b, c. Only b earned credit. Field review: Post-norm must enclose the entire sum u+MLP(u); normalizing one branch leaves the other unnormalized.

Independent correction check for tbp-residual-add-template. With a=b=2, 4 received full credit and 2 triggered the explanation to add both branches. Either branch taken alone gives 2.

# Answer-field review for mlp-forward-pass

The field paths below are relative to each exercise ID in `content/exercises/mlp-forward-pass.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](mlp-forward-pass-blind.md).

- `mlp-layer-of-neurons-basics` · `options[a,b,c,d], solution` — A dense neuron has its own row and bias. Forward computation differs from fitting weights or comparing labels.
- `mlp-two-layers-basics` · `options[a,b,c,d], solution` — Forward propagation composes the layers in sequence. Skipping hidden outputs, training to convergence, or summing every layer is not that procedure.
- `mlp-shapes-basics` · `options[a,b,c,d], solution` — Output[i,j] is neuron j for example i, whereas columns span examples and weights belong to a separate matrix.
- `mlp-check-forward` · `answer, tolerance, hints, solution` — Row products (1,3), biases (0,−2) and ReLU give (1,1), then y=6.
- `dx-dl-3` · `answer, tolerance, common_wrong, solution` — Weights 3520 plus 42 biases produce 3562. ReLU adds none.
- `mlp-shapes` · `options[a,b,c,d], solution` — 32×32×3=3072. 1024 omits channels, 96 a spatial dimension, and 16 does not follow from the dimensions.
- `mlp-params` · `answer, tolerance, common_wrong, solution` — 2048×(512+1)=1,050,624, 2048 more than the weight count alone.
- `mlp-explain` · `rubric[r1,output,r2], exemplar` — Removed two optional requirements on weight orientation/parameter counts that the prompt did not request. Exemplar now uses ReLU explicitly; checked hidden/output computation and B×2→B×2→B×1.
- `mlpp-layer-values` · `options[a,b,c,d], solution` — Rows give 4 and −2, then clipping gives 4,0. Alternatives miss the clip, bias or row orientation.
- `mlpp-unit-score-template` · `hints, solution, answer_expr, params, tolerance, common_wrong` — Row 2 is w1,w2. p≠0 distinguishes missing-bias wrong answer, and both constraints on row 1 distinguish the other diagnostic.
- `mlpp-layer-why-zero` · `options[a,b,c,d], solution` — Worked second score −2+1=−1 gives zero after ReLU, not from zero bias, cancellation or skipping the neuron.
- `mlpp-why-matrix` · `options[a,b,c,d], solution` — Row products 3,−1 plus biases −1,0 give 2,−1. Matrix notation batches the same operation as nested loops.
- `mlpp-weight-entry` · `options[a,b,c], solution` — Entry (2,1) is coefficient of first feature in second neuron, not a bias or transposed coefficient.
- `mlpp-why-activation` · `options[a,b,c], solution` — With no intervening activation the product of affine maps is affine; ReLU changes expressiveness, not basic matrix compatibility.
- `mlpp-robot-layer` · `options[a,b,c], solution` — Eight neurons × five features require 8×5 weights and eight independent biases.
- `mlpp-forward-order` · `options[a,b,c], solution` — Ordering matters: affine, activation, affine. Applying activation before either affine map gives a different result in general.
- `mlpp-forward-template` · `hints, solution, answer_expr, params, tolerance, common_wrong` — Seeded y=20. Two wrong routes collide whenever clipped negative contribution equals minus output bias, e.g. scores (−1,2), output weights (1,1), bias 1: both give 2, true 3. Both diagnostics now explain the full calculation without assigning a unique mistake.
- `mlpp-forward-fixed` · `answer, tolerance, common_wrong, hints, solution` — Hidden (4,0) gives 13; skipping ReLU yields 7 and omitting bias gives 12.
- `mlpp-why-no-sigmoid-output` · `options[a,b,c,d], solution` — No sigmoid bias permits output 250 because finite sigmoid range is (0,1). A hidden nonlinearity can remain in a regressor.
- `mlpp-hidden-meaning` · `options[a,b,c], solution` — h is computed from x and the first layer; it is neither a supplied feature nor the final prediction.
- `mlpp-robot-forward` · `answer, tolerance, common_wrong, hints, solution` — Hidden scores −.5,.75 clip to 0,.75 and weighted output is 1.5. Bypassing ReLU gives 1.
- `mlpp-forward-why-h` · `options[a,b,c,d], solution` — Worked h=(2,0) gives 7, while raw (2,−1) would give 5. No input error or linear layer nonnegativity restriction is involved.
- `mlpp-batch-shape` · `options[a,b,c,d], solution` — (32×10)(10×16)=(32×16). Other choices use weight shape, input shape or drop all but one batch row.
- `mlpp-params-template` · `hints, solution, answer_expr, params, tolerance, common_wrong` — Total (din+1)dh+(dh+1)dout. With dh>0 and dout≥2, omitted-bias and first-layer-only diagnostic counts differ from the key and one another.
- `mlpp-why-shared-weights` · `options[a,b,c,d], solution` — The same parameters act on each example. Batch growth increases intermediate arrays without averaging inputs or transforming hidden values into parameters.
- `mlpp-hidden-array-size` · `answer, tolerance, common_wrong, hints, solution` — 8×128=1024. Wrong 128 omits batch and 6272 counts input features. Clarified hidden-array storage without implying the input is erased.
- `mlpp-why-transpose` · `options[a,b,c], solution` — Each example row dots one weight row via a column of Wᵀ. XW fails by shape unless square, and can still pair wrong coordinates in the square case.
- `mlpp-robot-shapes` · `options[a,b,c], solution` — 20×64→20×32→20×4. Hidden output and output weight matrix each have a different shape.
- `mlpp-shapes-why-column` · `options[a,b,c,d], solution` — Three examples times one output yields three rows, one column; stored output weights are per hidden feature.
- `lab-nn-linear-baseline` · `options[a,b,c,d], solution` — Crescent decision regions benefit from piecewise affine boundaries; class probabilities, unequal feature weights and optimization alone do not cure a linear boundary.
- `mlp-recall-layer-say` · `rubric[scores,activation], exemplar` — Both rubric entries covered by exemplar: shared input and separate affine scores, entrywise activation.
- `mlp-recall-layer-contrast` · `options[a,b,c], solution` — One changed bias modifies only its matching preactivation, independent of its sign.
- `mlp-recall-layer-formula` · `accept, regex, solution` — Wx+b has correct dimensional orientation and ordering; accept and anchored pattern support omitted/explicit matrix multiplication and swapped addition.
- `mlp-recall-forward-say` · `rubric[meaning,next], exemplar` — Both requirements covered: intermediate computed outputs become inputs to the next layer.
- `mlp-recall-forward-contrast` · `options[a,b,c], solution` — An unactivated affine output can represent unrestricted signed changes. ReLU excludes negatives and sigmoid additionally bounds positives.
- `mlp-recall-forward-formula` · `accept, regex, solution` — h or the activated hidden layer output supplies the missing factor, not the input or a weight. Literal and symbolic alternatives preserve the role.
- `mlp-recall-batch-say` · `rubric[rows,shared], exemplar` — One example per row and parameter sharing both appear in exemplar; adding a row adds activations but no learned parameters.
- `mlp-recall-batch-contrast` · `options[a,b,c], solution` — The two stored rows align coordinates. A column of either original matrix spans examples or neurons instead of features.
- `mlp-recall-batch-formula` · `accept, regex, solution` — Wᵀ has input features down rows and neurons across columns; mathematical and code/text transpose forms are accepted.
- `mlpp-batch-hidden-count` · `answer, tolerance, solution` — Seven example rows and four neuron columns produce 28 entries.
- `mlpp-output-weight-from-batch` · `answer, tolerance, solution` — First preactivations 3,−2 give prediction 7. Second −3,4 give 2. Ordered difference 5.

Independent correction check. For hidden preactivations (−1,2), output weights (1,1) and bias 1, ReLU gives (0,2) and the output is 3. Omitting the bias or retaining the negative coordinate produces 2, which both diagnostic routes now explain. In the 2→2→1 example, rows of H are examples and columns are hidden activations; an 8×128 hidden array therefore stores 1024 activations. The revised rubric and exemplar apply the specified ReLU before output weights.

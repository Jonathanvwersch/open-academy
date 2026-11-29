# Character-level transformer

Build a one-block decoder and train it on the story in `text.txt`.
Work in `work/model.py`. You write the tokenizer, the model and its backward
passes, cross-entropy and its gradient, AdamW, and categorical sampling. The
starter gives you function signatures, parameter initialization, the text split
and window code, the training and generation loops, and the command-line tools.
Use NumPy for arrays and arithmetic.

## Setup

From the repository root, with Python 3.10 or newer:

If you started an earlier version of this lab, move your old `work/model.py`
aside before running setup again. Setup copies the NumPy starter to
`work/model.py` and leaves your saved copy in place.

```bash
python3 -m venv ~/ct-venv
source ~/ct-venv/bin/activate
pip install -r labs/char-transformer/requirements.txt
python3 labs/char-transformer/setup.py
# Edit labs/char-transformer/work/model.py
python3 labs/verify.py char-transformer
python3 labs/char-transformer/run.py
```

NumPy installation needs internet access once. Training and checks run locally
on CPU. Upload `labs/char-transformer/work/results.json` on the project page.
Setup refuses to overwrite an existing `work/model.py`.
The verifier writes results even when it exits with code 1 for failed checks.

## Shapes and caches

| Quantity                          | Shape                     |
| --------------------------------- | ------------------------- |
| Character IDs                     | (batch, time)             |
| Token plus position embeddings    | (batch, time, 32)         |
| Queries, keys and values per head | (batch, 4, time, 8)       |
| Attention scores and weights      | (batch, 4, time, time)    |
| Joined heads                      | (batch, time, 32)         |
| MLP values before ReLU            | (batch, time, 128)        |
| Vocabulary logits                 | (batch, time, vocabulary) |

The starter lists the parameter names and suggests what to keep in each cache.
A cache holds values from a forward pass so the backward pass can compute
gradients. Keep the inputs to projections, the attention weights, the
normalization statistics, and the values before ReLU.

## Backward-pass guide

Use `dX` to mean the gradient of the loss with respect to `X`. Work from
the logits back to the embeddings, and use the following steps for each layer.

- **Embeddings:** Send each output gradient to its token row and position row.
  A token can occur many times, so add every contribution. For example,
  `np.add.at` can add several gradients to the same row. For positions, sum
  over the batch; unused position rows have zero gradient.
- **Linear projection:** For `Y = X @ W + b`, compute `dX = dY @ W.T`.
  Flatten batch and time into rows for `dW = X_rows.T @ dY_rows` and sum
  those gradient rows for `db`.
- **Attention:** If `P` holds the causal softmax weights and `Y = P @ V`,
  then `dP = dY @ V.T` and `dV = P.T @ dY`. Here transposes swap just the
  last two axes. The row-wise gradient through softmax is
  `dS = P * (dP - sum(P * dP, axis=keys))`, with the reduction kept as a
  column for broadcasting. Masked entries have zero weight and zero gradient.
  Divide `dS` by the square root of head width, then multiply by `K` for
  `dQ` and multiply its transpose by `Q` for `dK`.
  Backward through a split joins the heads; backward through a join splits them.
- **Layer norm:** For each position, compute `u = (x - mean(x)) * r`, where
  `r = 1 / sqrt(var(x) + 1e-5)`; mean and variance use the feature axis.
  With `y = scale * u + bias`, sum `dy * u` and `dy` across batch and time
  for the scale and bias gradients. Let `g = dy * scale`. The input gradient
  is `r * (g - mean(g) - u * mean(g * u))` with both means over features.
- **MLP and residuals:** Backpropagate through the second projection, multiply
  by the pre-ReLU positive mask, then backpropagate through the first projection.
  An addition sends the incoming gradient to both inputs. Add the branch
  gradients where the two paths lead back to the same state.
- **Cross-entropy:** Subtract each row's largest logit. Compute loss as
  log of the sum of exponentials minus the shifted target logit, and average
  over batch and time. For the gradient, start with the softmax probabilities,
  subtract one at the target in each row, and divide by the number of targets.

To check a scalar objective's gradient for one input, nudge that input by
`+h` and `-h`, subtract the two objective values and divide by `2*h`.
For layers with array outputs, multiply the output by a fixed upstream
gradient and sum to get a scalar objective. The verifier uses float64 arrays
for finite differences. Train with the supplied float32 parameters.

## Training and sampling

In `AdamW.step`, increment the step counter once per batch. Update each
parameter's first moment with `beta1 * m + (1 - beta1) * g` and its second
moment with `beta2 * v + (1 - beta2) * g**2`. Divide them by
`1 - beta1**step` and `1 - beta2**step`, respectively. Multiply the parameter
by `1 - lr * weight_decay`, then subtract
`lr * corrected_m / (sqrt(corrected_v) + eps)`.

Keep the supplied scaffold unchanged for verification. It uses width 32,
four heads, one pre-norm block, context 32, and batch size 16. The command-line
tools use one BLAS thread. Training uses 250 updates with step size 0.003 and
weight decay 0.01. One generator initializes the parameters with the chosen
seed. Another, seeded with `seed + 1000`, draws training windows.

The first 90% of characters supply both inputs and shifted targets for every
training update. Training evaluation uses the same first 16 windows before and
after training. Validation uses complete windows beginning at 0, 32, 64 and
so on within the held-out suffix. The story repeats four times, so held-out
windows can contain familiar phrases. The verifier uses seed 7 and checks for
final training loss below 2.1, ratio below 0.7, and validation loss below 1.8.

To sample, use softmax on temperature-scaled logits and add the probabilities
across the vocabulary. Set the last cumulative value to one. Draw a uniform
number for each row and pick the first ID whose cumulative value exceeds it.
A lower positive temperature makes the distribution more concentrated.
The generation loop keeps the most recent 32 IDs and appends one new character
at a time. Use `run.py --seed 19` for a run with a different seed.

## Maintainer checks

```bash
python3 labs/verify.py char-transformer --implementation labs/char-transformer/_solution/model.py
python3 labs/verify.py char-transformer --implementation labs/char-transformer/starter/model.py
python3 labs/verify.py char-transformer --implementation labs/char-transformer/_solution/buggy.py
pnpm exec vitest run labs
```

Activate the venv so Python subprocesses find NumPy. For all labs, install their
respective requirements. The untouched starter fails all nine checks. The
buggy reference omits the causal mask, so it fails the mask, exact attention
and end-to-end causality checks.

## Text provenance

`text.txt` is an original short story written for this project and released with
the repository license. Four copies provide a few KB of local training text.

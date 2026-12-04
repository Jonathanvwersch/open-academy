# Image classifier

Write a small CNN in NumPy, train it on noisy bars, and measure how regularisation
changes its validation curve. NumPy handles arrays and arithmetic. You write
the forward and backward passes, binary cross-entropy and Adam yourself.
Every image is generated locally. Verification runs on a laptop CPU.

## Setup

Use Python 3.12 on macOS, Linux or Windows. From the repository root:

```bash
python3 -m pip install -r labs/image-classifier/requirements.txt
python3 labs/image-classifier/setup.py
python3 labs/verify.py image-classifier
```

Setup copies the starter to `work/classifier.py` and preserves existing work.
If you used the earlier PyTorch starter, move your existing `work/classifier.py`
to `work/classifier-pytorch.py` before rerunning setup to get the NumPy starter.
Fill the TODOs in that file and rerun the verifier as you go. After installation
the lab works offline. Use NumPy arrays, indexing, reductions and matrix products
to implement the algorithms; leave convolution routines and ML libraries out.

## Data and public functions

`data.py` supplies three independently generated, balanced splits: 96 training,
400 validation and 400 test images. Images are float32 arrays of shape
`(N, 1, 12, 12)`; targets are float32 arrays of shape `(N,)`. Class 0
starts as horizontal bars, and class 1 starts as vertical bars. Each bar is two
pixels wide and adds 0.8 to a background of Gaussian noise with standard deviation
0.5. The generator flips one eighth of the labels within each original class.
These annotation errors preserve class balance.

- `normalize(train, validation, test)`: Compute a scalar mean and population
  variance from training pixels. Clamp the standard deviation to at least
  `1e-6`. Scale all three splits with those same values and return three new
  arrays in the original order.
- `build_model(seed)`: Use the starter's independent initialization and dropout
  generators. Initialize the arrays below, then return `CNN(params, dropout_rng)`.
- `train_epoch(model, x, y, optimizer, batch_size, seed)`: Finish the supplied
  mini-batch loop. Enable training and cache recording, compute the mean loss
  gradient, call the model's backward pass, and pass fresh gradients to
  `optimizer.step(grads)`. Keep the final partial batch; zero images means zero
  updates.
- `evaluate(model, x, y)`: Return mean loss and accuracy as Python numbers for
  nonempty inputs, using logit threshold zero. The starter scores in batches of
  up to 32. Fix the planted flags so evaluation leaves weights and the dropout
  stream unchanged.
- `choose_checkpoint(records)`: Return the index of the first minimum
  `validation_loss`. Raise `ValueError` if there are no records.

## CNN shapes and backward caches

```text
(N, 1, 12, 12) -> convolution + ReLU -> (N, 8, 12, 12)
               -> max pool           -> (N, 8,  6,  6)
               -> flatten + dropout  -> (N, 288)
               -> affine             -> (N, 1) raw logits
```

| `model.params` key | Float32 shape  | Initialization                                   |
| ------------------ | -------------- | ------------------------------------------------ |
| `kernel`           | `(8, 1, 3, 3)` | Gaussian with standard deviation `sqrt(2 / 9)`   |
| `conv_bias`        | `(8,)`         | zeros                                            |
| `dense`            | `(288, 1)`     | Gaussian with standard deviation `sqrt(1 / 288)` |
| `dense_bias`       | `(1,)`         | zeros                                            |

- **Convolution:** `conv_forward` takes `(N, C, H, W)`, a kernel of shape
  `(F, C, 3, 3)` and a bias of shape `(F,)`. Zero-pad by one pixel on each
  side. Gather nine offsets with slices and match each offset to the
  corresponding kernel entry in its original order. A patch matrix of shape
  `(N * H * W, 9 * C)` times a weight matrix of shape `(9 * C, F)` gives
  the outputs for all positions and filters. Cache what you need for
  `conv_backward(dout, cache)` to return `(dx, dkernel, dbias)`. Use transpose
  products for the patch and weight derivatives, sum over positions for bias,
  and add overlapping contributions back into the padded input before cropping.
- **Pooling:** `pool_forward` takes `(N, C, H, W)` with even spatial dimensions
  and returns maxima over disjoint 2×2 windows with stride 2. In a tie, the first
  entry in row-major order wins. Cache the input shape and winners.
  `pool_backward(dout, cache)` scatters each output gradient to its winner.
- **Composition:** `CNN.forward(x, training=..., record_grads=...)` returns
  `(logits, cache)`. Between flattening and the affine layer, apply inverted
  dropout during training when `model.dropout > 0`: multiply retained features
  by `1 / (1 - model.dropout)`. Draw masks from `model.dropout_rng` and keep the
  same scaled mask for backward. Save the layer caches, ReLU mask, pooled shape
  and post-dropout features as needed. The three forward functions return
  `None` in place of a cache when `record_grads=False`.
- **Backward:** `CNN.backward(dlogits, cache)` takes `(N, 1)` upstream
  gradients and returns fresh arrays keyed like `model.params`. Work in reverse
  order: affine, dropout, reshape, pool, ReLU and convolution. ReLU passes the
  gradient where its input was positive.

Use float32 batches for the experiment and preserve input precision in layer
arithmetic: the verifier uses small float64 fixtures and central finite
differences to check your gradients, including the composed CNN with a fixed
dropout mask.

## Loss and optimizer

`binary_loss(logits, y)` takes two shape-`(N,)` arrays. For a positive
target use `logaddexp(0, -logit)`; for a negative target use
`logaddexp(0, logit)`. Average over images. The gradient is
`(sigmoid(logits) - y) / N`. Use a stable sigmoid, for example
`exp(-logaddexp(0, -logits))`.

The starter allocates `Adam` state. In `step(grads)`, increment the shared step
counter once. Here `weight_decay` controls a coupled L2 penalty. For each parameter, add `weight_decay * param` to its gradient
before updating the moments. Update `m` and `v` with exponential averages of
that gradient and its square, using `beta1=0.9` and `beta2=0.999`. Divide each
moment by its bias factor `1 - beta**t`, then subtract
`lr * m_hat / (sqrt(v_hat) + eps)` from the parameter in place.

## Debug and compare

In `evaluate`, `training` controls dropout and `record_grads` controls whether
the forward pass saves a backward cache. Fix both flags and explain why
changing only cache recording still leaves validation scores random. Record the
symptom, cause and fix in `work/notes.md`.

`experiment.py` supplies checkpoint copies and final test scoring. It calls
your Adam class for both settings. The baseline sets both `weight_decay` and dropout to 0.
The regularised run sets `weight_decay` to 0.1 and dropout to 0.25. Both start with
the same weights and batch order. Each trains for 100 epochs at learning rate
0.01 and batch size 32. The runner restores the checkpoint you choose from both
runs and scores the test set once.

Use `work/history.json` to plot or tabulate both runs. Record their best
validation epochs and losses, and their final training and validation losses.
Explain why training loss can fall while validation loss rises. For each run,
subtract the best validation loss from the final validation loss. Divide the
regularised rise by the baseline rise and compare the two best validation
losses. Explain how the results guided checkpoint selection.

Upload `work/results.json` on the project page. The seven checks cover
normalization, CNN shapes and derivatives, mini-batch updates, evaluation,
checkpoint selection, regularisation and held-out accuracy. The baseline's
validation loss must rise by more than 0.15 while training loss falls by more
than half after the validation minimum. The regularised rise must be less than
30% of the baseline rise. Validation accuracy must exceed 0.74, test accuracy
must exceed 0.65, and test loss must be below 0.65.

## Reference

Try the tasks before reading `_solution/classifier.py`. The TypeScript tests run
the reference, untouched starter and a reference variant with the evaluation
bug. To run the reference directly through the dispatcher:

```bash
python3 labs/verify.py image-classifier --implementation labs/image-classifier/_solution/classifier.py
```

`--seed` changes model initialization, dropout and batch ordering. The dataset
seed stays fixed so the splits stay comparable.

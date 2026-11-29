import copy
import math
from unittest.mock import patch

import numpy as np

from data import data
from experiment import EPOCHS, SETTINGS, experiment


IDS = ["test_train_only_normalization", "test_cnn_shapes_and_seed",
       "test_minibatch_updates", "test_evaluation_mode", "test_validation_selection",
       "test_regularization_comparison", "test_held_out_accuracy"]


def finite_difference(objective, values, gradient):
    assert gradient.shape == values.shape, "Gradient shape must match the differentiated array."
    numerical = np.empty_like(values)
    for index in np.ndindex(values.shape):
        old = values[index]
        values[index] = old + 1e-5
        plus = objective()
        values[index] = old - 1e-5
        minus = objective()
        values[index] = old
        numerical[index] = (plus - minus) / 2e-5
    return numerical


def layer_checks(candidate):
    x = np.arange(1., 7.).reshape(1, 1, 2, 3)
    kernel = np.zeros((1, 1, 3, 3))
    kernel[0, 0, 0, 1], kernel[0, 0, 1, 1] = 2, 3
    out, cache = candidate.conv_forward(x, kernel, np.array([0.5]), record_grads=False)
    np.testing.assert_allclose(out, [[[[3.5, 6.5, 9.5], [14.5, 19.5, 24.5]]]],
                               err_msg="Use zero padding, the matching kernel offsets and per-filter bias.")
    assert cache is None, "Convolution should skip its cache when record_grads is false."

    rng = np.random.default_rng(313)
    x = rng.normal(size=(2, 2, 3, 4))
    kernel = rng.normal(size=(3, 2, 3, 3))
    bias = rng.normal(size=3)
    out, cache = candidate.conv_forward(x, kernel, bias, record_grads=True)
    expected = np.empty((2, 3, 3, 4))
    for n, f, r, c in np.ndindex(expected.shape):
        expected[n, f, r, c] = bias[f] + sum(
            x[n, channel, r + dr, c + dc] * kernel[f, channel, dr + 1, dc + 1]
            for channel in range(x.shape[1]) for dr in (-1, 0, 1) for dc in (-1, 0, 1)
            if 0 <= r + dr < x.shape[2] and 0 <= c + dc < x.shape[3]
        )
    np.testing.assert_allclose(out, expected, atol=1e-12,
                               err_msg="Match each input channel and spatial offset to its kernel entry.")
    upstream = rng.normal(size=(2, 3, 3, 4))
    grads = candidate.conv_backward(upstream, cache)

    def conv_objective():
        out, _ = candidate.conv_forward(x, kernel, bias, record_grads=False)
        return np.sum(out * upstream)

    for name, values, grad in zip(("input", "kernel", "bias"), (x, kernel, bias), grads, strict=True):
        np.testing.assert_allclose(grad, finite_difference(conv_objective, values, grad),
                                   atol=1e-7, rtol=1e-5, err_msg=f"Convolution {name} gradient.")

    x = np.array([[[[5., 5., 2., 4.], [3., 1., 4., 0.]]]])
    out, cache = candidate.pool_forward(x, record_grads=True)
    np.testing.assert_array_equal(out, [[[[5., 4.]]]])
    np.testing.assert_array_equal(candidate.pool_backward(np.array([[[[2., 3.]]]]), cache),
                                  [[[[2., 0., 0., 3.], [0., 0., 0., 0.]]]],
                                  err_msg="In a tie, route the gradient to the first row-major winner.")
    x = rng.normal(size=(2, 2, 4, 6))
    _, cache = candidate.pool_forward(x, record_grads=True)
    upstream = rng.normal(size=(2, 2, 2, 3))
    grad = candidate.pool_backward(upstream, cache)

    def pool_objective():
        out, cache = candidate.pool_forward(x, record_grads=False)
        assert cache is None, "Pooling should skip its cache when record_grads is false."
        return np.sum(out * upstream)

    np.testing.assert_allclose(grad, finite_difference(pool_objective, x, grad),
                               atol=1e-7, rtol=1e-5, err_msg="Max pooling input gradient.")


def dropout_scaling(model):
    model.params = dict(kernel=np.zeros((8, 1, 3, 3), dtype=np.float32),
                        conv_bias=np.ones(8, dtype=np.float32),
                        dense=np.zeros((288, 1), dtype=np.float32),
                        dense_bias=np.zeros(1, dtype=np.float32))
    model.params["dense"][0, 0] = 1
    model.dropout_rng = np.random.default_rng(814)
    x = np.ones((64, 1, 12, 12), dtype=np.float32)
    eval_logits, _ = model.forward(x, training=False, record_grads=False)
    np.testing.assert_array_equal(eval_logits, np.ones((len(x), 1)))
    logits, _ = model.forward(x, training=True, record_grads=False)
    retained = logits != 0
    assert retained.any() and not retained.all(), "Drop some activations and retain others."
    keep = 1 - model.dropout
    np.testing.assert_allclose(logits[retained], eval_logits[retained] / keep,
                               err_msg="Scale retained activations by 1 / (1 - dropout).")

    model.params["dense"].fill(1)
    logits, _ = model.forward(x, training=True, record_grads=False)
    feature_count = model.params["dense"].size
    retained_counts = logits[:, 0] * keep
    assert ((retained_counts > 0.5) & (retained_counts < feature_count - 0.5)).any(), (
        "Dropout must make separate keep decisions across features within an image."
    )
    np.testing.assert_allclose(retained_counts.mean() / feature_count, keep, atol=0.10, rtol=0,
                               err_msg="Retain approximately 1 - dropout of the activations.")


def network_gradients(candidate, model):
    rng = np.random.default_rng(14)
    x = (rng.permutation(288).reshape(2, 1, 12, 12) - 143.5) / 144
    kernel = np.zeros((8, 1, 3, 3))
    # Center-only filters keep active pool winners and ReLU signs separated at epsilon=1e-5.
    kernel[:, 0, 1, 1] = [-1., -0.8, -0.6, -0.4, 0.4, 0.6, 0.8, 1.]
    model.params = dict(kernel=kernel, conv_bias=np.zeros(8),
                        dense=rng.normal(0, 0.06, size=(288, 1)), dense_bias=np.zeros(1))
    model.dropout_rng = rng
    y = np.array([0., 1.])
    rng_state = copy.deepcopy(model.dropout_rng.bit_generator.state)
    logits, cache = model.forward(x, training=True, record_grads=True)
    _, grad = candidate.binary_loss(logits[:, 0], y)
    gradients = model.backward(grad[:, None], cache)
    assert gradients.keys() == model.params.keys(), "Return one gradient per model parameter."

    def objective():
        model.dropout_rng.bit_generator.state = rng_state
        logits, _ = model.forward(x, training=True, record_grads=False)
        return candidate.binary_loss(logits[:, 0], y)[0]

    for name, values in model.params.items():
        grad = gradients[name]
        np.testing.assert_allclose(grad, finite_difference(objective, values, grad),
                                   atol=1e-7, rtol=1e-5, err_msg=f"Full CNN {name} gradient.")


def loss_and_adam_checks(candidate):
    loss, grad = candidate.binary_loss(np.zeros(2), np.array([0., 1.]))
    np.testing.assert_allclose(loss, math.log(2))
    np.testing.assert_allclose(grad, [0.25, -0.25], err_msg="Differentiate the mean BCE.")
    with np.errstate(over="raise", invalid="raise"):
        loss, grad = candidate.binary_loss(np.array([-1000., 1000., -1000., 1000.]),
                                           np.array([0., 1., 1., 0.]))
    np.testing.assert_allclose(loss, 500., err_msg="Keep BCE stable on large logits.")
    np.testing.assert_allclose(grad, [0., 0., -0.25, 0.25])

    weights = np.array([1., -2.])
    initial = weights.copy()
    optimizer = candidate.Adam({"w": weights}, lr=0.05, weight_decay=0.2)
    first, second = np.array([0.1, 0.2]), np.array([-0.4, 0.8])
    g1 = first + 0.2 * initial
    expected = initial - 0.05 * g1 / (np.abs(g1) + 1e-8)
    optimizer.step({"w": first})
    np.testing.assert_allclose(weights, expected, err_msg="Use bias-corrected moments and update in place.")
    g2 = second + 0.2 * expected
    m = (0.9 * g1 + g2) / 1.9
    v = (0.999 * g1 ** 2 + g2 ** 2) / 1.999
    expected -= 0.05 * m / (np.sqrt(v) + 1e-8)
    optimizer.step({"w": second})
    np.testing.assert_allclose(weights, expected, err_msg="Carry moments across steps and include decay in both.")


def run(candidate, seed):
    checks, metrics, records = [], {}, []

    def check(name, function):
        try:
            function()
            checks.append(dict(id=name, passed=True, message="ok"))
        except Exception as error:
            checks.append(dict(id=name, passed=False,
                               message=f"{type(error).__name__}: {error}"))

    def normalization():
        train = np.arange(24, dtype=np.float32).reshape(2, 1, 3, 4)
        validation, test = train + 100, train - 200
        originals = [x.copy() for x in (train, validation, test)]
        outputs = candidate.normalize(train, validation, test)
        assert len(outputs) == 3, "Return train, validation, test in that order."
        for output, original, source in zip(outputs, originals, (train, validation, test)):
            expected = (original - originals[0].mean()) / originals[0].std()
            assert np.allclose(output, expected), "Fit statistics on train only; reuse them on both held-out sets."
            assert np.array_equal(source, original), "Keep the supplied raw arrays unchanged."
        constants = candidate.normalize(*(np.ones((2, 1, 12, 12)) for _ in range(3)))
        assert all(np.isfinite(x).all() for x in constants), "Clamp a zero standard deviation."

    def architecture():
        model = candidate.build_model(seed)
        other = candidate.build_model(seed)
        expected = dict(kernel=(8, 1, 3, 3), conv_bias=(8,), dense=(288, 1), dense_bias=(1,))
        assert {name: p.shape for name, p in model.params.items()} == expected, "Use the specified CNN parameter shapes."
        assert all(p.dtype == np.float32 for p in model.params.values()), "Use float32 parameters."
        assert all(np.array_equal(p, other.params[name]) for name, p in model.params.items()), "Seed parameter initialization."
        assert model.dropout == 0.25, "Include dropout with probability 0.25."
        for count in (1, 5):
            x = np.ones((count, 1, 12, 12), dtype=np.float32)
            output, cache = model.forward(x, training=False, record_grads=False)
            assert output.shape == (count, 1), "Return one raw binary logit per image, shaped (batch, 1)."
            assert np.isfinite(output).all(), "Logits must be finite."
            assert cache is None, "Skip the backward cache when record_grads is false."
            dropped, _ = model.forward(x, training=True, record_grads=False)
            repeated, _ = other.forward(x, training=True, record_grads=False)
            np.testing.assert_array_equal(dropped, repeated, err_msg="Seed dropout independently from evaluation.")
            assert not np.array_equal(output, dropped), "Apply dropout in training mode."
        dropout_scaling(model)
        layer_checks(candidate)
        network_gradients(candidate, model)

    def minibatches():
        loss_and_adam_checks(candidate)

        class Linear:
            def __init__(self):
                self.weights = np.full((144, 1), 0.01)
                self.seen = []

            def forward(self, x, *, training, record_grads):
                assert training and record_grads, "Enable dropout and caching for training."
                self.seen.append(x)
                features = x.reshape(len(x), -1)
                return features @ self.weights, features

            def backward(self, dlogits, features):
                return {"weights": features.T @ dlogits}

        class SGD:
            def step(self, grads):
                model.weights -= 0.1 * grads["weights"]

        model = Linear()
        (x, y), _, _ = data()
        x, y = x[:65], y[:65]
        optimizer = SGD()
        reference = model.weights.copy()
        with patch.object(optimizer, "step", wraps=optimizer.step) as step:
            candidate.train_epoch(model, x, y, optimizer, 32, 9)
            assert step.call_count == 3, "For 65 images at batch size 32, update exactly three times."
        order = np.random.default_rng(9).permutation(len(x))
        assert [len(batch) for batch in model.seen] == [32, 32, 1]
        assert np.array_equal(np.concatenate(model.seen), x[order]), "Visit each image once in seeded shuffled order."
        for indices in (order[:32], order[32:64], order[64:]):
            features = x[indices].reshape(len(indices), -1)
            prob = 1 / (1 + np.exp(-(features @ reference)))
            reference -= 0.1 * features.T @ (prob - y[indices, None]) / len(indices)
        np.testing.assert_allclose(model.weights, reference, atol=1e-6,
                                   err_msg="Use mean BCE on raw logits and fresh gradients for each batch.")
        with patch.object(optimizer, "step", wraps=optimizer.step) as step:
            candidate.train_epoch(model, x[:0], y[:0], optimizer, 32, 9)
            assert step.call_count == 0, "An empty training collection needs no updates."

    def evaluation():
        model = candidate.build_model(seed)
        model.dropout = 0.75
        (x, y), _, _ = data()
        x, y = x[:40], y[:40]
        before = {name: p.copy() for name, p in model.params.items()}
        rng_state = copy.deepcopy(model.dropout_rng.bit_generator.state)
        with patch.object(model, "forward", wraps=model.forward) as forward:
            first = candidate.evaluate(model, x, y)
            second = candidate.evaluate(model, x, y)
        assert forward.called and all(call.kwargs == dict(training=False, record_grads=False)
                                      for call in forward.call_args_list), (
            "Validation must disable dropout and caches. Use training=False and record_grads=False."
        )
        assert first == second, "Repeated evaluation must give the same score."
        logits, _ = model.forward(x, training=False, record_grads=False)
        logits = logits[:, 0]
        expected = (np.mean(np.logaddexp(0, logits) - y * logits), ((logits >= 0) == y).mean())
        np.testing.assert_allclose(first, expected, atol=1e-6,
                                   err_msg="Report mean BCE and accuracy using logit threshold zero.")
        assert all(np.array_equal(p, model.params[name]) for name, p in before.items()), "Evaluation must leave weights unchanged."
        assert model.dropout_rng.bit_generator.state == rng_state, "Evaluation must leave the dropout stream untouched."

    def selection():
        for rows, expected in [([dict(train_loss=0.1, validation_loss=0.4), dict(train_loss=0.2, validation_loss=0.3)], 1),
                               ([dict(train_loss=0.2, validation_loss=0.3), dict(train_loss=0.1, validation_loss=0.4)], 0),
                               ([dict(train_loss=0.2, validation_loss=0.3), dict(train_loss=0.1, validation_loss=0.3)], 0)]:
            assert candidate.choose_checkpoint(rows) == expected, "Keep the first lowest validation loss, independent of training loss or row order."
        try:
            candidate.choose_checkpoint([])
        except ValueError:
            pass
        else:
            raise AssertionError("Raise ValueError when no checkpoints are available.")

    def comparison():
        nonlocal records
        rows, selected, test_loss, test_accuracy = experiment(candidate, seed)
        records = rows
        assert len(rows) == EPOCHS * len(SETTINGS)
        assert {(r["weight_decay"], r["dropout"]) for r in rows} == set(SETTINGS)
        assert selected == min(range(len(rows)), key=lambda i: rows[i]["validation_loss"]), "Select across both runs using validation loss."
        assert all(math.isfinite(r[k]) for r in rows for k in ("train_loss", "validation_loss")), "Training produced nonfinite losses."
        metrics.update(validation_accuracy=rows[selected]["validation_accuracy"],
                       test_accuracy=test_accuracy, test_loss=test_loss)
        baseline = [r for r in rows if r["weight_decay"] == 0]
        regularized = [r for r in rows if r["weight_decay"] > 0]
        best_baseline = min(baseline, key=lambda r: r["validation_loss"])
        best_regularized = min(regularized, key=lambda r: r["validation_loss"])
        rise = baseline[-1]["validation_loss"] - best_baseline["validation_loss"]
        regularized_rise = regularized[-1]["validation_loss"] - best_regularized["validation_loss"]
        ratio = regularized_rise / rise if rise > 0 else math.inf
        metrics.update(baseline_overfit_rise=rise, overfit_rise_ratio=ratio)
        assert best_baseline["epoch"] < EPOCHS - 5, "The baseline should reach its validation minimum before training ends."
        assert baseline[-1]["train_loss"] < best_baseline["train_loss"] * 0.5, "After the baseline validation minimum, training loss should fall by more than half. Check that training continues for all epochs."
        assert rise > 0.15, "The unregularised baseline should overfit: final validation loss must exceed its minimum by more than 0.15. Check that baseline dropout and weight decay are both zero."
        assert ratio < 0.3, "Regularisation should limit the validation-loss rise to less than 30% of the baseline rise. Check dropout, weight decay and evaluation mode."

    def quality():
        assert metrics, "Complete the controlled regularization experiment first."
        assert metrics["validation_accuracy"] > 0.74, "Validation accuracy should exceed 0.74. Check training mode, gradients and image layout."
        assert metrics["test_accuracy"] > 0.65, "The selected model should exceed 0.65 accuracy on unseen test images."
        assert metrics["test_loss"] < 0.65, "Test binary loss should fall below 0.65."

    for name, function in zip(IDS, (normalization, architecture, minibatches, evaluation, selection, comparison, quality)):
        check(name, function)
    return checks, metrics, records

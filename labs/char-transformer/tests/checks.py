"""Public checks. Each check runs independently so TODOs stay actionable."""
import math
from pathlib import Path

import numpy as np
from numpy.testing import assert_allclose, assert_array_equal


def finite_difference(gradient, param, objective, name, direction=None, eps=1e-5):
    assert gradient.shape == param.shape, f"{name} gradient shape must match its parameter."
    original = param.copy()
    try:
        if direction is not None:
            param[...] = original + eps * direction
            plus = objective()
            param[...] = original - eps * direction
            minus = objective()
            assert_allclose(np.sum(gradient * direction), (plus - minus) / (2 * eps),
                            atol=2e-7, rtol=2e-5, err_msg=name)
            return
        numeric = np.empty_like(param)
        for index in np.ndindex(param.shape):
            param[index] = original[index] + eps
            plus = objective()
            param[index] = original[index] - eps
            minus = objective()
            param[index] = original[index]
            numeric[index] = (plus - minus) / (2 * eps)
        assert_allclose(gradient, numeric, atol=2e-7, rtol=2e-5, err_msg=name)
    finally:
        param[...] = original


def reference_log_loss(logits, targets):
    normalizer = np.logaddexp.reduce(logits, axis=-1)
    selected = np.take_along_axis(logits, targets[..., None], axis=-1)[..., 0]
    return (normalizer - selected).mean()


def reference_attention_weights(q, k):
    time, width = q.shape[-2:]
    weights = np.zeros((*q.shape[:-1], time), dtype=q.dtype)
    for t in range(time):
        scores = np.sum(q[..., t:t + 1, :] * k[..., :t + 1, :], axis=-1) / math.sqrt(width)
        numerators = np.exp(scores)
        weights[..., t, :t + 1] = numerators / numerators.sum(axis=-1, keepdims=True)
    return weights


def run_checks(m):
    checks, metrics = [], {}

    def tokenizer(_):
        chars = m.vocabulary("cabac\n")
        assert chars == ["\n", "a", "b", "c"], "Sort the unique characters."
        assert m.encode("cab", chars) == [3, 1, 2]
        assert m.decode([3, 1, 2], chars) == "cab"
        assert m.decode(m.encode("cabac\n", chars), chars) == "cabac\n"
        assert m.vocabulary("") == [] and m.encode("", chars) == [] and m.decode([], chars) == ""
        try:
            m.encode("?", chars)
        except ValueError:
            return
        raise AssertionError("An unknown character must raise ValueError.")

    def attention_values(rng):
        q, k, v = [rng.normal(size=(2, 3, 5, 4)) for _ in range(3)]
        out, weights = m.attention(q, k, v)
        assert out.shape == (2, 3, 5, 4) and weights.shape == (2, 3, 5, 5)
        expected = reference_attention_weights(q, k)
        assert_allclose(weights, expected)
        assert_allclose(out, expected @ v)

        out, weights = m.attention(q[..., :1, :] * 1000, k[..., :1, :] * 1000, v[..., :1, :])
        assert_allclose(out, v[..., :1, :])
        assert np.isfinite(weights).all()

        q, k, v, dout = [rng.normal(size=(1, 2, 3, 2)) for _ in range(4)]
        _, weights = m.attention(q, k, v)
        dq, dk, dv = m.attention_backward(dout, q, k, v, weights)

        def objective():
            return np.sum(m.attention(q, k, v)[0] * dout)

        for name, param, grad in [("queries", q, dq), ("keys", k, dk), ("values", v, dv)]:
            finite_difference(grad, param, objective, name)

    def causal(rng):
        q, k, v = [rng.normal(size=(1, 2, 5, 4)) for _ in range(3)]
        out, weights = m.attention(q, k, v)
        assert np.count_nonzero(np.triu(weights, 1)) == 0, "Future weights must be exactly zero."
        assert_allclose(weights.sum(-1), np.ones((1, 2, 5)))
        k[..., 3:, :] += 50
        v[..., 3:, :] -= 50
        changed, _ = m.attention(q, k, v)
        assert_allclose(out[..., :3, :], changed[..., :3, :])

    def heads(_):
        x = np.arange(2 * 5 * 12).reshape(2, 5, 12)
        split = m.split_heads(x, 3)
        assert split.shape == (2, 3, 5, 4)
        for head in range(3):
            assert_array_equal(split[:, head], x[:, :, head * 4:(head + 1) * 4])
        assert_array_equal(m.merge_heads(split), x)
        assert m.split_heads(x[:, :1], 1).shape == (2, 1, 1, 12)

    def positions(rng):
        tokens = rng.normal(size=(7, 4))
        positions = rng.normal(size=(5, 4))
        ids = np.array([[2, 2, 2], [1, 2, 3]])
        actual = m.embed(ids, tokens, positions)
        expected = np.array([[tokens[token] + positions[t] for t, token in enumerate(row)] for row in ids])
        assert_allclose(actual, expected)
        assert not np.allclose(actual[0, 0], actual[0, 1])
        dout = rng.normal(size=actual.shape)
        d_tokens, d_positions = m.embed_backward(dout, ids, tokens, positions)

        def objective():
            return np.sum(m.embed(ids, tokens, positions) * dout)

        finite_difference(d_tokens, tokens, objective, "token table (including repeated IDs)")
        finite_difference(d_positions, positions, objective, "position table")

    def block(rng):
        x = rng.normal(size=(2, 3, 4))
        # Check normalization at small variance, where epsilon matters.
        norm_x = x * 1e-3
        scale, bias = rng.normal(size=(2, 4))
        norm_out, cache = m.layer_norm(norm_x, scale, bias)
        expected = (norm_x - norm_x.mean(axis=-1, keepdims=True))
        expected = expected / np.sqrt(norm_x.var(axis=-1, keepdims=True) + 1e-5)
        assert_allclose(norm_out, expected * scale + bias)

        def norm_objective():
            return np.sum(m.layer_norm(norm_x, scale, bias)[0] * dout)

        dout = rng.normal(size=x.shape)
        dx, ds, db = m.layer_norm_backward(dout, cache)
        finite_difference(dx, norm_x, norm_objective, "layer norm input", eps=1e-7)
        finite_difference(ds, scale, norm_objective, "layer norm scale")
        finite_difference(db, bias, norm_objective, "layer norm bias")

        model = m.Decoder(7, width=4, heads=2, dtype=np.float64)
        params = {key: value for key, value in model.params.items()
                  if key.startswith(("norm1_", "norm2_", "qkv_", "out_", "up_", "down_"))}
        hidden = x @ params["up_weight"] + params["up_bias"]
        expected = np.maximum(0, hidden) @ params["down_weight"] + params["down_bias"]
        assert_allclose(m.mlp(x, params)[0], expected)

        params["out_bias"][:] = [0.1, -0.3, 0.2, 0.4]
        n1, _ = m.layer_norm(x, params["norm1_scale"], params["norm1_bias"])
        qkv = n1 @ params["qkv_weight"] + params["qkv_bias"]
        batch, time, width = x.shape
        heads = model.heads
        q, k, v = (part.reshape(batch, time, heads, width // heads).transpose(0, 2, 1, 3)
                   for part in np.split(qkv, 3, axis=-1))
        mixed = reference_attention_weights(q, k) @ v
        joined = mixed.transpose(0, 2, 1, 3).reshape(x.shape)
        projected = joined @ params["out_weight"] + params["out_bias"]
        assert_allclose(m.multi_head(n1, params, heads)[0], projected,
                        err_msg="Multi-head output differs from the causal attention reference.")
        first = x + projected
        n2, _ = m.layer_norm(first, params["norm2_scale"], params["norm2_bias"])
        expected = first + m.mlp(n2, params)[0]
        actual, cache = m.block_forward(x, params, model.heads)
        assert_allclose(actual, expected)
        dx, grads = m.block_backward(dout, cache, params)
        assert grads.keys() == params.keys()

        def objective():
            return np.sum(m.block_forward(x, params, model.heads)[0] * dout)

        finite_difference(dx, x, objective, "block input")
        for name, param in params.items():
            finite_difference(grads[name], param, objective, name)

    def decoder(rng):
        model = m.Decoder(11, width=4, heads=2, dtype=np.float64)
        ids = rng.integers(11, size=(2, 8))
        logits, cache = model.forward(ids)
        assert logits.shape == (2, 8, 11) and np.isfinite(logits).all()
        altered = ids.copy()
        altered[:, 4:] = (altered[:, 4:] + 1) % 11
        assert_allclose(logits[:, :4], model(altered)[:, :4], atol=1e-12)
        for length in [0, 33]:
            try:
                model(np.zeros((1, length), dtype=np.int64))
            except ValueError:
                continue
            raise AssertionError("Reject context lengths outside 1..32.")

        extreme = np.array([[[1002., 1000., 999.], [-1200., 1800., 1780.]]])
        targets = np.array([[2, 0]])
        loss, dlogits = m.cross_entropy(extreme, targets)
        assert_allclose(loss, reference_log_loss(extreme, targets))

        def loss_objective():
            return m.cross_entropy(extreme, targets)[0]

        finite_difference(dlogits, extreme, loss_objective, "cross-entropy logits")
        _, dlogits = m.cross_entropy(logits, ids)
        grads = model.backward(dlogits, cache)
        assert grads.keys() == model.params.keys()

        def decoder_objective():
            return reference_log_loss(model(ids), ids)

        for name, param in model.params.items():
            direction = rng.normal(size=param.shape)
            # Keep perturbations small relative to the decoder's initial weights.
            finite_difference(grads[name], param, decoder_objective, name, direction=direction * 0.01)

    def training(_):
        # AdamW uses two moments with bias correction, and decays even a zero-gradient entry.
        params = {"x": np.array([1., 2.]), "y": np.array([-1.])}
        optimizer = m.AdamW(params, lr=0.1, weight_decay=0.2, beta1=0.5, beta2=0.75, eps=1e-8)
        optimizer.step(params, {"x": np.array([2., 0.]), "y": np.array([-3.])})
        assert_allclose(params["x"], [0.88, 1.96])
        assert_allclose(params["y"], [-0.88])
        optimizer.step(params, {"x": np.array([-0.5, 0.]), "y": np.array([-3.])})
        adaptive_step = 0.1 * (1 / 3) / (math.sqrt(13 / 7) + 1e-8)
        assert_allclose(params["x"], [0.88 * 0.98 - adaptive_step, 1.96 * 0.98])
        assert_allclose(params["y"], [-0.88 * 0.98 + 0.1])

        numbered = np.arange(100)
        train_data, val_data = m.split_data(numbered)
        assert_array_equal(train_data, numbered[:90])
        assert_array_equal(val_data, numbered[90:])
        empty_train, empty_val = m.split_data(np.array([]))
        assert empty_train.size == 0 and empty_val.size == 0
        x, y = m.windows(train_data, np.array([0, len(train_data) - m.CONTEXT - 1]))
        assert_array_equal(x[:, 1:], y[:, :-1])
        assert x[0, 0] == 0 and y[-1, -1] == 89

        network, chars, initial, final, val_loss = m.train(seed=7)
        text = (Path(__file__).resolve().parents[1] / "text.txt").read_text(encoding="utf-8")
        data = np.array(m.encode(text, chars), dtype=np.int64)
        held_out = data[int(0.9 * len(data)):]

        def expected_fixed_loss(model, segment):
            starts = range(0, len(segment) - m.CONTEXT, m.CONTEXT)
            x = np.array([segment[start:start + m.CONTEXT] for start in starts])
            y = np.array([segment[start + 1:start + m.CONTEXT + 1] for start in starts])
            return reference_log_loss(model(x).astype(np.float64), y)

        assert abs(val_loss - expected_fixed_loss(network, held_out)) < 1e-6, (
            "Report loss on fixed held-out windows."
        )
        assert m.fixed_loss(network, held_out, len(chars)) == val_loss
        evaluation_data = data[:16 * m.CONTEXT + 1]
        untrained = m.Decoder(len(chars), seed=7)
        assert_allclose(initial, expected_fixed_loss(untrained, evaluation_data), atol=1e-6)
        assert_allclose(final, expected_fixed_loss(network, evaluation_data), atol=1e-6)
        for length in [0, m.CONTEXT]:
            try:
                m.fixed_loss(network, data[:length], len(chars))
            except ValueError:
                continue
            raise AssertionError("Reject evaluation text shorter than one input-target window.")
        assert math.isfinite(initial) and initial > 0 and math.isfinite(final) and math.isfinite(val_loss), (
            "Loss must be finite. Check that the mask keeps the diagonal and softmax has an allowed key."
        )
        metrics.update(final_loss=float(final), loss_ratio=float(final / initial), val_loss=float(val_loss))
        assert final < 2.1, f"Final fixed-batch loss {final:.4f} must be below 2.1."
        assert final / initial < 0.7, "Loss must fall by more than 30%."
        assert val_loss < 1.8, f"Held-out loss {val_loss:.4f} must be below 1.8."

    def sampling(_):
        logits = np.tile(np.array([1001.0, 999.0, 1000.0]), (64, 1))
        generator = np.random.default_rng(23)
        oracle = np.random.default_rng(23)
        for temperature in [0.5, 2.0]:
            shifted = (logits[0] - logits[0].max()) / temperature
            probs = np.exp(shifted - np.logaddexp.reduce(shifted))
            expected = np.searchsorted(np.cumsum(probs), oracle.random((len(logits), 1)), side="right")
            actual = m.sample_next(logits, temperature, generator)
            assert_array_equal(actual, expected, err_msg="Use temperature and advance the supplied RNG.")
        for temperature in [0, -1]:
            try:
                m.sample_next(logits, temperature, generator)
            except ValueError:
                continue
            raise AssertionError("Reject nonpositive temperature.")
        model = m.Decoder(9)
        prompt = np.array([[1, 2, 3], [4, 5, 6]], dtype=np.int64)
        first = m.generate(model, prompt, 40, seed=3)
        assert first.shape == (2, 43) and np.issubdtype(first.dtype, np.integer)
        assert_array_equal(first[:, :3], prompt)
        assert first.min() >= 0 and first.max() < 9
        assert_array_equal(first, m.generate(model, prompt, 40, seed=3))
        assert_array_equal(prompt, m.generate(model, prompt, 0))

    for identifier, hint, function in [
        ("test_tokenization", "Round-trip sorted character IDs, empty text, and unknown characters.", tokenizer),
        ("test_attention_values", "Check scaled attention values and query, key and value gradients.", attention_values),
        ("test_causal_mask", "Mask future scores before softmax; keep the diagonal and row sums of one.", causal),
        ("test_head_split_merge", "Keep each head's feature slice and reverse the transpose when merging.", heads),
        ("test_position_add", "Add learned positions and accumulate both embedding gradients.", positions),
        ("test_block_residuals", "Use both pre-norm residual paths, then check block gradients.", block),
        ("test_decoder_shapes", "Check causal logits and differentiate through the decoder and loss.", decoder),
        ("test_training_loss", "Check AdamW and train for 250 CPU steps using the supplied seeds.", training),
        ("test_sampling", "Sample reproducibly with temperature, preserve the prompt, and crop context.", sampling),
    ]:
        try:
            function(np.random.default_rng(29))
            checks.append({"id": identifier, "passed": True, "message": hint})
        except Exception as error:
            checks.append({"id": identifier, "passed": False,
                           "message": f"{hint} {type(error).__name__}: {error}"})
    return checks, metrics

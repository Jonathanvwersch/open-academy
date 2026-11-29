"""Reference implementation of the small CPU decoder."""
from pathlib import Path

import numpy as np


CONTEXT = 32


def vocabulary(text):
    return sorted(set(text))

def encode(text, chars):
    indices = {char: index for index, char in enumerate(chars)}
    try:
        return [indices[char] for char in text]
    except KeyError as error:
        raise ValueError(f"Unknown character: {error.args[0]!r}") from error

def decode(ids, chars):
    return "".join(chars[index] for index in ids)

def embed(ids, tokens, positions):
    return tokens[ids] + positions[:ids.shape[1]]

def embed_backward(dout, ids, tokens, positions):
    d_tokens = np.zeros_like(tokens)
    np.add.at(d_tokens, ids, dout)
    d_positions = np.zeros_like(positions)
    d_positions[:ids.shape[1]] = dout.sum(axis=0)
    return d_tokens, d_positions

def linear(x, weight, bias):
    return x @ weight + bias

def linear_backward(dout, x, weight):
    x_rows = x.reshape(-1, weight.shape[0])
    dout_rows = dout.reshape(-1, weight.shape[1])
    return dout @ weight.T, x_rows.T @ dout_rows, dout_rows.sum(axis=0)

def split_heads(x, heads):
    batch, time, width = x.shape
    return x.reshape(batch, time, heads, width // heads).swapaxes(1, 2)

def merge_heads(x):
    batch, heads, time, features = x.shape
    return x.swapaxes(1, 2).reshape(batch, time, heads * features)

def softmax(x):
    exp = np.exp(x - x.max(axis=-1, keepdims=True))
    return exp / exp.sum(axis=-1, keepdims=True)

def attention(q, k, v):
    scores = (q @ k.swapaxes(-1, -2)) / q.shape[-1] ** 0.5
    future = np.triu(np.ones(scores.shape[-2:], dtype=bool), k=1)
    weights = softmax(np.where(future, -np.inf, scores))
    return weights @ v, weights

def attention_backward(dout, q, k, v, weights):
    d_weights = dout @ v.swapaxes(-1, -2)
    d_scores = weights * (d_weights - (weights * d_weights).sum(axis=-1, keepdims=True))
    scaled = d_scores / q.shape[-1] ** 0.5
    return scaled @ k, scaled.swapaxes(-1, -2) @ q, weights.swapaxes(-1, -2) @ dout

def layer_norm(x, scale, bias):
    centered = x - x.mean(axis=-1, keepdims=True)
    inverse_std = 1 / np.sqrt((centered ** 2).mean(axis=-1, keepdims=True) + 1e-5)
    normalized = centered * inverse_std
    return normalized * scale + bias, (normalized, inverse_std, scale)

def layer_norm_backward(dout, cache):
    normalized, inverse_std, scale = cache
    d_normalized = dout * scale
    dx = inverse_std * (
        d_normalized - d_normalized.mean(axis=-1, keepdims=True)
        - normalized * (d_normalized * normalized).mean(axis=-1, keepdims=True)
    )
    return dx, (dout * normalized).sum(axis=(0, 1)), dout.sum(axis=(0, 1))

def mlp(x, params):
    pre_relu = linear(x, params["up_weight"], params["up_bias"])
    output = linear(np.maximum(pre_relu, 0), params["down_weight"], params["down_bias"])
    return output, (x, pre_relu)

def mlp_backward(dout, cache, params):
    x, pre_relu = cache
    dh, dw_down, db_down = linear_backward(dout, np.maximum(pre_relu, 0), params["down_weight"])
    dx, dw_up, db_up = linear_backward(dh * (pre_relu > 0), x, params["up_weight"])
    return dx, {"up_weight": dw_up, "up_bias": db_up, "down_weight": dw_down, "down_bias": db_down}

def multi_head(x, params, heads):
    qkv = linear(x, params["qkv_weight"], params["qkv_bias"])
    q, k, v = (split_heads(part, heads) for part in np.split(qkv, 3, axis=-1))
    mixed, weights = attention(q, k, v)
    joined = merge_heads(mixed)
    output = linear(joined, params["out_weight"], params["out_bias"])
    return output, (x, q, k, v, weights, joined)

def multi_head_backward(dout, cache, params):
    x, q, k, v, weights, joined = cache
    d_joined, dw_out, db_out = linear_backward(dout, joined, params["out_weight"])
    dq, dk, dv = attention_backward(split_heads(d_joined, q.shape[1]), q, k, v, weights)
    d_qkv = np.concatenate([merge_heads(part) for part in (dq, dk, dv)], axis=-1)
    dx, dw_qkv, db_qkv = linear_backward(d_qkv, x, params["qkv_weight"])
    return dx, {"qkv_weight": dw_qkv, "qkv_bias": db_qkv, "out_weight": dw_out, "out_bias": db_out}

def block_forward(x, params, heads):
    n1, norm1_cache = layer_norm(x, params["norm1_scale"], params["norm1_bias"])
    mixed, attn_cache = multi_head(n1, params, heads)
    first = x + mixed
    n2, norm2_cache = layer_norm(first, params["norm2_scale"], params["norm2_bias"])
    projected, mlp_cache = mlp(n2, params)
    return first + projected, (norm1_cache, attn_cache, norm2_cache, mlp_cache)

def block_backward(dout, cache, params):
    norm1_cache, attn_cache, norm2_cache, mlp_cache = cache
    dn2, mlp_grads = mlp_backward(dout, mlp_cache, params)
    d_first, ds2, db2 = layer_norm_backward(dn2, norm2_cache)
    d_first = dout + d_first
    dn1, attn_grads = multi_head_backward(d_first, attn_cache, params)
    dx, ds1, db1 = layer_norm_backward(dn1, norm1_cache)
    grads = {"norm1_scale": ds1, "norm1_bias": db1, "norm2_scale": ds2, "norm2_bias": db2}
    return d_first + dx, grads | attn_grads | mlp_grads

def decoder_forward(ids, params, heads):
    x = embed(ids, params["tokens"], params["positions"])
    x, block_cache = block_forward(x, params, heads)
    x, norm_cache = layer_norm(x, params["norm_scale"], params["norm_bias"])
    logits = linear(x, params["readout_weight"], params["readout_bias"])
    return logits, (ids, block_cache, norm_cache, x)

def decoder_backward(dlogits, cache, params):
    ids, block_cache, norm_cache, readout_input = cache
    dx, dw, db = linear_backward(dlogits, readout_input, params["readout_weight"])
    dx, d_scale, d_bias = layer_norm_backward(dx, norm_cache)
    dx, grads = block_backward(dx, block_cache, params)
    d_tokens, d_positions = embed_backward(dx, ids, params["tokens"], params["positions"])
    return grads | {"tokens": d_tokens, "positions": d_positions, "norm_scale": d_scale,
                    "norm_bias": d_bias, "readout_weight": dw, "readout_bias": db}

def cross_entropy(logits, targets):
    rows = logits.reshape(-1, logits.shape[-1])
    selected = (np.arange(targets.size), targets.ravel())
    shifted = rows - rows.max(axis=-1, keepdims=True)
    exp = np.exp(shifted)
    totals = exp.sum(axis=-1, keepdims=True)
    loss = (np.log(totals[:, 0]) - shifted[selected]).mean()
    grad = exp / totals
    grad[selected] -= 1
    return float(loss), grad.reshape(logits.shape) / targets.size

def sample_next(logits, temperature, generator):
    if not temperature > 0:
        raise ValueError("temperature must be positive")
    shifted = logits - logits.max(axis=-1, keepdims=True)
    cumulative = np.cumsum(softmax(shifted / temperature), axis=-1)
    cumulative[:, -1] = 1
    return (generator.random((logits.shape[0], 1)) >= cumulative).sum(axis=-1, keepdims=True)

class AdamW:
    def __init__(self, params, lr=0.003, weight_decay=0.01, beta1=0.9, beta2=0.999, eps=1e-8):
        self.lr = lr
        self.weight_decay = weight_decay
        self.beta1 = beta1
        self.beta2 = beta2
        self.eps = eps
        self.step_count = 0
        self.first = {name: np.zeros_like(value) for name, value in params.items()}
        self.second = {name: np.zeros_like(value) for name, value in params.items()}

    def step(self, params, grads):
        self.step_count += 1
        for name, value in params.items():
            grad = grads[name]
            first, second = self.first[name], self.second[name]
            first *= self.beta1
            first += (1 - self.beta1) * grad
            second *= self.beta2
            second += (1 - self.beta2) * grad ** 2
            corrected_first = first / (1 - self.beta1 ** self.step_count)
            corrected_second = second / (1 - self.beta2 ** self.step_count)
            value *= 1 - self.lr * self.weight_decay
            value -= self.lr * corrected_first / (np.sqrt(corrected_second) + self.eps)

class Decoder:
    def __init__(self, vocab_size, seed=7, width=32, heads=4, dtype=np.float32):
        rng = np.random.default_rng(seed)
        self.heads = heads

        def weight(*shape):
            return rng.normal(0, 0.02, size=shape).astype(dtype)

        self.params = {"tokens": weight(vocab_size, width), "positions": weight(CONTEXT, width)}
        for name, fan_in, fan_out in (
            ("qkv", width, 3 * width), ("out", width, width),
            ("up", width, 4 * width), ("down", 4 * width, width),
            ("readout", width, vocab_size),
        ):
            self.params[f"{name}_weight"] = weight(fan_in, fan_out)
            self.params[f"{name}_bias"] = np.zeros(fan_out, dtype=dtype)
        for name in ("norm1", "norm2", "norm"):
            self.params[f"{name}_scale"] = np.ones(width, dtype=dtype)
            self.params[f"{name}_bias"] = np.zeros(width, dtype=dtype)

    def forward(self, ids):
        if ids.ndim != 2 or not 1 <= ids.shape[1] <= CONTEXT:
            raise ValueError("ids must have shape (batch, time), with time from 1 to 32")
        return decoder_forward(ids, self.params, self.heads)

    def __call__(self, ids):
        logits, _ = self.forward(ids)
        return logits

    def backward(self, dlogits, cache):
        return decoder_backward(dlogits, cache, self.params)


def generate(model, prompt, count, seed=7, temperature=1.0):
    generator = np.random.default_rng(seed)
    ids = prompt.copy()
    for _ in range(count):
        logits = model(ids[:, -CONTEXT:])[:, -1, :]
        ids = np.concatenate((ids, sample_next(logits, temperature, generator)), axis=1)
    return ids


def split_data(data):
    boundary = int(0.9 * len(data))
    return data[:boundary], data[boundary:]


def windows(data, starts):
    indices = starts[:, None] + np.arange(CONTEXT)
    return data[indices], data[indices + 1]


def fixed_loss(model, data, vocab_size):
    if len(data) <= CONTEXT:
        raise ValueError("evaluation needs at least 33 characters")
    x, y = windows(data, np.arange(0, len(data) - CONTEXT, CONTEXT))
    loss, _ = cross_entropy(model(x).reshape(*x.shape, vocab_size), y)
    return loss


def train(seed=7, steps=250):
    text = (Path(__file__).resolve().parents[1] / "text.txt").read_text(encoding="utf-8")
    chars = vocabulary(text)
    data, validation = split_data(np.array(encode(text, chars), dtype=np.int64))
    model = Decoder(len(chars), seed=seed)
    optimizer = AdamW(model.params)
    batches = np.random.default_rng(seed + 1000)
    evaluation_data = data[:16 * CONTEXT + 1]
    initial = fixed_loss(model, evaluation_data, len(chars))
    for _ in range(steps):
        starts = batches.integers(len(data) - CONTEXT, size=16)
        x, y = windows(data, starts)
        logits, cache = model.forward(x)
        _, dlogits = cross_entropy(logits, y)
        optimizer.step(model.params, model.backward(dlogits, cache))
    final = fixed_loss(model, evaluation_data, len(chars))
    val_loss = fixed_loss(model, validation, len(chars))
    return model, chars, initial, final, val_loss

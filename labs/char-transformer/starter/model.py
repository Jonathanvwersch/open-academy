"""Small CPU decoder. Implement the TODOs in work/model.py."""
from pathlib import Path

import numpy as np


CONTEXT = 32


def vocabulary(text):
    # Return a sorted list of unique characters.
    raise NotImplementedError("vocabulary")

def encode(text, chars):
    # Map each character to its index in chars. Unknown characters raise ValueError.
    raise NotImplementedError("encode")

def decode(ids, chars):
    # Join the characters selected by ids.
    raise NotImplementedError("decode")

def embed(ids, tokens, positions):
    # Add (B,T,C) token lookups and the first T rows of (context,C) positions.
    raise NotImplementedError("embed")

def embed_backward(dout, ids, tokens, positions):
    # Return (d_tokens, d_positions) with the original table shapes. Add repeated IDs.
    raise NotImplementedError("embed_backward")

def linear(x, weight, bias):
    # Project the last axis: (B,T,in) @ (in,out) + (out,).
    raise NotImplementedError("linear")

def linear_backward(dout, x, weight):
    # Return (dx, d_weight, d_bias). Reduce parameter gradients over batch and time.
    raise NotImplementedError("linear_backward")

def split_heads(x, heads):
    # Reshape (B,T,C) to (B,H,T,C/H), keeping feature slices contiguous within each head.
    raise NotImplementedError("split_heads")

def merge_heads(x):
    # Reverse split_heads, preserving time and feature order.
    raise NotImplementedError("merge_heads")

def softmax(x):
    # Normalize the last axis. Subtract the row maximum before exponentiating.
    raise NotImplementedError("softmax")

def attention(q, k, v):
    # Inputs have shape (B,H,T,D). Return (mixed values, causal weights).
    raise NotImplementedError("attention")

def attention_backward(dout, q, k, v, weights):
    # Return (dq, dk, dv). dout is the gradient of the mixed values.
    raise NotImplementedError("attention_backward")

def layer_norm(x, scale, bias):
    # Normalize each character's features with eps=1e-5. Return (output, cache).
    # Cache (normalized, inverse_std, scale), shaped (B,T,C), (B,T,1), (C,).
    raise NotImplementedError("layer_norm")

def layer_norm_backward(dout, cache):
    # Return (dx, d_scale, d_bias).
    raise NotImplementedError("layer_norm_backward")

def mlp(x, params):
    # Up projection, ReLU, then down projection. Return (output, cache).
    # Cache the input (B,T,C) and pre-ReLU values (B,T,4*C).
    raise NotImplementedError("mlp")

def mlp_backward(dout, cache, params):
    # Return (dx, grads) with gradients for the up/down weights and biases.
    raise NotImplementedError("mlp_backward")

def multi_head(x, params, heads):
    # Project to Q, K, V, run all heads, and project the joined output.
    # Return (output, cache). Cache x, q, k, v, weights, and joined values.
    raise NotImplementedError("multi_head")

def multi_head_backward(dout, cache, params):
    # Reverse the projections, head reshapes and attention. Return (dx, grads).
    raise NotImplementedError("multi_head_backward")

def block_forward(x, params, heads):
    # Pre-norm attention with a residual, then pre-norm MLP with a residual.
    # Return (output, cache), keeping the two norm caches, attention cache and MLP cache.
    raise NotImplementedError("block_forward")

def block_backward(dout, cache, params):
    # Return (dx, grads) for both norms, attention and MLP. Sum gradients at each residual.
    raise NotImplementedError("block_backward")

def decoder_forward(ids, params, heads):
    # Embed, run the block, apply the final norm, then project to vocabulary logits.
    # Return (logits, cache). Keep ids, the block and norm caches, and the readout input.
    raise NotImplementedError("decoder_forward")

def decoder_backward(dlogits, cache, params):
    # Return a dictionary with one gradient per parameter, including both embedding tables.
    raise NotImplementedError("decoder_backward")

def cross_entropy(logits, targets):
    # Return (mean loss, d_logits). logits are (B,T,V), targets are (B,T).
    # Use shifted logits to compute log probabilities, even for very unlikely targets.
    raise NotImplementedError("cross_entropy")

def sample_next(logits, temperature, generator):
    # Return one categorical ID per row as (B,1), using generator.random.
    # Reject nonpositive temperature and set each cumulative endpoint to exactly one.
    raise NotImplementedError("sample_next")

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
        # Advance the step once, then update each moment, correct its bias,
        # and apply decoupled weight decay and the adaptive step in place.
        raise NotImplementedError("AdamW.step")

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

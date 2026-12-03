import numpy as np


def decode_one(model, token, cache):
    start = 0 if cache is None else len(cache[0])
    x, q, k, v = model.project([token], start)
    if cache is not None:
        k = np.concatenate([cache[0], k])
        v = np.concatenate([cache[1], v])
    scores = q @ k.T / np.sqrt(q.shape[-1])
    weights = np.exp(scores - scores.max())
    hidden = x + (weights / weights.sum()) @ v
    return (hidden @ model.head)[0], (k, v)


def quantize(weight):
    scale = np.max(np.abs(weight), axis=0) / 127
    scale = np.where(scale == 0, 1.0, scale)
    return np.rint(weight / scale).clip(-127, 127).astype(np.int8), scale


def compile_chain(ops):
    gain, bias = 1.0, 0.0
    for op, value in ops:
        if op == "mul":
            gain *= value
            bias *= value
        elif op == "add":
            bias += value
        else:
            raise ValueError(op)
    return lambda xs: [gain * x + bias for x in xs]

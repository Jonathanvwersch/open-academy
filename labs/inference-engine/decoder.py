"""Supplied one-head causal character decoder and fixed CPU workload."""
from pathlib import Path

import numpy as np


def softmax(x):
    exp = np.exp(x - x.max(axis=-1, keepdims=True))
    return exp / exp.sum(axis=-1, keepdims=True)


class Decoder:
    def __init__(self, vocab_size, seed=17):
        rng = np.random.default_rng(seed)
        width = 16
        self.embeddings = rng.normal(size=(vocab_size, width))
        self.positions = rng.normal(scale=0.2, size=(64, width))
        self.projections = rng.normal(scale=width**-0.5, size=(width, 3 * width))
        self.head = rng.normal(scale=0.1, size=(width, vocab_size))

    def project(self, ids, start=0):
        x = self.embeddings[ids] + self.positions[start:start + len(ids)]
        q, k, v = np.split(x @ self.projections, 3, axis=-1)
        return x, q, k, v

    def hidden(self, ids):
        x, q, k, v = self.project(ids)
        scores = q @ k.T / np.sqrt(q.shape[-1])
        scores[np.triu_indices(len(ids), 1)] = -np.inf
        return x + softmax(scores) @ v

    def logits(self, ids):
        return self.hidden(ids) @ self.head


def workload():
    story = (Path(__file__).resolve().parents[1] / "char-transformer/text.txt").read_text()
    vocab = {ch: i for i, ch in enumerate(sorted(set(story)))}
    ids = np.array([vocab[ch] for ch in story])
    model = Decoder(len(vocab))
    # Fit the output head on earlier windows and reserve later positions for evaluation.
    xs = np.concatenate([model.hidden(ids[i:i+32]) for i in range(0, 1024, 32)])
    ys = ids[1:1025]
    for _ in range(50):
        residual = softmax(xs @ model.head)
        residual[np.arange(len(ys)), ys] -= 1
        model.head -= 0.5 * xs.T @ residual / len(ys)
    return model, ids[-257:]

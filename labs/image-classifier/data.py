import numpy as np


def data(seed=2026):
    """Independent balanced splits of noisy horizontal and vertical bars."""
    rng = np.random.default_rng(seed)
    splits = []
    for count in (96, 400, 400):
        y = (np.arange(count) % 2).astype(np.float32)
        x = rng.standard_normal((count, 1, 12, 12), dtype=np.float32) * 0.5
        positions = rng.integers(2, 9, size=count)
        for i, position in enumerate(positions):
            if y[i] == 0:
                x[i, 0, position:position + 2, 1:11] += 0.8
            else:
                x[i, 0, 1:11, position:position + 2] += 0.8
        for label in (0, 1):
            indices = rng.choice(np.arange(label, count, 2), size=count // 16, replace=False)
            y[indices] = 1 - y[indices]
        order = rng.permutation(count)
        splits.append((x[order], y[order]))
    return splits

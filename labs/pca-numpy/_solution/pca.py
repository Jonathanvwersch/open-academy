import numpy as np


def centre(X):
    mean = np.mean(X, axis=0)
    return X - mean, mean


def covariance(Xc):
    if len(Xc) < 2:
        raise ValueError("Sample covariance needs at least two rows.")
    return Xc.T @ Xc / (len(Xc) - 1)


def eigen_pca(C, k=None):
    d = C.shape[0]
    if k is None:
        k = d
    if not isinstance(k, (int, np.integer)) or not 0 <= k <= d:
        raise ValueError("k must be an integer between zero and the number of features.")

    remaining = np.array(C, dtype=float, copy=True)
    tolerance = 1e-12 * np.max(np.abs(remaining))
    rng = np.random.default_rng(0)
    values = np.empty(k)
    vectors = np.empty((d, k))
    for i in range(k):
        previous = vectors[:, :i]
        v = rng.standard_normal(d)
        v -= previous @ (previous.T @ v)
        v /= np.sqrt(np.sum(v * v))

        for _ in range(2000):
            w = remaining @ v
            w -= previous @ (previous.T @ w)
            length = np.sqrt(np.sum(w * w))
            if length <= tolerance or np.max(np.abs(w - (v @ w) * v)) <= tolerance:
                break
            v = w / length

        value = v @ remaining @ v
        values[i], vectors[:, i] = value, v
        remaining -= value * v[:, None] * v[None, :]

    order = np.argsort(values)[::-1]
    return values[order], vectors[:, order]


def svd_pca(Xc):
    values, V = eigen_pca(Xc.T @ Xc, k=min(Xc.shape))
    singular = np.sqrt(np.maximum(values, 0))
    return singular ** 2 / (len(Xc) - 1), V


def direction_agreement(V, W):
    return np.abs(np.sum(V * W, axis=0))


def project(Xc, V, k):
    if not isinstance(k, (int, np.integer)) or not 0 <= k <= V.shape[1]:
        raise ValueError("k must be an integer between zero and the number of directions.")
    return Xc @ V[:, :k]


def reconstruct(Z, V, mean):
    return Z @ V[:, :Z.shape[1]].T + mean


def reconstruction_error(X, reconstructed):
    return float(np.mean((X - reconstructed) ** 2))


def explained_variance(values):
    positive = np.maximum(values, 0)
    total = positive.sum()
    return positive / total if total > 0 else np.zeros_like(positive)

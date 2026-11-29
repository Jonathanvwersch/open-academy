import numpy as np


def conv_forward(x, kernel, bias, *, record_grads):
    n, channels, height, width = x.shape
    padded = np.pad(x, ((0, 0), (0, 0), (1, 1), (1, 1))).transpose(0, 2, 3, 1)
    patches = np.stack(
        [padded[:, r:r + height, c:c + width] for r in range(3) for c in range(3)],
        axis=-2,
    ).reshape(n * height * width, 9 * channels)
    weights = kernel.transpose(2, 3, 1, 0).reshape(9 * channels, len(bias))
    out = patches @ weights + bias
    cache = (x.shape, patches, weights) if record_grads else None
    return out.reshape(n, height, width, len(bias)).transpose(0, 3, 1, 2), cache


def conv_backward(dout, cache):
    (n, channels, height, width), patches, weights = cache
    grad = dout.transpose(0, 2, 3, 1).reshape(n * height * width, -1)
    dbias = grad.sum(axis=0)
    dkernel = (patches.T @ grad).reshape(3, 3, channels, -1).transpose(3, 2, 0, 1)
    dpatches = (grad @ weights.T).reshape(n, height, width, 9, channels)
    dx = np.zeros((n, height + 2, width + 2, channels), dtype=dpatches.dtype)
    for r in range(3):
        for c in range(3):
            dx[:, r:r + height, c:c + width] += dpatches[..., 3 * r + c, :]
    return dx[:, 1:-1, 1:-1].transpose(0, 3, 1, 2), dkernel, dbias


def pool_forward(x, *, record_grads):
    n, channels, height, width = x.shape
    windows = x.reshape(n, channels, height // 2, 2, width // 2, 2)
    windows = windows.transpose(0, 1, 2, 4, 3, 5).reshape(n, channels, height // 2, width // 2, 4)
    cache = (x.shape, windows.argmax(axis=-1)) if record_grads else None
    return windows.max(axis=-1), cache


def pool_backward(dout, cache):
    (n, channels, height, width), winners = cache
    windows = np.zeros((*dout.shape, 4), dtype=dout.dtype)
    np.put_along_axis(windows, winners[..., None], dout[..., None], axis=-1)
    return windows.reshape(n, channels, height // 2, width // 2, 2, 2).transpose(
        0, 1, 2, 4, 3, 5
    ).reshape(n, channels, height, width)


def binary_loss(logits, y):
    loss = np.mean(np.logaddexp(0, np.where(y == 1, -logits, logits)))
    prob = np.exp(-np.logaddexp(0, -logits))
    return loss, (prob - y) / len(y)


class CNN:
    def __init__(self, params, dropout_rng):
        self.params = params
        self.dropout = 0.25
        self.dropout_rng = dropout_rng

    def forward(self, x, *, training, record_grads):
        p = self.params
        conv, conv_cache = conv_forward(x, p["kernel"], p["conv_bias"], record_grads=record_grads)
        pooled, pool_cache = pool_forward(np.maximum(conv, 0), record_grads=record_grads)
        features = pooled.reshape(len(x), -1)
        mask = None
        if training and self.dropout > 0:
            mask = (self.dropout_rng.random(features.shape) >= self.dropout).astype(features.dtype)
            mask /= 1 - self.dropout
            features = features * mask
        logits = features @ p["dense"] + p["dense_bias"]
        cache = (conv_cache, conv > 0, pool_cache, pooled.shape, mask, features) if record_grads else None
        return logits, cache

    def backward(self, dlogits, cache):
        conv_cache, relu_mask, pool_cache, pooled_shape, mask, features = cache
        ddense = features.T @ dlogits
        dbias = dlogits.sum(axis=0)
        dfeatures = dlogits @ self.params["dense"].T
        if mask is not None:
            dfeatures *= mask
        dconv = pool_backward(dfeatures.reshape(pooled_shape), pool_cache) * relu_mask
        _, dkernel, dconv_bias = conv_backward(dconv, conv_cache)
        return dict(kernel=dkernel, conv_bias=dconv_bias, dense=ddense, dense_bias=dbias)


class Adam:
    def __init__(self, params, lr=0.01, weight_decay=0.0):
        self.params = params
        self.lr = lr
        self.weight_decay = weight_decay
        self.beta1, self.beta2, self.eps = 0.9, 0.999, 1e-8
        self.t = 0
        self.m = {name: np.zeros_like(param) for name, param in params.items()}
        self.v = {name: np.zeros_like(param) for name, param in params.items()}

    def step(self, grads):
        self.t += 1
        for name, param in self.params.items():
            g = grads[name] + self.weight_decay * param
            m, v = self.m[name], self.v[name]
            m[...] = self.beta1 * m + (1 - self.beta1) * g
            v[...] = self.beta2 * v + (1 - self.beta2) * g * g
            m_hat = m / (1 - self.beta1 ** self.t)
            v_hat = v / (1 - self.beta2 ** self.t)
            param -= self.lr * m_hat / (np.sqrt(v_hat) + self.eps)


def normalize(train, validation, test):
    mean = train.mean()
    std = max(float(np.sqrt(((train - mean) ** 2).mean())), 1e-6)
    return tuple((images - mean) / std for images in (train, validation, test))


def build_model(seed):
    init_rng, dropout_rng = [np.random.default_rng(s) for s in np.random.SeedSequence(seed).spawn(2)]
    params = dict(
        kernel=init_rng.standard_normal((8, 1, 3, 3), dtype=np.float32) * np.float32(np.sqrt(2 / 9)),
        conv_bias=np.zeros(8, dtype=np.float32),
        dense=init_rng.standard_normal((288, 1), dtype=np.float32) * np.float32(np.sqrt(1 / 288)),
        dense_bias=np.zeros(1, dtype=np.float32),
    )
    return CNN(params, dropout_rng)


def train_epoch(model, x, y, optimizer, batch_size, seed):
    order = np.random.default_rng(seed).permutation(len(x))
    for start in range(0, len(order), batch_size):
        indices = order[start:start + batch_size]
        logits, cache = model.forward(x[indices], training=True, record_grads=True)
        _, dlogits = binary_loss(logits[:, 0], y[indices])
        optimizer.step(model.backward(dlogits[:, None], cache))


def evaluate(model, x, y):
    loss_sum, correct = 0.0, 0
    for start in range(0, len(x), 32):
        batch_x, batch_y = x[start:start + 32], y[start:start + 32]
        logits, _ = model.forward(batch_x, training=False, record_grads=False)
        loss, _ = binary_loss(logits[:, 0], batch_y)
        loss_sum += loss * len(batch_x)
        correct += np.count_nonzero((logits[:, 0] >= 0) == batch_y)
    return float(loss_sum / len(x)), float(correct / len(x))


def choose_checkpoint(records):
    return min(range(len(records)), key=lambda i: records[i]["validation_loss"])

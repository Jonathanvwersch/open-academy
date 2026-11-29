import numpy as np


def conv_forward(x, kernel, bias, *, record_grads):
    """Same-size 3x3 convolution: return (output, cache or None)."""
    raise NotImplementedError("Implement conv_forward")


def conv_backward(dout, cache):
    """Return (dx, dkernel, dbias), using the cache made by conv_forward."""
    raise NotImplementedError("Implement conv_backward")


def pool_forward(x, *, record_grads):
    """2x2 stride-2 max pooling: return (output, cache or None)."""
    raise NotImplementedError("Implement pool_forward")


def pool_backward(dout, cache):
    """Return dx. Send each upstream gradient to its cached winner."""
    raise NotImplementedError("Implement pool_backward")


def binary_loss(logits, y):
    """Return mean BCE and its gradient with respect to the 1D logits."""
    raise NotImplementedError("Implement binary_loss")


class CNN:
    def __init__(self, params, dropout_rng):
        self.params = params
        self.dropout = 0.25
        self.dropout_rng = dropout_rng

    def forward(self, x, *, training, record_grads):
        """Return (logits shaped (N, 1), cache or None)."""
        raise NotImplementedError("Implement CNN.forward")

    def backward(self, dlogits, cache):
        """Return a dict of fresh gradients keyed like self.params."""
        raise NotImplementedError("Implement CNN.backward")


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
        """Update parameters in place using bias-corrected moments and coupled decay."""
        raise NotImplementedError("Implement Adam.step")


def normalize(train, validation, test):
    """Return three arrays scaled using the training mean and population std."""
    # TODO: Use one training mean and std for all three splits. Clamp std at 1e-6.
    raise NotImplementedError("Implement normalize")


def build_model(seed):
    init_rng, dropout_rng = [np.random.default_rng(s) for s in np.random.SeedSequence(seed).spawn(2)]
    # TODO: Initialize the parameter arrays described in README.md and return a CNN.
    raise NotImplementedError("Implement build_model")


def train_epoch(model, x, y, optimizer, batch_size, seed):
    order = np.random.default_rng(seed).permutation(len(x))
    for start in range(0, len(order), batch_size):
        indices = order[start:start + batch_size]
        # TODO: Run a training forward pass, compute the loss gradient, then
        # backpropagate and pass the fresh gradients to optimizer.step.
        raise NotImplementedError("Implement train_epoch")


def evaluate(model, x, y):
    # TODO: Fix the two forward flags. Evaluation should skip dropout and caches.
    loss_sum, correct = 0.0, 0
    for start in range(0, len(x), 32):
        batch_x, batch_y = x[start:start + 32], y[start:start + 32]
        logits, _ = model.forward(batch_x, training=True, record_grads=True)
        loss, _ = binary_loss(logits[:, 0], batch_y)
        loss_sum += loss * len(batch_x)
        correct += np.count_nonzero((logits[:, 0] >= 0) == batch_y)
    return float(loss_sum / len(x)), float(correct / len(x))


def choose_checkpoint(records):
    """Each record contains train_loss and validation_loss. Return an index."""
    # TODO: Return the index of the smallest validation_loss (first on ties).
    raise NotImplementedError("Implement choose_checkpoint")

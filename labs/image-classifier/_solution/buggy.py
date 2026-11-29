from pathlib import Path
import runpy

globals().update({
    key: value for key, value in runpy.run_path(
        str(Path(__file__).with_name("classifier.py"))
    ).items() if not key.startswith("__")
})


def evaluate(model, x, y):
    loss_sum, correct = 0.0, 0
    for start in range(0, len(x), 32):
        batch_x, batch_y = x[start:start + 32], y[start:start + 32]
        logits, _ = model.forward(batch_x, training=True, record_grads=True)
        loss, _ = binary_loss(logits[:, 0], batch_y)
        loss_sum += loss * len(batch_x)
        correct += np.count_nonzero((logits[:, 0] >= 0) == batch_y)
    return float(loss_sum / len(x)), float(correct / len(x))

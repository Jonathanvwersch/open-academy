"""Run from the root with the inference project dependencies installed."""
from pathlib import Path
import sys
import numpy as np

sys.path.insert(0, str(Path("labs/inference-engine").resolve()))
from decoder import Decoder, workload
from _solution.engine import quantize, decode_one, compile_chain

model, ids = workload()
before = Decoder(len(model.embeddings))
for name in ["embeddings", "positions", "projections"]:
    np.testing.assert_array_equal(getattr(model, name), getattr(before, name))
assert np.any(model.head != before.head)
packed, scales = quantize(np.array([[127., 0.], [3.1, 0.], [2.5, 0.], [3.5, 0.], [-3.5, 0.]]))
np.testing.assert_array_equal(scales, [1., 1.])
np.testing.assert_array_equal(packed[:, 0], [127, 3, 2, 4, -4])
cache = None
for stop in range(1, 65):
    logits, cache = decode_one(model, ids[stop-1], cache)
    x, q, k, v = model.project(ids[:stop])
    dots = [q[-1] @ key / np.sqrt(q.shape[1]) for key in k]
    weights = np.exp(dots - np.max(dots))
    reference = (x[-1] + np.average(v, axis=0, weights=weights)) @ model.head
    np.testing.assert_allclose(logits, reference, atol=1e-8)
    for cached, expected in zip(cache, (k, v), strict=True):
        np.testing.assert_allclose(cached, expected, atol=1e-8)
xs = np.arange(-16., 17.)
np.testing.assert_allclose(compile_chain([("mul", -0.125), ("add", 1.5)])(xs), 1.5 - xs/8)
print("Passed fitted-weight, quantization, 64 cache-prefix and 33 affine-input probes.")

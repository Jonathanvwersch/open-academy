import argparse
import importlib.util
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from statistics import median
from time import perf_counter

import numpy as np

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from decoder import Decoder, softmax, workload


def timed(call):
    call()
    samples = []
    for _ in range(5):
        start = perf_counter()
        call()
        samples.append(perf_counter() - start)
    return median(samples)


def check_cache(candidate, model, data):
    class IncrementalModel:
        head = model.head

        def project(self, ids, start=0):
            assert len(ids) == 1 and start == i, "Project only the new token at its position"
            return model.project(ids, start)

    incremental = IncrementalModel()
    cache = None
    for i, token in enumerate(data[:32]):
        logits, cache = candidate.decode_one(incremental, token, cache)
        x, q, k, v = model.project(data[:i+1])
        np.testing.assert_allclose(cache[0], k, atol=1e-8)
        np.testing.assert_allclose(cache[1], v, atol=1e-8)
        np.testing.assert_allclose(logits, model.logits(data[:i+1])[-1], atol=1e-8)
    return {}


def benchmark(candidate, model, data):
    # Teacher forcing supplies identical tokens to both implementations on every run.
    def cached(n):
        cache = None
        for token in data[:n]:
            _, cache = candidate.decode_one(model, token, cache)
        return cache

    def cached_decode():
        cache = initial
        for token in data[16:32]:
            _, cache = candidate.decode_one(model, token, cache)

    initial = cached(16)
    return {
        "full_ttft_ms": 1000 * timed(lambda: model.logits(data[:16])),
        "cached_ttft_ms": 1000 * timed(lambda: cached(16)),
        "full_decode_tokens_s": 16 / timed(lambda: [model.logits(data[:i+1])[-1] for i in range(16, 32)]),
        "cached_decode_tokens_s": 16 / timed(cached_decode),
    }


def check_quant(candidate, model, data):
    probe = np.array([[0., -12., 3.], [0., 6., -3.]])
    packed, scales = candidate.quantize(probe)
    assert packed.dtype == np.int8 and scales.shape == (3,)
    np.testing.assert_array_equal(packed, [[0, -127, 127], [0, 64, -127]])
    np.testing.assert_allclose(scales, [1., 12/127, 3/127])
    keys = ("projections", "head")
    copy = Decoder(len(model.embeddings))
    packed_bytes = 0
    for key in keys:
        packed, scales = candidate.quantize(getattr(model, key))
        assert packed.dtype == np.int8 and np.all(np.isfinite(scales))
        setattr(copy, key, packed * scales)
        packed_bytes += packed.nbytes + scales.nbytes

    def nll(net):
        losses = []
        for start in range(0, 256, 32):
            probs = softmax(net.logits(data[start:start+32]))
            losses.extend(-np.log(probs[np.arange(32), data[start+1:start+33]]))
        return np.mean(losses)

    delta = float(abs(nll(copy) - nll(model)))
    assert delta < 0.02, f"held-out NLL change {delta}"
    return {"abs_nll_change": delta, "packed_bytes": packed_bytes,
            "float_bytes": sum(getattr(model, k).nbytes for k in keys),
            "float_forward_ms": 1000 * timed(lambda: model.logits(data[:32])),
            "dequantized_forward_ms": 1000 * timed(lambda: copy.logits(data[:32]))}


def check_fusion(candidate, model, data):
    values = list(range(-1000, 1000))
    ops = [("add", 2), ("mul", -0.5), ("add", 3)] * 3
    def eager():
        out = values
        for op, scalar in ops:
            out = [x * scalar for x in out] if op == "mul" else [x + scalar for x in out]
        return out
    fused = candidate.compile_chain(ops)
    np.testing.assert_allclose(fused(values), eager())
    # An eager implementation returns the right values but performs every recorded operation.
    # Count arithmetic on an input object as it flows through the compiled kernel.
    class Scalar(float):
        operations = 0

        def __mul__(self, other):
            Scalar.operations += 1
            return Scalar(float(self) * other)

        __rmul__ = __mul__

        def __add__(self, other):
            Scalar.operations += 1
            return Scalar(float(self) + other)

        __radd__ = __add__

    probe = [Scalar(1), Scalar(2)]
    np.testing.assert_allclose(fused(probe), fused([1, 2]))
    assert Scalar.operations <= len(probe) * 2, "Fold the affine chain before applying it"

    np.testing.assert_allclose(candidate.compile_chain([])(values), values)
    return {"eager_ms": 1000 * timed(eager), "fused_ms": 1000 * timed(lambda: fused(values))}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--implementation", type=Path, default=ROOT / "work/engine.py")
    parser.add_argument("--output", type=Path, default=ROOT / "work/results.json")
    args = parser.parse_args()
    checks, metrics = [], {}
    try:
        spec = importlib.util.spec_from_file_location("candidate", args.implementation)
        candidate = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(candidate)
        model, data = workload()
        error = None
    except Exception as exc:
        error = exc
    for func in (check_cache, benchmark, check_quant, check_fusion):
        try:
            if error is not None:
                raise error
            metrics.update(func(candidate, model, data))
            passed, message = True, "Passed"
        except Exception as exc:
            passed, message = False, f"{type(exc).__name__}: {exc}"
        checks.append({"id": func.__name__, "passed": passed, "message": message})
    result = {"project": "inference-engine", "version": 1, "tests": checks, "metrics": metrics,
              "generated_at": datetime.now(timezone.utc).isoformat()}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2, allow_nan=False) + "\n")
    print(json.dumps(result, indent=2))
    return int(any(not c["passed"] for c in checks))


if __name__ == "__main__":
    raise SystemExit(main())

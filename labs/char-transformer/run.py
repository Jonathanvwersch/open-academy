import argparse
import importlib.util
import os
from pathlib import Path
import time

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description="Train on CPU and print a sample.")
    parser.add_argument("--implementation", type=Path, default=ROOT / "work" / "model.py")
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args()
    if args.seed < 0:
        parser.error("--seed must be a non-negative integer")
    os.environ.update(OPENBLAS_NUM_THREADS="1", MKL_NUM_THREADS="1", VECLIB_MAXIMUM_THREADS="1",
                      BLIS_NUM_THREADS="1")
    import numpy as np

    spec = importlib.util.spec_from_file_location("candidate", args.implementation.resolve())
    model = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(model)
    start = time.perf_counter()
    network, chars, initial, final, val_loss = model.train(seed=args.seed)
    print(f"Fixed-batch loss: {initial:.4f} -> {final:.4f}")
    print(f"Held-out validation loss: {val_loss:.4f}")
    print(f"Training seconds: {time.perf_counter() - start:.3f}")
    prompt = np.array([model.encode("the ", chars)], dtype=np.int64)
    ids = model.generate(network, prompt, 200, seed=args.seed, temperature=0.8)
    print(model.decode(ids[0].tolist(), chars))


if __name__ == "__main__":
    main()

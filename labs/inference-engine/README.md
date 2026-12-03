# Fast inference on CPU

The supplied causal decoder uses one attention head, learned positions and a fitted character prediction head. Run the setup commands on the project page and edit `work/engine.py`. Inspect `decoder.py` for the complete full-prefix baseline.

1. Implement incremental decode. For a fresh request start at position zero. Otherwise the number of cached rows is the next position. Call `model.project([token], start)`, append its key and value rows, then use the new query to attend to all cached rows. Scale scores by the square root of head width and subtract the maximum before exponentiating. Apply the residual and output head. Return a vocabulary-length vector and the new cache.
2. Run the verifier. It compares logits and cache rows at every position and measures time to first logits after a 16-token prompt and decode throughput for the next 16 supplied tokens. The same tokens and weights are used on every path. The timer reports medians after warmup. Explain one reason caching might be slower on a small CPU workload.
3. Implement per-column symmetric quantization. Divide each column's largest absolute value by 127, use scale one for an all-zero column, and round to the nearest even integer. Store signed bytes. The verifier dequantizes the projection and output matrices once and measures forward time and mean negative log-likelihood on held-out positions. This measures compressed storage and dequantized CPU inference. An integer kernel would be a separate experiment.
4. Treat a list of scalar additions and multiplications as a lazy graph. Fold it into one affine expression before visiting the input, then return a callable that traverses its values once. Compare its result and median runtime with the eager interpreter. The empty graph is the identity.

Upload `work/results.json` after all four checks pass. Timings depend on the machine. Correctness, cache growth and the held-out quality comparison determine success.

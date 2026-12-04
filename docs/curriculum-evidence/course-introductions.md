# Independent recheck of revised course introductions, 2026-12-04

| Occurrence | Reviewed wording and evidence |
|---|---|
| deep-learning.units[Neural networks].intro | A single affine decision boundary cannot separate XOR; chapter 6 §6.1 constructs a nonlinear solution. Backpropagation applies chained local derivatives to a network as in §6.5. Both topics and a from-scratch project are in this unit. [Goodfellow et al., ch. 6](https://www.deeplearningbook.org/contents/mlp.html) |
| llm-inference.description and units[Inference].intro | Pope et al. §2 pp. 2–3 explicitly model weight and KV traffic as potential costs; Kwon et al. §1 pp. 1–2 links KV memory capacity to maximum batch and throughput. The modal wording is accurate. The unit actually lists KV caching, quantization, speculative decoding, serving and ML compilers. [Pope et al.](https://arxiv.org/pdf/2211.05102) · [Kwon et al.](https://arxiv.org/pdf/2309.06180) |
| ml-foundations.units[ML fundamentals].intro | The housing example in linear-regression.knowledge_points computes area/bedroom/bias price predictions, e.g. 3×90+10×4+50=360 thousand pounds. The prior supervised-learning example distinguishes features and known price targets. The NumPy lab assesses analogous fitting on a synthetic dataset. The course intro reads as the motivating example; no real property sales records are promised by the lab itself. |

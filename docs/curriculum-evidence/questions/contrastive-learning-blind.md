# Independent answers for contrastive-learning

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `cl-pairs-basics` — a. Two augmentations from same source.
- `clp-pairs-self-explain` — a. Six views minus anchor and its positive = four.
- `clp-negatives-template` — 80=2×41−2.
- `clp-self-supervised` — a. Source identity supplies supervision for view matching.
- `clp-big-batch` — 1998=2(1000−1).
- `clp-colour-shortcut` — a. Shared scene colors can provide an easy low-level cue.
- `clp-autoencoder-target` — a. Reconstruct pixels vs discriminate corresponding augmentations.
- `clp-partner-code` — B1 since partner(3)=2.
- `clp-audio-pairs` — a. Sample distinct clips of the same recording for positives; different recordings for negatives.
- `cl-similarity-basics` — a. Scaling both magnitude and denominator cancels, so vector length cannot increase cosine.
- `cls-sim-self-explain` — a. 8/(2×5)=.8.
- `cls-scaled-score` — 3=.6/.2.
- `cls-cosine-template` — .71=17/sqrt(17×34) rounded.
- `cls-longer-vector` — a. Dot scales ×2; cosine invariant at .8.
- `cls-temperature-gap` — 4=(.9−.5)/.1.
- `cls-cosine-code` — 0.8=4/5.
- `cls-search-transfer` — a. Cosines A≈.707, B≈.949, C=0.
- `cl-loss-basics` — a. Positive partner probability.
- `clo-loss-self-explain` — a. Self cosine 1 is maximal and would compete with true partner.
- `clo-loss-template` — .24≈log(1+exp(−2.6)+exp(−1.6)).
- `clo-gradient` — −.3=.7−1.
- `clo-temperature-effect` — a. Positive has strictly maximal score. Lower temperature sharpens distribution toward that maximum.
- `clo-loss-code` — 0.86≈log(2+exp(−1)).
- `clo-self-in-denominator` — Line 4 a. Skip k=i, retain k=j, so positive competes with all other views except self.
- `cl-clip-basics` — a. Match the image to paired text and vice versa using other batch pairs as negatives.
- `clc-clip-self-explain` — a. Temperature .05 expands .10 gap to 2 logits.
- `clc-pairings-template` — 182=14×13.
- `clc-zero-shot-pick` — a. Compare image encoder vector with the three encoded label prompts and choose largest cosine.
- `clc-symmetric` — a. Each caption selects its own image from column.
- `clc-diagonal-code` — a. True label i for row i; take negative log of probs[i][i].
- `clc-ambiguous-label` — a. Add disambiguating pet context.
- `cl-review-negatives-list` — 6=8−2.
- `cl-review-retrieval` — a. Other N−1 titles.
- `clr-pairs-say` — Augment each photo independently twice. The two views from the same source are positive; for each anchor use views from other batch photos as negatives.
- `clr-pairs-contrast` — a. B1 and B2 are distinct views of same source.
- `clr-pairs-formula` — 2*N-2.
- `clr-sim-say` — Encode and project each view, take cosine of projected vectors, and divide by positive temperature for logits.
- `clr-sim-contrast` — a. Encoder representation h.
- `clr-sim-formula` — d/(m*n*t).
- `clr-loss-say` — Compute negative log softmax probability of the matching view among all nonself views, using cosine scores divided by temperature.
- `clr-loss-contrast` — a. Include positive and negatives but omit anchor.
- `clr-loss-formula` — -log(exp(a)/(exp(a)+exp(b)+exp(c))).
- `clr-clip-say` — Encode image and one text prompt per candidate label; choose largest cosine similarity with image among those prompts.
- `clr-clip-contrast` — a. Diagonal entries.
- `clr-clip-formula` — N*(N-1).
- `cl-explain-contrastive` — Generate two augmented views per product photo, sharing encoder/projector; use the other view from the same photo as positive and both views of other N−1 photos as negatives. Minimize negative log of the positive's softmax probability over nonself temperature-scaled cosine scores. Color jitter makes shared color a less reliable shortcut, encouraging cues that survive both augmentations. Use encoder representation afterward.

This record covers 46 exercises. A separate reviewer handles `clo-equal-negatives`, `clo-sentence-pairs`, `clc-zero-shot-prob` and `clc-row-loss` because their answer fields had already been seen by this reviewer.

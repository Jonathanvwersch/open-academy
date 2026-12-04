# Independent answers for feature-engineering

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `fe-scale-basics` — b. It is the signed distance from the training mean measured in standard deviations.
- `fe-scale-explain-example` — c. Subtraction centers; division turns that difference into spread units.
- `fe-scale-new-count` — 10. (58−18)/4.
- `fe-scale-read-python` — −2. (16−28)/6.
- `fe-scale-batch-trap` — a. Both stored training statistics must be reused at inference.
- `fe-scale-weight-update` — 1.6. z=2, slope 2×1×2=4 and 2−0.1×4=1.6.
- `fe-label-basics` — b. One column per language and exactly one activated column.
- `fe-label-explain-example` — c. Only French has indicator 1, all other weights multiply zero.
- `fe-label-read-python` — [1, 0, 0]. Only the first group matches text.
- `fe-label-code-trap` — a. Each code increase of one adds exactly one feature weight.
- `fe-label-predict` — 19. Swedish activates the weight 7 and bias adds 12.
- `fe-label-change-reference` — 6. Dutch prediction is 11 so Polish's 17 needs a weight of 6.
- `fe-poly-basics` — c. A square adds nonzero second differences when its coefficient is nonzero.
- `fe-poly-explain-example` — a. (x+1)m−xm=m.
- `fe-poly-predict` — 35. 3+2×16.
- `fe-poly-read-python` — 33. 5+16+12.
- `fe-poly-interaction-trap` — b. The input/output product adds a marginal output-word effect proportional to input length.
- `fe-poly-effect` — 14. Per extra input word the main effect adds 2 and the interaction adds 3×4.
- `fe-scale-meaning-review` — c. Its word count is two training standard deviations below the mean.
- `fe-label-bias-review` — b. Set the new bias to the old dropped-group prediction and shift other coefficients.
- `fe-scale-rows-review` — 0.5. Mean 80, population spread 20, so (90−80)/20.
- `fe-poly-square-review` — 47. 5+2×3+4×9.
- `fe-scale-constant-review` — a. Its spread is zero and its constant contribution can be absorbed into the learned intercept.
- `fe-poly-range-review` — b. Compare prediction errors on a common held-out long-question set with known outcomes.
- `fe-scale-recall-definition` — Subtract the feature's training mean then divide by its positive training standard deviation.
- `fe-scale-recall-contrast` — c. Standardization centers at the mean and scales by the training spread.
- `fe-scale-recall-formula` — (x-m)/s.
- `fe-label-recall-definition` — Assign one indicator column to each category. In a single-category row write one in its matching position and zero everywhere else.
- `fe-label-recall-contrast` — a. One-hot lets categories have arbitrary contributions without an ordering; the quadratic code can interpolate three values too but explicitly imposes a numeric encoding.
- `fe-label-recall-encoding` — b. Its indicator equals one, so the text weight is added to the bias.
- `fe-poly-recall-definition` — Multiply input values together, including repeated factors for powers. Fit a weighted sum of the derived features plus an intercept.
- `fe-poly-recall-contrast` — c. Multiply the word and earlier-message counts so the marginal word effect varies with conversation length.
- `fe-poly-recall-formula` — b+w*x*u.
- `fe-explain-transformations` — Use (count−training mean)/training standard deviation. Supply one indicator column per language with only the matching one active. Add squared word count as another feature with its own weight to allow curvature.
- `feature-engineering-review-category-scale` — a. A separate indicator for each color supplies unrelated color adjustments.

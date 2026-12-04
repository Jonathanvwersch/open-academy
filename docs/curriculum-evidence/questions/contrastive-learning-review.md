# Answer-field review for contrastive-learning

The field paths below are relative to each exercise ID in `content/exercises/contrastive-learning.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](contrastive-learning-blind.md).

- `cl-pairs-basics` · `options[a,b,c], solution` — Augmentations of one source define a positive pair; human-labelled classmates and reconstructions use different supervision.
- `clp-pairs-self-explain` · `options[a,b,c], solution` — Six views include the anchor and its partner, leaving B1,B2,C1,C2 as four negatives.
- `clp-negatives-template` · `params, answer_expr, tolerance, common_wrong, solution` — 2(N−1)=80 for N=41. The wrong expressions either include the positive or drop one view of each other image.
- `clp-self-supervised` · `options[a,b,c], solution` — Same-image crop labels derive from provenance, whereas volunteers and spam flags supply external labels.
- `clp-big-batch` · `answer, tolerance, common_wrong, solution` — Two views for each of 999 other sources yield 1998. Removing just the anchor gives 1999 and counting all views gives 2000.
- `clp-colour-shortcut` · `options[a,b,c], solution` — Colour distributions can identify related crops; weakened claims that jitter eliminates every shortcut and forces shape learning. The authors compare crop histograms and report improved evaluation with distortion. [Chen et al., §3 and Fig. 6](https://proceedings.mlr.press/v119/chen20j/chen20j.pdf)
- `clp-autoencoder-target` · `options[a,b,c], solution` — The autoencoder compares pixels; the specified SimCLR objective compares augmented-view identities. Scoped c feedback to that objective because combining contrastive and reconstruction losses is possible.
- `clp-partner-code` · `accept, solution` — partner(3) returns 2, selecting the string B1; Python print emits its contents without quotation marks.
- `clp-audio-pairs` · `options[a,b,c], solution` — Two excerpts of the same recording capture the required across-excerpt invariance. Duplicate clips do not train that distinction and genre tags were unavailable.
- `cl-similarity-basics` · `options[a,b,c], solution` — For positive scaling, normalized dot product cancels magnitudes. Antiparallel nonzero vectors score −1 and dimensions must match.
- `cls-sim-self-explain` · `options[a,b,c], solution` — Dot 8, norm product 2×5 give .8. Temperature is not in the cosine definition and 4/2 is outside its range.
- `cls-scaled-score` · `answer, tolerance, common_wrong, solution` — Cosine .6 divided by .2 yields 3 rather than multiplying to obtain .12.
- `cls-cosine-template` · `params, answer_expr, tolerance, common_wrong, solution` — At seed 17/sqrt(17×34)=.7071068→.71. All component ranges are positive, avoiding zero norm, and the specified tolerance accepts two decimals.
- `cls-longer-vector` · `options[a,b,c], solution` — Scaling one vector by 2 multiplies both dot and norm by 2; 4/5=8/10=.8.
- `cls-temperature-gap` · `answer, tolerance, common_wrong, solution` — Logit gap (.9−.5)/.1=4, distinct from raw gap or multiplication by temperature.
- `cls-cosine-code` · `accept, solution` — Python round of dot 4 over product of norms 5 to two places prints 0.8; both accepted numeric strings represent it.
- `cls-search-transfer` · `options[a,b,c], solution` — B wins at 3/sqrt(10) vs A at 1/sqrt(2) and C=0. A has only the largest raw dot.
- `cl-loss-basics` · `options[a,b,c], solution` — For each anchor the other augmentation supplies the true class; minimize negative log of its normalized probability.
- `clo-loss-self-explain` · `options[a,b,c], solution` — Self cosine 1 is maximal for nonzero vectors, giving a competing softmax term at least as large as the positive. Removing only self avoids that bound.
- `clo-loss-template` · `params, answer_expr, tolerance, common_wrong, solution` — Seed logits 1.6,−1,0 give log(1+exp(−2.6)+exp(−1.6))=.243863→.24. Omitting temperature or returning a probability calculates distinct quantities.
- `clo-gradient` · `answer, tolerance, common_wrong, solution` — Derivative of −a+logsumexp(scores) w.r.t. positive a is p−1=.7−1=−.3, so descent on that independent logit increases it.
- `clo-temperature-effect` · `options[a,b,c], solution` — Strictly positive score gaps divided by smaller positive temperature grow; all relative negative terms shrink so p_pos rises and −log p_pos falls.
- `clo-loss-code` · `accept, solution` — Logits 1,1,0 give log(2+exp(−1))=.861995→.86, matching printed output.
- `clo-self-in-denominator` · `fix_options, solution` — buggy_line=4 includes self. Filtering k!=i retains the positive and both numerator and denominator temperature scaling. The redundant self competitor bounds loss below by ln 2.
- `cl-clip-basics` · `options[a,b,c], solution` — Each row compares the image against correct and competing captions; the original CLIP loss also contrasts each column. Neither token generation nor pixel decoding is its pretraining target.
- `clc-clip-self-explain` · `options[a,b,c], solution` — Logits (6,4,2) yield p_dog=1/(1+exp(−2)+exp(−4))≈.867. The gap grows without changing sign or using corpus counts.
- `clc-pairings-template` · `params, answer_expr, tolerance, common_wrong, solution` — N(N−1)=14×13=182; N² includes diagonal and N−1 counts only one row.
- `clc-zero-shot-pick` · `options[a,b,c], solution` — Encode class prompts and compare their normalized text embeddings to the image; the shop has no labelled product images for either alternative.
- `clc-symmetric` · `options[a,b,c], solution` — A column fixes the caption and varies images. Its correct row is the matching image, reversing the row-wise retrieval direction.
- `clc-diagonal-code` · `options[a,b,c], solution` — Row i's true class is i, giving −log(probs[i][i]) even when a wrong caption has a larger probability.
- `clc-ambiguous-label` · `options[a,b,c], solution` — Positive temperature rescales without reordering; adding pet context distinguishes the intended sense. The original authors give both boxer and this prompt template. [Radford et al., §3.1.4](https://arxiv.org/pdf/2103.00020)
- `cl-review-negatives-list` · `accept, solution` — Indices 4,5 excluded from eight items leave six negatives as printed.
- `cl-review-retrieval` · `options[a,b,c], solution` — With a photo fixed there are N−1 off-diagonal titles, irrespective of which might also be semantically relevant. No extra labels are required.
- `clr-pairs-say` · `rubric[point0,point1], exemplar, solution` — For each source two augmentations produce a positive; each other source supplies two negative candidate views.
- `clr-pairs-contrast` · `options[a,b,c], solution` — Distinct augmentations B1,B2 satisfy the relation. A1,B1 differ in source and C1,C1 is excluded self.
- `clr-pairs-formula` · `answer, variables, solution` — 2N−2 agrees with 2(N−1), including the empty negative set when N=1.
- `clr-sim-say` · `rubric[point0,point1], exemplar, solution` — The two rubric components specify cosine in projection space then temperature scaling, matching the SimCLR logit.
- `clr-sim-contrast` · `options[a,b,c], solution` — Original SimCLR uses encoder representation h downstream and discards the learned head that produced contrastive z. [Chen et al., §2.1 and §4.2](https://proceedings.mlr.press/v119/chen20j/chen20j.pdf)
- `clr-sim-formula` · `answer, variables, solution` — d/(mn) is cosine; dividing by t gives d/(mnt). Ranges keep norms and t positive and allow |d|≤mn.
- `clr-loss-say` · `rubric[point0,point1], exemplar, solution` — Negative log softmax across all views other than the anchor, using positive as target, matches both required components.
- `clr-loss-contrast` · `options[a,b,c], solution` — Denominator includes the positive plus all negatives. Leaving out the positive would invalidate the probability normalization.
- `clr-loss-formula` · `answer, variables, solution` — For three supplied logits, −log(exp(a)/(exp(a)+exp(b)+exp(c))) is the cross-entropy with a as positive.
- `clr-clip-say` · `rubric[point0,point1], exemplar, solution` — Class prompts furnish candidate text embeddings and highest cosine to the encoded image determines the predicted label.
- `clr-clip-contrast` · `options[a,b,c], solution` — The pairing, not a threshold, identifies diagonal cells (i,i). The whole first row contains mismatches.
- `clr-clip-formula` · `answer, variables, solution` — The square grid has N² entries, exactly N true matches; the remaining N(N−1) are negatives including zero at N=1.
- `cl-explain-contrastive` · `rubric[pairs,loss,no-labels,colour], exemplar, solution` — Rubric checks positive/negative construction, source-derived supervision, relative scores and colour shortcut. Removed repeated negatives wording while retaining all other-photo views. Exemplar counts 2(N−1), excludes anchor and explains jitter.

This record covers 46 exercises. A separate reviewer handles `clo-equal-negatives`, `clo-sentence-pairs`, `clc-zero-shot-prob` and `clc-row-loss` because their answer fields had already been seen by this reviewer.

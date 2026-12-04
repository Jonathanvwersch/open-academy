# Answer-field review for images-as-tensors

The field paths below are relative to each exercise ID in `content/exercises/images-as-tensors.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](images-as-tensors-blind.md).

- `iat-grid-basics` · `options[a,b,c], solution` — Single grayscale value distinguishes one measurement per pixel from RGB triples or a row summary.
- `iat-grid-self-explain` · `options[a,b,c], solution` — Using zero-indexed row then column, (1,3) means second row fourth entry, matching the worked grid.
- `iat-pixel-count` · `params, answer_expr, tolerance, solution` — Height times width counts all pixels once. Seed 13×3=39.
- `iat-grid-index` · `options[a,b,c], solution` — Top-left coordinates are both zero; (0,1) and (1,1) select different pixels.
- `iat-grid-size` · `options[a,b,c], solution` — Height first yields (600,800). An RGB axis would add a dimension absent from this 2D grayscale array.
- `iat-grid-bytes` · `params, answer_expr, tolerance, solution` — A uint8 scalar takes one byte, so the pixel payload spans exactly hw bytes, 68 at seed.
- `iat-depth-grid` · `options[a,b,c], solution` — Twelve rows and twenty columns give (12,20). A single scalar per cell requires no RGB axis.
- `iat-layout-basics` · `options[a,b,c], solution` — CHW is channel, height, width. The letters designate axes in order.
- `iat-layout-self-explain` · `options[a,b,c], solution` — Selecting the first component of each triple yields [[10,40],[70,100]]. Consecutive flat entries would instead mix red, green and blue.
- `iat-values-count` · `params, answer_expr, tolerance, solution` — Each location has three components, so 3hw=66 at seed.
- `iat-chw-height` · `params, answer_expr, tolerance, solution` — Permutation (2,0,1) maps (14,21,3) to (3,14,21); the middle size is 14.
- `iat-reshape-trap` · `options[a,b,c], solution` — Default row-major reshape regroups the interleaved RGB sequence. An axis permutation is needed to gather a plane.
- `iat-batch-count` · `params, answer_expr, tolerance, solution` — NCHW scalar count is 3nhw, giving 324 for 6×3×2×9.
- `iat-depth-layout` · `options[a,b,c], solution` — Moving the last singleton first gives (1,6,9); no channels are created and the spatial axes retain order.
- `iat-scale-basics` · `options[a,b,c], solution` — A floating quotient maps 0→0 and 255→1. Subtraction gives a nonpositive interval, and an axis move leaves values intact.
- `iat-scale-self-explain` · `options[a,b,c], solution` — Blue's rescaled .2 equals its channel mean .2, so dividing the zero difference by .1 yields zero.
- `iat-rescale-value` · `params, answer_expr, tolerance, solution` — 51k/255=k/5 gives .6 from raw 153; endpoints k=0,5 map to 0 and 1.
- `iat-standard-value` · `params, answer_expr, tolerance, solution` — Seed (.6−.5)/.25=.4. Values q/10 span 0 to 1 and the fixed SD is positive.
- `iat-pretrained` · `options[a,b,c], solution` — Already rescaled input needs one fixed-statistic standardization, not a second division by 255 or new-image statistics.
- `iat-robot-scale` · `params, answer_expr, tolerance, solution` — (.6−.4)/.2=1; the generated expression uses the same supplied channel and scale.
- `iat-explain-pipeline` · `rubric[axes,batch,reshape], exemplar, solution` — out[c,h,w]=in[h,w,c], then prepend size 1. Exemplar, solution and rubric give both shapes and explain interleaved flat regrouping.
- `iat-recall-grid-say` · `rubric[point0,point1], exemplar` — Two rubric items require pixel brightness and ordered axes, height=row count, width=column count.
- `iat-recall-grid-contrast` · `options[a,b,c], solution` — Array shape lists rows then columns regardless of dimension ordering conventions in a photo viewer.
- `iat-recall-grid-formula` · `answer, variables, solution` — For H rows of W pixels the product HW counts locations once over positive sampled dimensions.
- `iat-recall-layout-say` · `rubric[point0,point1], exemplar` — Both layouts preserve the value associated with a channel at a fixed spatial position when axes are permuted.
- `iat-recall-layout-contrast` · `options[a,b,c], solution` — Full reversal gives CWH, while moving only the last axis first gives CHW; a reshape lacks the required coordinate remapping.
- `iat-recall-layout-formula` · `accept, regex, solution` — The accepted tuple, list, comma-separated and space-separated responses all encode indices 2,0,1; the regex requires paired tuple/list delimiters.
- `iat-recall-normalize-say` · `rubric[point0,point1], exemplar` — Rubric distinguishes floating rescaling by 255 and channel-specific centering/division by positive channel SD.
- `iat-recall-normalize-contrast` · `options[a,b,c], solution` — The matching channel’s mean and SD define standardization. Division by 255 rescales and moving axes changes layout.
- `iat-recall-normalize-formula` · `answer, variables, solution` — (x−m_c)/s_c is defined for the positive supplied SD ranges and uses the stated rescaled input.
- `iat-grid-row-from-index` · `answer, tolerance, solution` — Row 1 column 0 is the first entry of the bottom row, exactly 101.
- `iat-rgba-channel-axis` · `answer, tolerance, solution` — Three planes precede alpha, each holding 6×9 entries; hence 162 preceding scalars.
- `iat-batch-pixels-from-shape` · `answer, tolerance, solution` — Count pixel positions without channels: 5×2×7−4×2×8=6.
- `iat-blue-plane-read` · `answer, tolerance, solution` — Blue plane entries at (1,0),(0,1) are 55,42 so their ordered difference is 13.
- `iat-standardise-from-uint8` · `answer, tolerance, solution` — Green maps to .8; subtracting .7 then dividing by .25 gives .4 within numeric tolerance.

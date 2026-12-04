# Answer-field review for autoencoders

The field paths below are relative to each exercise ID in `content/exercises/autoencoders.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](autoencoders-blind.md).

- `ae-encode-decode-basics` · `options[a,b,c], solution` — Undercomplete encoder has k<n; decoding and classification describe distinct computations.
- `aep-encode-self-explain` · `options[a,b,c], solution` — (.5,.5,0,0) uses both .8 inputs to give .8. The identical inputs disguise the difference between copying and averaging, which the known weights resolve.
- `aep-flatten-order` · `options[a,b,c], solution` — Row traversal visits .1,.2 then .3,.4; column-major and bottom-first alternatives give different sequences.
- `aep-encode-template` · `params, answer_expr, tolerance, common_wrong, solution` — Equal .5 weights let opposite .01 offsets cancel; (p+q)/20 gives .35 at seed, while sum without averaging is .7.
- `aep-decode-value` · `answer, tolerance, common_wrong, solution` — Decoder third row multiplies .2 by .5 then adds .8 to yield .9. The alternatives omit or misweight the first coordinate.
- `aep-decoder-shape` · `options[a,b,c], solution` — Six rebuilt coordinates need six rows, each of width three for its latent input.
- `aep-column-stripes` · `options[a,b,c], solution` — The left column occupies flattened entries 1 and 3 (one-based); equal half weights recover their common brightness, whereas the row average mixes columns.
- `ae-reconstruction-basics` · `options[a,b,c], solution` — Reconstruction target is the same input; a label or the latent itself would target a different task.
- `aep-recon-self-explain` · `options[a,b,c], solution` — Signed misses sum to zero, but squared misses sum to .08. Squaring .2 gives .04 and retains the penalty.
- `aep-no-labels` · `options[a,b,c], solution` — Unlabelled images furnish both input and reconstruction target without generated class labels.
- `aep-error-template` · `params, answer_expr, tolerance, common_wrong, solution` — Two nonzero errors have opposite signs and magnitude (a−b)/20. Squaring then summing gives (a−b)²/200, seed .245.
- `aep-flat-grey-error` · `answer, tolerance, common_wrong, solution` — Four equal squared residuals .16 sum to .64. Signed sum zero and two-term .32 omit the objective's contributions.
- `aep-wide-latent` · `options[a,b,c], solution` — 4/4=1 is no reduction in number of scalars, even with a zero reconstruction error.
- `aep-vertical-stripes` · `answer, tolerance, common_wrong, solution` — Each row reconstructs to .5, so all four errors have magnitude .3 and SSE .36.
- `aep-robot-unusual` · `options[a,b,c], solution` — High error is evidence of poor reconstruction, consistent with an unusual input. It does not measure photo clarity or increase code dimension.
- `ae-sizes-basics` · `options[a,b,c], solution` — n/k counts scalars per latent scalar. Qualified b feedback's parameter formula as architecture-dependent; it had generalized a dense-layer count to arbitrary models.
- `aep-sizes-self-explain` · `options[a,b,c], solution` — Both dense layers have 25,088 weights. Bias counts 784 and 32 differ by 752. Revised c feedback to explain this without implying shared weights cannot memorize images.
- `aep-flat-length-template` · `params, answer_expr, tolerance, common_wrong, solution` — Flattening preserves all hw grayscale entries; 28×8=224.
- `aep-ratio-template` · `params, answer_expr, tolerance, common_wrong, solution` — RGB input length 3s² yields 3s²/k=108 at seed; forgetting channels divides answer by three.
- `aep-encoder-params-template` · `params, answer_expr, tolerance, common_wrong, solution` — k independent output biases add to nk weights: 150×4+4=604 rather than 600 or 750.
- `aep-batch-latent-shape` · `options[a,b,c], solution` — Sixteen row vectors of length 32 give (16,32); 784 is original input dimension.
- `aep-params-vs-pixels` · `answer, tolerance, common_wrong, solution` — Store 50,992 parameters once plus 1000 length-32 codes: 82,992. Multiplying parameter count by image count or omitting the network misstates storage.
- `aep-robot-camera-ratio` · `answer, tolerance, common_wrong, solution` — 96×96×3/64=432. Repaired 4.5 feedback: 288 counts one row across its channels, not the image side.
- `ae-latent-space-basics` · `options[a,b,c], solution` — The two coordinates of the encoded sample are a point; weights specify the mapping and decoder outputs are in pixel space.
- `aep-space-self-explain` · `options[a,b,c], solution` — Euclidean distance of (−.3,.4) is .5. Absolute sum .7 and squared distance .25 are distinct.
- `aep-distance-template` · `params, answer_expr, tolerance, common_wrong, solution` — For positive m the (3m/10,4m/10) difference gives m/2. Using axis distance gives .7m.
- `aep-closest-image` · `options[a,b,c], solution` — Squared distances .05, .09, .13 sort P before Q before R; square root preserves that order.
- `aep-world-model-why` · `options[a,b,c], solution` — 64×64×3=12,288 outputs vs 256 latent scalars. A decoder can reconstruct approximately, with no guarantee of retaining every detail.
- `aep-latent-meaning` · `options[a,b,c], solution` — Inverse mapping a=(z1+z2)/2,b=(z1−z2)/2 recovers both rows. Tightened b feedback to require equal reconstruction quality for equal loss.
- `aep-small-detail` · `options[a,b,c], solution` — Pixelwise SSE allows the many background pixels to outweigh a small number of icon errors. Ignoring the icon is a possible tradeoff, not a requirement.
- `aep-sum-difference` · `answer, tolerance, common_wrong, solution` — Adding z entries yields 2a=1.6, hence .8. Subtracting instead gives bottom-row brightness .2 after halving.
- `ae-explain-latent` · `rubric[mechanism,training,sizes,bottleneck], exemplar, solution` — Encoder/decoder reconstruction with self-target supplies training signal, while 12,288/256=48 and the dimensional bottleneck encourages useful common structure. All rubric fields align.
- `ae-recall-encode-say` · `rubric[point0,point1], exemplar` — Undercomplete encoding reduces dimension and decoding maps to the original input dimension. Exact reconstruction need not hold.
- `ae-recall-encode-contrast` · `options[a,b,c], solution` — The latent produced from this sample supplies the decoder input. Parameters are shared, and raw input was consumed by the encoder.
- `ae-recall-encode-formula` · `accept, regex, solution` — z, encoded representation, and encoder output describe the same input to Wd; b_d is an additive parameter and is distinct.
- `ae-recall-error-say` · `rubric[point0,point1], exemplar` — Square corresponding reconstructed-minus-original differences and sum them; each image supplies its target.
- `ae-recall-error-contrast` · `options[a,b,c], solution` — k<n prevents separate passthrough entries for all pixels. Full-size decoder outputs and absence of external labels don't impose a bottleneck.
- `ae-recall-error-formula` · `answer, variables, solution` — The SSE is the sum of two coordinatewise squared errors over all input/reconstruction samples, without averaging.
- `ae-recall-sizes-say` · `rubric[point0,point1], exemplar` — Scalar-length ratio n/k and network weights stored once are distinct quantities requested by the two criteria.
- `ae-recall-sizes-contrast` · `options[a,b,c], solution` — One code per image while parameters are shared and originals are the uncompressed data.
- `ae-recall-sizes-formula` · `answer, variables, solution` — n/k uses positive latent sizes throughout the sampled set.
- `ae-recall-latent-say` · `rubric[point0,point1], exemplar` — In this particular coordinate system, a point contains one brightness per row; Euclidean proximity thus bounds each corresponding brightness difference.
- `ae-recall-latent-contrast` · `options[a,b,c], solution` — Invertible changes of latent coordinates preserve reconstruction through the inverse decoder; equal training quality does not require matching coordinates.
- `ae-recall-latent-formula` · `answer, variables, solution` — sqrt((a−c)²+(b−d)²) gives Euclidean distance between the two vectors, including coincident points.

Independent correction checks. A dense encoder mapping n values to k codes has nk weights and k biases; another architecture can have a different count. All images share the decoder biases, so adding training images does not add output biases. A 96×96 RGB frame holds 27,648 numbers; dividing by 64 gives 432, whereas 4.5 uses just one row. An invertible code transform, for example (u,v)→(u+v,v), mixes brightnesses while its inverse recovers both original values, so exact reconstruction does not identify a unique meaning for each latent coordinate.

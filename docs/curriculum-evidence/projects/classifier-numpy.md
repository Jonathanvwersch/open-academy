# Binary and multiclass classifier lab

Project fields below refer to content/projects/classifier-numpy.yaml. README sections, starter signatures, reference functions, report.py and tests/checks.py refer to labs/classifier-numpy.

| Occurrences | Evidence and conditions |
| --- | --- |
| README Setup, project setup, README final verifier instructions | In a temporary copy, setup.py copied the starter into work/classifier.py. Repeating setup after inserting the reference preserved the file byte for byte and exited with a message. Running report.py and verify.py on the installed reference produced both confusion matrices and a nine-check report. |
| README Data and shapes, objective, t-binary, t-multiclass | make_data generates 200 independent 2D normal draws per class, shuffles all examples with default_rng(17), and uses the first 80% for training. Standard deviations are 1.6 for binary, 1.4 for three classes. Binary logits are (n,d)@(d,) + scalar; multiclass logits are (n,d)@(d,k) + (k,). Validation has 80 and 120 examples. The default reference made errors in both; Gaussian overlap alone would not guarantee an error on every finite sample. |
| README Small steps 1–2, tasks t-sigmoid and t-softmax, extreme-logit acceptance | For finite z, exp(−logaddexp(0,−z)) computes 1/(1+exp(−z)) without overflowing exp(−z). Subtracting the row maximum cancels the same factor in numerator and denominator of softmax. At scores (1000,1001,1002), normalize (exp(−2),exp(−1),1) to obtain (.09003,.24473,.66524). The public check repeats at offset +9000 and also tests an all-equal row. |
| README Small steps 3–4, t-binary, t-multiclass, loss/gradient acceptance | Binary per-example loss log(1+exp(z))−yz differentiates to sigmoid(z)−y. For multiclass, logsumexp(z)−zᵧ has gradient softmax(z) minus the one-hot target. Multiplying by Xᵀ and dividing by n gives the mean-loss weight gradient; row averaging gives bias gradient. Duplicating a batch preserves both. The checker perturbs each weight and bias by ±1e−5 and compares the centered difference; both reference functions pass. |
| README numerical stability, t-multiclass, test_stable_softmax_logsumexp | A candidate using −log(softmax(z)[y]) passed all nine original checks, but gave infinity on (1000,−1000) with target class 1. Shifted log-sum-exp instead gives 2000+log(1+exp(−2000)), which rounds to 2000. The updated verifier tests both class orders. The reference passes all nine; the unstable substitute fails this named check. |
| README Small steps 5–7 and Evaluate, t-train, t-confusion, t-metrics, accuracy thresholds | report.py uses train defaults lr=.1, steps=600, thresholds binary p≥.5, and takes argmax across each multiclass row. The two-class confusion matrix is [[36,2],[6,36]], so accuracy=72/80=.90, class-0 precision=36/42 and recall=36/38. Three-class rows are (36,2,2), (0,32,4), (3,3,38), so accuracy=106/120≈.88333. Both exceed published cutoffs. Reference output reports losses from log(2) and log(3) to .2379 and .2951. Checks cover zero- and one-step fits and empty confusion matrices; zero-denominator scores take the stated zero convention. |
| README Checker evidence | The reference buggy.py swaps the precision and recall arrays. On checker matrix [[4,2,0],[1,1,0],[0,0,0]], the first diagonal entry divided by its column is 4/5 and by its row is 4/6, so the asymmetric case distinguishes these. |

The project reflection questions remain tracked with their owning topic banks. The author evidence above covers the named project and lab passages.

## Independent extreme-logit recheck, 2026-12-04

Independently evaluated three three-class rows: (3000,3000,−3000) with class 3, (−700,800,−700) with class 2, and (2,2,2) with class 1. Their losses are approximately 6000+ln(2), zero and ln(3). The combined mean 2000.5972531564094 matched the reference implementation; its full public suite passed all nine checks.

Two distinct temporary mutants retained correct probabilities and gradients but took −ln of the computed true-class probability, one directly and one after a floor of 10⁻¹⁵. On the independent rows they returned infinity and 11.879129561192931. The revised public stable-softmax/log-sum-exp check rejected both. This distinguishes finite cross-entropy computed from logits from both unguarded and clipped probability-based losses.

## Independent project and README coverage recheck, 2026-12-04

Reviewed the objective and background, task titles and instructions (t-sigmoid, t-softmax, t-binary, t-multiclass, t-train, t-confusion, t-metrics), 5 acceptance statements, tests, metrics and extensions alongside the method and fixture evidence above. In a temporary lab copy, ran setup twice around a learner edit and confirmed its preservation. The root verifier ran the reference implementation and returned exactly the 9 declared passing test IDs. Measured metrics: binary_accuracy=0.9, multiclass_accuracy=0.883333. All configured thresholds were met on this run.

README Evaluate and submit asks for confusion matrices and class-specific metrics; these are report outputs in addition to the scalar graded accuracies. The follow-ups vary thresholds or generated class spread; resulting rates depend on predictions. The 3 reflection IDs resolve to the project reflection exercises.

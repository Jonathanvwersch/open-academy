# Multistep assessment review

The reviewer generated a packet for each of 42 parts from 14 problems. Each packet contained only the shared scenario, part ID, prompt and visible option text with its selection ID. The reviewer recorded the answers and derivations below before revealing any authored key, solution or feedback. The SHA-256 digest of the pre-reveal answers and derivations TSV was `cac3ce6137fae70f6601e28f445551b96fca25951286606787e054f961cab4ac`.

The source baseline is `c447170d`. The packets included the wording corrections at `24417b44`. The [inventory](inventory.tsv) identifies baseline passages by file, local passage ID and digest. Each heading below identifies a source file. Each table row gives a local passage ID. The calculations are independent derivations from the displayed inputs. The lesson links identify the corresponding topics.

All 42 blind answers matched their authored keys. The reviewer compared every derivation with the authored solution and checked each of the 12 option texts and feedback messages across the four multiple-choice parts. Production `gradeExercise` accepted all 42 blind responses, accepted an equivalent scientific-notation submission for each of the 38 numeric items, and rejected all 84 regular wrong submissions (two unkeyed choices per multiple-choice part and numerical offsets of ±1 per numeric part). All 12 multiple-choice submissions returned the expected option-specific feedback.

## [adapter-tuning](../../content/multisteps/adapter-tuning.yaml)

**`context`**. Rank and matrix dimensions describe both LoRA factors. The tied reward scores and four exact-match results belong to separate tasks.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `adapter-tuning-part-1` | 40 | 12×2 + 2×8 counts both low-rank factors. | [lora](../../content/lessons/lora.yaml) |
| `adapter-tuning-part-2` | 0.5 | A zero score difference has logistic probability 1/(1+exp(0)). | [reward-models](../../content/lessons/reward-models.yaml) |
| `adapter-tuning-part-3` | 0.5 | Two exact matches in four attempts yield (1+0+0+1)/4. | [rl-verifiable-rewards](../../content/lessons/rl-verifiable-rewards.yaml) |

## [decoder-batch](../../content/multisteps/decoder-batch.yaml)

**`context`**. The embedding width fixes each token row's length. The two nonnegative attention weights sum to one. The loss unit specifies base two.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `decoder-batch-part-1` | 320 | The table has 80 rows of width 4. | [embeddings](../../content/lessons/embeddings.yaml) |
| `decoder-batch-part-2` | 5 | The weighted value is 0.25×8 + 0.75×4. | [attention](../../content/lessons/attention.yaml) |
| `decoder-batch-part-3` | 8 | Three bits per token means perplexity 2³. | [perplexity](../../content/lessons/perplexity.yaml) |

## [decoder-capacity](../../content/multisteps/decoder-capacity.yaml)

**`context`**. Four ordered timestamps determine three gaps. KV storage covers one sequence and both tensors in both layers. The weight savings omit scale metadata.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `decoder-capacity-part-1` | 20 | The successive gaps are 20, 30 and 10 ms, averaging 20 ms. | [inference-metrics](../../content/lessons/inference-metrics.yaml) |
| `decoder-capacity-part-2` | 320 | 10 tokens × 2 layers × 1 head × 4 entries × 2 tensors × 2 bytes. | [kv-cache](../../content/lessons/kv-cache.yaml) |
| `decoder-capacity-part-3` | 2400 | 800 weights save 4−1 bytes each. | [quantization](../../content/lessons/quantization.yaml) |

## [forecast-selection](../../content/multisteps/forecast-selection.yaml)

**`context`**. Equal fold sizes permit a simple mean. The stated sum-of-squares convention specifies the penalty without an extra factor of one-half.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `forecast-selection-part-1` | b | Mean fold errors are 4 for A and 3 for B. B minimizes error. A confuses the best single fold with the mean. C contradicts the fold totals of 12 and 9. The feedback for B gives its mean of 3. | [cross-validation](../../content/lessons/cross-validation.yaml) |
| `forecast-selection-part-2` | 4 | The signed bias is 8−6, whose square is 4. | [bias-variance](../../content/lessons/bias-variance.yaml) |
| `forecast-selection-part-3` | 10 | 0.5×(2²+(−4)²) adds 10. | [regularization](../../content/lessons/regularization.yaml) |

## [grounded-help](../../content/multisteps/grounded-help.yaml)

**`context`**. Retrieval omits the installed version. The lookup can supply it. The five separate attempts support counting votes without making any claim about the winning version’s accuracy.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `grounded-help-part-1` | b | Substitute the evidence the retriever missed and rerun the same question to isolate the context change. A changes the output budget. C resamples from the same evidence. Only B restores the missing evidence. Each choice receives feedback describing its own intervention. | [retrieval-augmented-generation](../../content/lessons/retrieval-augmented-generation.yaml) |
| `grounded-help-part-2` | a | The assistant needs the returned lookup value in its generation context. B supplies lookup arguments and C supplies only the operation name. Neither contains the observed version. A supplies the result for generation. Each feedback message identifies the information supplied. | [tool-use-agents](../../content/lessons/tool-use-agents.yaml) |
| `grounded-help-part-3` | 4 | Version 4 has three votes, version 3 has two. | [test-time-reasoning](../../content/lessons/test-time-reasoning.yaml) |

## [image-batch](../../content/multisteps/image-batch.yaml)

**`context`**. NCHW supplies four axes. Filter dimensions, unit stride and zero padding fix the valid placements. All per-example gradients concern the same weight.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `image-batch-part-1` | 144 | 4×1×6×6 counts every scalar. | [images-as-tensors](../../content/lessons/images-as-tensors.yaml) |
| `image-batch-part-2` | 4 | A three-column filter fits at starts 1, 2, 3 and 4 with unit stride. | [convolutions](../../content/lessons/convolutions.yaml) |
| `image-batch-part-3` | 2 | (2−1+5+2)/4 gives the mean gradient. | [sgd-minibatch](../../content/lessons/sgd-minibatch.yaml) |

## [image-representations](../../content/multisteps/image-representations.yaml)

**`context`**. Both vectors have norm one. The encoder gives a standard deviation. The discriminator output is a real-class probability, while the stem takes the derivative with respect to the logit.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `image-representations-part-1` | 0.96 | The unit norms leave the dot product 0.6×0.8 + 0.8×0.6. | [contrastive-learning](../../content/lessons/contrastive-learning.yaml) |
| `image-representations-part-2` | 1 | 2 + 0.5×(−2) gives the reparameterized sample. | [vaes](../../content/lessons/vaes.yaml) |
| `image-representations-part-3` | -0.75 | For L=−ln(sigmoid(s)), dL/ds=−(1−sigmoid(s))=0.25−1. | [gans](../../content/lessons/gans.yaml) |

## [message-classifier](../../content/multisteps/message-classifier.yaml)

**`context`**. Nine of twelve flags are correct. The six misses affect recall. Specifying a single binary logit makes the sigmoid appropriate.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `message-classifier-part-1` | 0.5 | A logit of zero gives even odds and probability 1/2. | [logistic-regression](../../content/lessons/logistic-regression.yaml) |
| `message-classifier-part-2` | 2 | −log₂(1/4) is 2 bits. | [information-theory](../../content/lessons/information-theory.yaml) |
| `message-classifier-part-3` | 0.75 | Precision divides the nine correct flags by all twelve flags. | [evaluation-metrics](../../content/lessons/evaluation-metrics.yaml) |

## [neuron-gradient](../../content/multisteps/neuron-gradient.yaml)

**`context`**. The affine hidden preactivation uses the negative bias, passes through ReLU and feeds a linear output of slope two. The independent negative preactivation in part 2 avoids the kink at zero.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `neuron-gradient-part-1` | 9 | The hidden activation is max(0,2×3−2)=4. The output is 2×4+1. | [mlp-forward-pass](../../content/lessons/mlp-forward-pass.yaml) |
| `neuron-gradient-part-2` | 0 | ReLU is constant on the negative branch around −3. | [activation-functions](../../content/lessons/activation-functions.yaml) |
| `neuron-gradient-part-3` | 6 | The output derivative with respect to its hidden activation is 2, giving 3×2. | [backpropagation](../../content/lessons/backpropagation.yaml) |

## [rent-update](../../content/multisteps/rent-update.yaml)

**`context`**. Area and rent have explicit hundreds-based units. The given slope gradient agrees with 2×(15−18)×6.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `rent-update-part-1` | 15 | The affine prediction is 2×6+3 in hundreds of dollars. | [linear-regression](../../content/lessons/linear-regression.yaml) |
| `rent-update-part-2` | 9 | (15−18)² is 9. | [loss-functions](../../content/lessons/loss-functions.yaml) |
| `rent-update-part-3` | 2.36 | Subtract the gradient times the step size, 2−0.01×(−36). | [gradient-descent](../../content/lessons/gradient-descent.yaml) |

## [sensor-clusters](../../content/multisteps/sensor-clusters.yaml)

**`context`**. The one-dimensional cluster and two-feature covariance are separate summaries. The final stem identifies the Gaussian mixture and specifies that the likelihoods include priors.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `sensor-clusters-part-1` | 3 | The mean of the three readings is (1+2+6)/3 volts. | [k-means](../../content/lessons/k-means.yaml) |
| `sensor-clusters-part-2` | 0.75 | The largest eigenvalue contributes 6/(6+2). | [pca](../../content/lessons/pca.yaml) |
| `sensor-clusters-part-3` | 0.75 | Normalize the first weighted likelihood, 0.06/(0.06+0.02). | [gaussian-mixtures](../../content/lessons/gaussian-mixtures.yaml) |

## [sequence-memory](../../content/multisteps/sequence-memory.yaml)

**`context`**. The plain recurrence and the LSTM use separate parameters. The new segment specifies both forget gates and zero candidates.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `sequence-memory-part-1` | 1 | max(0,0.5×4+1×(−1))=1. | [rnns](../../content/lessons/rnns.yaml) |
| `sequence-memory-part-2` | 2.75 | The retained state plus new content is 0.75×4 + 0.5×(−0.5). | [lstm-gru](../../content/lessons/lstm-gru.yaml) |
| `sequence-memory-part-3` | 0.5 | Zero candidates contribute nothing. Two halvings of 2 give 0.5. | [lstm-gru](../../content/lessons/lstm-gru.yaml) |

## [ticket-baselines](../../content/multisteps/ticket-baselines.yaml)

**`context`**. The sorted distances contain no boundary ties. A uniform vote counts the first three labels. The SVM example supplies a signed label and raw score.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `ticket-baselines-part-1` | a | Among the closest three, urgent gets two votes and routine gets one. B counts the lone routine neighbor among the three. C could come from counting four neighbors, but the requested three split 2–1. The feedback gives the counts for the specified neighborhood. | [knn](../../content/lessons/knn.yaml) |
| `ticket-baselines-part-2` | 5 | The linear kernel is 2×3 + 1×(−1). | [kernels](../../content/lessons/kernels.yaml) |
| `ticket-baselines-part-3` | 0.6 | The signed margin is (−1)×(−0.4)=0.4, giving max(0,1−0.4). | [svm](../../content/lessons/svm.yaml) |

## [warehouse-policy](../../content/multisteps/warehouse-policy.yaml)

**`context`**. The terminal second step bounds the observed return. The state-value and action-value numbers are separately labeled for the two bootstrap calculations.

| Passage ID | Blind answer | Independent derivation and option review | Topic |
| --- | --- | --- | --- |
| `warehouse-policy-part-1` | 4 | 2+0.5×4 is the complete discounted return. | [policies-returns](../../content/lessons/policies-returns.yaml) |
| `warehouse-policy-part-2` | 1 | The one-step state-value target is 2+0.5×4=4. Subtract the current estimate 3. | [monte-carlo-td](../../content/lessons/monte-carlo-td.yaml) |
| `warehouse-policy-part-3` | 3.5 | The max-Q target is 2+0.5×6=5. Move from 3 by 0.25×(5−3). | [q-learning](../../content/lessons/q-learning.yaml) |

## Corrections and rechecks

At `c447170d`, the classifier context left the logit convention open. A positive-class logit of zero in a two-logit softmax is insufficient to determine its probability. The revised context at `24417b44` fixes the interpretation. The blind answer to `message-classifier-part-1` is 0.5. At the same revision, `sensor-clusters-part-3` explicitly identifies the Gaussian mixture and the prior-weighted likelihoods. Normalizing them yielded 0.75 in the blind pass.

Seven discrete counts or version labels accepted a submission 0.0000005 above the correct integer. Setting their absolute tolerances to zero preserved exact answers and rejected every fractional probe in a fresh production-grader run. The same run repeated all 42 correct, 38 equivalent and 84 ordinary wrong submissions described above.

| Passage ID | Boundary submission | Before | After |
| --- | ---: | --- | --- |
| `adapter-tuning-part-1` | 40.0000005 | Accepted | Rejected |
| `decoder-batch-part-1` | 320.0000005 | Accepted | Rejected |
| `decoder-capacity-part-2` | 320.0000005 | Accepted | Rejected |
| `decoder-capacity-part-3` | 2400.0000005 | Accepted | Rejected |
| `grounded-help-part-3` | 4.0000005 | Accepted | Rejected |
| `image-batch-part-1` | 144.0000005 | Accepted | Rejected |
| `image-batch-part-2` | 4.0000005 | Accepted | Rejected |

The unit-coverage and planner-audit suites passed all three multistep tests using a temporary Vitest configuration without database setup. The default API test setup stopped before running these tests because the shared database already contained the migration's `application_check` column.

A second reviewer called the production gradeExercise on each of the seven repaired counts, submitting the exact key and both neighbours at ±0.0000005. All seven exact submissions received credit and all fourteen fractional submissions received zero.

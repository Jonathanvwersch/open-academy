# Independent paper responses

The reviewer saw only question and summary prompts extracted by field name and the original papers before recording each set below. The numbers follow guide order.

## LoRA (2106.09685v2)

1. A weight update for a given downstream task can often be represented by a matrix with low rank.
2. Freeze the pretrained matrix. Train two thin factors; their scaled product gives the update. Add the product to the original weights once at inference.
3. GPT-3 LoRA competes with full tuning on three benchmarks with a fraction of the trainable parameters. Increasing rank does not steadily improve results. With query and value adapted, even rank one is competitive on WikiSQL and MultiNLI.
4. Each merged weight matrix embodies one task. One dense operation using that matrix cannot apply different merged weights to different examples in the same batch.
5. Full tuning requires a separate large checkpoint per task. LoRA stores two thin factors for selected projections. Freezing the base model saves optimizer memory. The GPT-3 comparisons and rank sweep support this on the tested tasks. Merging simplifies single-task inference but complicates mixed-task batching.

## Adam (1412.6980v9)

1. A common global step size can fit coordinates poorly with noisy or sparse minibatch gradients. The proposed method adapts individual coordinate steps with modest memory.
2. Track exponentially decaying means of the gradient and its elementwise square. Divide each by one minus the corresponding decay raised to the time step. This corrects the initial pull toward zero. Subtract the scaled corrected first moment divided by the square root of the corrected second moment plus epsilon.
3. Figure 1 compares logistic regression training costs on MNIST and IMDB against alternatives including AdaGrad and Nesterov SGD. Figures 2 and 3 evaluate a multilayer network and a CNN against other optimizers, including RMSProp on the dropout MLP and AdaGrad on CIFAR-10.
4. Check the theorem's hypotheses and independent counterexamples. Convergence of training and predictive performance on held-out data require different evidence. Claims about later work need additional papers.
5. Adam adapts coordinate steps to varying gradient histories. It tracks first and raw second moments and corrects for zero initialization. Training curves on logistic regression and neural networks compare it with established optimizers. The training curves alone cannot establish a universal advantage on held-out data. The convergence argument concerns an online convex setting with assumptions.

## ResNet (1512.03385v1)

1. The deeper plain model has higher training error as well as validation error. Extra layers could in principle implement identity, yet the optimizer fails to reach that solution.
2. A same-shape block adds the input to a learned residual. A target near identity then needs only a small correction, an optimization hypothesis.
3. On ImageNet the 34-layer plain net has higher training error than the 18-layer plain net; shortcuts reverse that depth comparison. Table 2 reports 28.54 versus 25.03 percent validation error for the two 34-layer versions.
4. Healthy gradient norms weigh against a simple vanishing-gradient account in their setup. The authors conjecture slow convergence and leave its cause unresolved.
5. Added depth can worsen training error. A shortcut supplies an identity path while the residual branch learns a correction. This lets a near-identity fit use small residuals. The 18/34-layer curves on ImageNet favor the deeper residual model. These comparisons do not identify the mechanism responsible for the plain network's difficulty.

## Attention Is All You Need (1706.03762v7)

1. Recurrent dependencies serialize computation across positions. An attention-based encoder and decoder handle translation without recurrence.
2. Each query scores keys for relevance. Softmax converts the scaled scores to weights on the corresponding value vectors. Dividing by the square root of key dimension offsets dot-product variance growth and avoids softmax saturation.
3. Table 2 reports 28.4 BLEU for big English–German and 41.8 for English–French (prose in §6.1 says 41.0). The big model takes 3.5 days on eight P100s; training-compute comparisons are estimates.
4. Dense attention compares every pair, quadratic in sequence length. Learned position embeddings gave similar measured scores. Extrapolation with sinusoids is a motivation with no decisive long-length test here.
5. Recurrence limits parallel training across tokens. Self-attention mixes token information by weighting values according to scaled query–key similarity. Positional features supply order. WMT translation scores and estimated training costs support the architecture on those tasks. Quadratic attention cost constrains long inputs.

## DPO (2305.18290v3)

1. Fit a policy directly from offline pairs with an ordinary classification-style loss; no separate learned reward model or on-policy RL loop.
2. Form the preferred-minus-rejected difference of policy log probabilities relative to a frozen reference; maximize the log sigmoid of beta times that margin. Poorly ranked pairs receive larger gradient weight from the sigmoid of the negative margin.
3. Apply Reddit-trained summarizers to CNN/DailyMail news. GPT-4 favors DPO outputs over dataset references more frequently than it favors PPO outputs at both temperatures (36% vs 26%, 31% vs 23%). Both are below 50%.
4. Human–judge agreement on the sampled TL;DR pairs is similar to human–human agreement; judge prompt matters. These are proxy win rates with uncertainty, including under distribution shift.
5. Offline preference pairs train the policy directly. The frozen reference anchors the score assigned to each response. Pairs the policy ranks poorly receive larger updates. On news articles DPO more frequently beats reference summaries by the GPT-4 metric than PPO does. This comparison depends on a particular judge, prompt and transfer dataset.

## PPO (1707.06347v2)

1. Reusing one batch across many ordinary policy-gradient steps can change the policy enough to invalidate the local objective; TRPO is complex.
2. Divide current by behavior-policy probability of the observed action in its observed state. For positive advantage, improvement plateaus above 1+epsilon; for negative advantage, below 1−epsilon. The unfavorable direction remains penalized.
3. Seven MuJoCo tasks compare surrogate variants and policy-gradient baselines; Atari comparisons include A2C and ACER. The aggregation and ranking depend on whether one measures final return or the whole learning curve.
4. The clipping/penalty sweep in Table 1 demonstrates sensitivity to this subset of choices. Appendix hyperparameter tables give configurations, not an exhaustive test of which implementation choices drive the results.
5. PPO takes multiple optimization epochs on a rollout batch. Its clipped surrogate removes incentives for favorable ratio changes beyond a threshold. This can reduce destructive steps without bounding every update. It was competitive on continuous control and Atari. Tested settings leave the effects of many implementation details uncertain.

## Batch Normalization (1502.03167v3)

1. The authors hypothesize that shifting internal input distributions impede training. Normalize activations within a mini-batch.
2. For each feature subtract its batch mean and divide by its stabilized standard deviation. Learn a scale and offset. At inference use population estimates to make outputs deterministic.
3. ImageNet Inception variants reached a specified validation accuracy in fewer training steps. The fastest configuration combines normalization with other training changes, including a higher learning rate.
4. Figure 1 shows MNIST accuracy and activation-distribution percentiles for a selected unit over training. An intervention varying distribution drift independently of optimization effects would be needed to establish causation.
5. Batch normalization was introduced to stabilize internal activation distributions. It standardizes each feature during training then learns scale and shift. Fixed estimates support deterministic inference. Several ImageNet configurations reached a target validation accuracy sooner. Faster learning and stabler measured activations do not alone establish a causal mechanism.

## AlexNet (NeurIPS 2012 proceedings)

1. A supervised deep CNN trained on labeled images outperformed the reported competing ImageNet classifiers.
2. Randomly suppress half the units in the first two fully connected layers during training. This reduces reliance on particular other units and behaves like sharing parameters across many subnetworks.
3. Table 1 reports a lower 2010 test error; Table 2 separates one 2012 model's 18.2% validation top-five error from the winning seven-model ensemble's 15.3% test error. Two ensemble members also used additional pretraining.
4. Roughly 1.2 million training images and two 3 GB GTX 580 GPUs for five to six days for the described network. Reproducing an ensemble and its extra pretraining adds requirements.
5. A deep convolutional classifier learned from labeled ImageNet data. Dropout and image transformations reduced overfitting. It improved on earlier reported 2010 test scores. The best 2012 entry averaged seven models. Data, accelerator memory, and multiple training runs constrain replication.

## GPT-3 (2005.14165v4)

1. An autoregressive language model can perform diverse tasks from instructions and examples supplied entirely in context.
2. Zero, one and few refer to demonstration counts in the prompt. Weights stay fixed; examples condition token predictions.
3. Eight sizes culminate at 175B. Figures 1.2–1.3 generally show larger models making better use of examples. The aggregate is illustrative and individual tasks vary.
4. ANLI and RACE are challenging. Web training can include test examples and invalidate apparent transfer. Clean-subset comparisons generally found small effects but some benchmarks were omitted or flagged.
5. GPT-3 tests whether scaling next-token training yields usable task inference. Users specify tasks in the prompt. Demonstrations change context with no gradient updates. Larger models generally improve more on the few-shot comparisons. Overlap with public test material complicates some scores.

## InstructGPT (2203.02155v1)

1. Labelers prefer responses from 1.3B InstructGPT over 175B GPT-3 on the tested API prompts. Human feedback can matter more than base size in this comparison.
2. Demonstrations supervise fine-tuning, rankings supervise a reward model, and PPO updates the policy using this learned reward while regularizing departures from the SFT model.
3. People compare candidate responses on held-out API prompts against a common baseline. Preference is directly tied to perceived instruction fulfillment and quality on this distribution.
4. Contract labelers, researcher instructions and customers' prompt choices shape the target. Those groups can disagree and are not representative of everyone.
5. Fine-tune on demonstrations, then fit a reward model to comparisons. Optimize the policy against that reward. Human raters favor the smaller aligned model over a much larger base model on this prompt distribution. Their judgments measure preferences shaped by the researchers' instructions. This does not guarantee universal alignment or truth.

## Scaling Laws (2001.08361v1)

1. In the observed regimes, test cross-entropy follows approximate power laws as non-embedding parameters, data or efficiently allocated compute increase.
2. §3 ranges from 768 to 1.5B non-embedding parameters and 22M to 23B tokens. For model-limited scaling use ample data and sufficiently trained models; for data-limited scaling compare early-stopped sufficiently large models. Also vary architecture shape and batch settings.
3. A roughly constant slope means multiplicative resource increases produce a roughly constant loss ratio in that regime. Figure 1 shows the separate regimes and Figure 4 joint data/size fits.
4. Estimates depend on the schedule, measurement of the efficient frontier, and the range used in extrapolation. Chinchilla re-estimates the allocation using a larger sweep with schedules matched to training horizons; this is a plausible methodological contribution rather than a proven unique cause.
5. The authors fit held-out language modeling loss across resource budgets. Smooth log-log trends support empirical power laws. Fits with one resource limiting reveal different exponents. A modeled compute-efficient frontier favored relatively larger models and fewer tokens. Such allocations depend on the training setup and extrapolation.

## DQN (1312.5602v1)

1. A CNN estimated action values from stacked pixel frames across seven Atari games. Successive observations are correlated and learning changes both behavior and bootstrap targets.
2. Save transitions then sample random minibatches, reducing temporal correlation and reusing data. Epsilon-greedy behavior sometimes samples a random action and otherwise takes the highest estimated value.
3. DQN exceeds the earlier learning methods' average scores in Table 1 upper on seven games. Best-episode comparison against HNeat loses Space Invaders. Average human scores are surpassed on Breakout, Enduro and Pong.
4. Updating the estimator changes bootstrap targets for later updates. Replay helps but cannot remove this coupling. Evidence from seven games and one human baseline cannot establish general mastery.
5. DQN learns action values from images and rewards. Random replay minibatches improve reuse and reduce correlation. Epsilon-greedy exploration supplies transitions. Results exceed the human comparison on three of seven games. One network estimates both sides of the bootstrap and can create moving targets.

## PyTorch (1912.01703v1)

1. Give researchers intuitive imperative Python, debuggability and runtime control flow with competitive accelerator performance. Static graphs can require translating branching or debugging into framework-specific operations.
2. Tensor operations create backward graph nodes as execution proceeds. Backward follows recorded dependencies and applies the chain rule; different iterations may execute different Python branches.
3. Table 1 compares six training workloads; PyTorch is within 17% of the fastest in the reported configurations. Figure 3 uses arXiv mentions as an adoption proxy, not proof of users' motivations.
4. Python dispatch, tiny kernels and synchronization can leave a GPU idle. Large asynchronous kernels mask overhead in some workloads. Six benchmarks cannot measure debugging time, every workload, or all production deployment costs.
5. PyTorch aimed to support dynamic research code with fast training. It builds differentiation records during eager tensor operations. An asynchronous backend can overlap CPU work and GPU execution. Throughput comparisons and publication mentions support competitiveness and adoption in the tested setting. Python overhead may dominate fine-grained work.

## Baydin autodiff survey (1502.05767v4)

1. AD applies elementary derivative rules to the program's executed operations. Finite differences compare nearby values; symbolic differentiation manipulates expressions.
2. Forward mode carries tangents from a chosen input direction. Reverse mode starts with an output adjoint and accumulates sensitivities backwards. One scalar loss yields all weight derivatives in a reverse sweep.
3. For ln(x1)+x1*x2−sin(x2), combine paths to get derivatives 1/x1+x2 and x1−cos(x2). Each primitive contributes a bounded amount of local backward work.
4. Reverse mode must retain or reconstruct intermediate values. Checkpointing trades recomputation for memory.
5. AD evaluates derivatives of computations by the chain rule. Forward propagates tangents; reverse accumulates adjoints. The worked logarithm/product/sine example shows shared paths adding to a derivative. Scalar-output gradients therefore need only a modest multiple of forward evaluation work. Storage is a practical cost.

## Ruder (1609.04747v2)

1. Explain how gradient optimizers differ so practitioners understand update choices and their tradeoffs.
2. Full batch processes all observations per update; SGD uses one randomly ordered observation; mini-batches average a group. Smaller batches yield cheaper noisier estimates; minibatches allow efficient vectorization.
3. Figure 4 visualizes paths on the Beale surface and a saddle point. §4.10 recommends adaptive methods for sparse inputs, and discusses Adam as a candidate. Demonstrations cannot rank optimizers on every workload.
4. Comparative convergence or performance claims on real models call for the cited experiments or controlled replications.
5. The survey compares how gradient methods choose updates. Batch size trades gradient noise against per-step expense. Momentum accumulates directional history. The visual paths illustrate this behavior on particular surfaces. A recommendation requires checking results on the actual model and task.

## egg (2004.03082v3)

1. Choosing a rewrite early can hide a later optimization. An e-graph retains equivalent alternatives until extraction.
2. Rebuilding batches congruence restoration after unions. An e-class analysis maintains domain-specific information over equivalence classes and can inform sound rewrites.
3. Herbie's egg simplifier runs over 3,000 times faster than its initial simplifier in the authors' comparison. The result concerns the simplification component.
4. Users supply a language, sound rewrites, an extraction cost and often analyses or resource bounds. Many matches grow the graph; extraction optimizes within represented alternatives under the chosen cost.
5. Equality saturation records competing equivalent expressions together. Rebuilding defers maintenance until a phase boundary. Analyses attach domain facts to e-classes. The Herbie simplifier case reports a large measured speedup. Resource limits and missing rewrites constrain extraction.

## TVM (1802.04799v3)

1. Compile high-level tensor computation graphs into optimized target-specific executable operators and runtime graphs across devices.
2. Graph fusion combines adjacent operators to avoid intermediates. Tensor schedules map the resulting computation to loops, tiling and hardware memory/execution facilities.
3. Titan X end-to-end Fig. 14 compares TVM with MXNet, TensorFlow and TensorFlow XLA; reports 1.6–3.8× across selected workloads, with DQN at the upper end.
4. Measurements and search for a useful schedule take time, and a good configuration can depend on device and shape. The selected workloads do not establish superiority everywhere.
5. TVM lowers deep learning graphs to hardware-specific code. Graph rewriting and fusion expose larger computations. Operator scheduling searches implementations and uses measured costs. The authors report speedups on the Titan X. Costs and observed benefits depend on workload, shape and hardware.

## PCA tutorial (1404.1100v1)

1. Recover the single dominant direction of spring displacement from six redundant camera coordinates.
2. Eigenvectors of the centered covariance give orthogonal directions; order them by decreasing eigenvalue, the variance in each direction.
3. In this basis the transformed covariance is diagonal. Off-diagonal zeros give zero pairwise sample covariance; this need not imply independence.
4. A circle needs two linear axes; its one-dimensional angle is nonlinear in the two coordinates. PCA cannot straighten the circle.
5. PCA finds orthogonal directions ordered by variance. Center the data and diagonalize covariance. Rotate into the eigenvector basis. The diagonal entries retain variance and the off-diagonal entries vanish. A curved one-dimensional trajectory can still need two linear components.

## Shannon (1948)

1. Entropy describes uncertainty before the next source choice. For a fixed finite alphabet it is maximal under equal probabilities and zero when the outcome is certain.
2. Regrouping the same three outcomes should preserve total uncertainty. First make a fair binary choice, then with probability one half split a branch in a 2:1 ratio. Only half the trials incur the second-stage uncertainty.
3. The codewords 0, 10, 110 and 111 have lengths 1, 2, 3, 3. With probabilities one half, one quarter, one eighth and one eighth, the expected length is 7/4 bits, equal to entropy for this source.
4. Meaning and importance to a recipient are outside this engineering formulation. Identical symbol probabilities can encode different meanings.
5. Shannon quantifies uncertainty over possible selections. Successive choices must give the same uncertainty with later uncertainties weighted by how often that branch occurs. This leads to a probability-weighted negative logarithm. The four-symbol dyadic source admits an exact entropy-length code. Semantic value is outside the measure.

## Ng and Jordan (NeurIPS 2001)

1. Naive Bayes may approach its limiting error with fewer examples, while logistic regression can overtake it later. A higher limiting error permits lower error at small sample sizes.
2. Fit the class prior and class-conditional features, then use Bayes' rule. Logistic regression directly fits a conditional class probability; both can predict by maximizing the posterior.
3. Figure 1 Boston continuous starts with lower error for solid naive Bayes; the dashed logistic curve eventually falls below it. In promoters discrete, naive Bayes stays better through the plotted range.
4. Regularization alters estimation and effective complexity, especially with scarce data; the compared estimators and assumptions cannot determine a universal practical winner.
5. Generative fitting models how examples and labels arise together. Discriminative fitting targets labels conditional on inputs. Faster approach to a limited fit can favor naive Bayes early. Boston exhibits a crossing whereas promoters does not. Practical regularization can change these curves.

## Domingos (2012)

1. Representation chooses possible predictors, e.g. a decision tree. Evaluation scores them, e.g. classification accuracy. Optimization searches them, e.g. greedy splitting.
2. New examples are the goal. Hold out examples from construction and tuning, or use cross-validation for assessment with appropriate separation.
3. A lookup table can store all training labels and score perfectly while conveying no rule for novel cases. Training accuracy alone is insufficient.
4. Test whether collecting more examples beats switching algorithms on a particular problem. Compare methods on fixed held-out data across sample sizes. The 2012 essay cannot determine later deep learning outcomes from its own evidence.
5. The essay explains practical choices needed for learners to generalize. Separate representation, evaluation and optimization. Holding out examples exposes memorization. The lookup-table example illustrates the distinction. Practitioner heuristics need validation in a new setting.

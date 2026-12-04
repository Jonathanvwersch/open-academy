# Independent rechecks, 2026-12-04

After the author revised the first six guides, the original independent reviewer compared the revised fields to the identified passages and the already recorded solutions.

| Guide | Revised outcome |
| --- | --- |
| Adam | ADAM-03 and ADAM-04 support the revised theory/metric comparison, held-out limitation rubric and late-run CNN comparison against AdaGrad. |
| LoRA | LORA-03–04 support the two alternative table-specific answers accepted in the revised evidence criterion. |
| PPO | PPO-02 supports the revised Table 1 question about tested settings and extrapolation, and the exemplar's seven-task, three-seed limitation. |
| DPO | DPO-02–03 support the summary's named transfer experiment and evaluation limitation, as requested by its evidence and limitation criteria. |
| Attention Is All You Need | ATT-01–04 support parallel training, attention masking and either translation result. The revised summary and evidence rubric both ask for a single translation finding. |
| ResNet | RES-03–04 support the named classification competition, the 1,202-layer CIFAR-10 training/test distinction and the 110-layer comparator. |

## Second review of nine further revised guides

| Guide and changed fields | Independently checked evidence |
| --- | --- |
| Batch normalization, motivation, limitations prompt, method rubric and exemplar | §3.1 uses fixed population mean and variance estimates at inference. Figure 1a reports MNIST test accuracy over steps, while 1b–c plot three percentiles at a typical sigmoid. The figure does not isolate the causal role of stabilizing those percentiles; the ImageNet comparison is a separate experiment. [Original, §§3.1 and 4](https://arxiv.org/pdf/1502.03167) |
| DQN, motivation, limitations prompt, evidence rubric and exemplar | Algorithm 1 initializes one Q function and uses it for the nonterminal maximum. Direct comparison of Table 1 rows gives seven wins against Sarsa on averages, six against HNeat Best on best episodes (Space Invaders is the exception), and three against the human row on averages (Breakout, Enduro, Pong). These comparisons use distinct protocols. [Original, Algorithm 1 and Table 1](https://arxiv.org/pdf/1312.5602) |
| GPT-3, summary prompt and exemplar | On first recheck the revised exemplar still covered only the few-shot case. The further correction gives zero, one and multiple demonstrations, all with fixed weights. Figure 2.1 and §2 define precisely these distinctions. [Original, §2](https://arxiv.org/pdf/2005.14165#page=6) |
| Scaling laws, limitations prompt, rubric and exemplar | Figure 1 fits relationships over measured ranges. §6 and the caption of Figure 13 explicitly discuss extrapolating the compute relationship. Testing the fit at larger budgets is a valid response to the revised question using the assigned paper. [Original, §6](https://arxiv.org/pdf/2001.08361#page=15) |
| PyTorch, limitations prompt and exemplar | In §6.1 Figure 1 the CPU queues operations faster than the GPU completes them. Reversing that ordering with no other queued work introduces GPU idle time and makes dispatch limit throughput. The original distinguishes imperative and graph-based frameworks; native operators, dispatch and allocation are separate costs. [Original, §§2, 5–6](https://arxiv.org/pdf/1912.01703#page=8) |
| Domingos, limitations prompt and exemplar | §8 recommends feature engineering and describes its domain dependence. One can hold the learner, train/test split and metric fixed while varying the features; that experiment tests the recommendation on the new task. The evidence map previously pointed to §9, which discusses more data; corrected the locator. [Original article, §8, university copy](https://surdeanu.cs.arizona.edu/mihai/teaching/ista555-fall13/readings/domingos2012.pdf#page=5) |
| egg, why this week | Equality saturation represents alternatives and extraction ranks represented expressions by cost. The rationale now stands on this mechanism and requires no assertion about downstream projects. [Original, Extraction](https://arxiv.org/pdf/2004.03082#page=15) |
| Ruder, why this week | The optimizer equations describe how momentum and Adam modify parameter updates. The revision makes no prevalence estimate from a methods survey. [Original, §4](https://arxiv.org/pdf/1609.04747) |
| Shannon, reading instructions | Figure 6 decomposes a three-way choice into two successive choices; Figure 7 plots entropy for two outcomes. Direct substitution of the branch probabilities gives 1/2, (1/2)(2/3), (1/2)(1/3), as displayed. [Original, §6](https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf#page=10) |
| GPT-3 | GPT3-01 verifies that the revised exemplar explicitly distinguishes zero, one and several in-context demonstrations and holds evaluation weights fixed, matching the revised summary and required r2. |

Verification used Node 24.21.0 and pnpm 12.16.1. The repository check passed, including curriculum validation with zero warnings. The content and papers API suites passed in a fresh disposable local PostgreSQL database: six files, 128 tests. The disposable database was removed after the run.

Independent follow-up on three guide changes. In Baydin et al. Table 3, differentiating log(x₁)+x₁x₂−sin(x₂) at (2,5) gives 1/2+5=5.5 and 2−cos(5)=1.71634. A forward seed gives Jv, while one scalar-output reverse sweep yields both derivatives. Checkpointing can recompute omitted primals. The revised criterion and exemplar accurately reflect the tradeoff. [Baydin et al., §§3.1–3.2, Table 3](https://arxiv.org/pdf/1502.05767)

The DQN guide's revised summary credits reducing temporal correlation. Random replay breaks fixed succession, but correlated samples can remain: a buffer drawn from just one trajectory may contain many similar frames. Replay does not guarantee independent observations. The 2015 paper describes sampling stored experiences instead of training only on their arrival sequence. [Mnih et al., Methods, Training algorithm](https://storage.googleapis.com/deepmind-media/dqn/DQNNaturePaper.pdf)

The ResNet guide now distinguishes an optimization hypothesis from the results reported on particular models. Section 3.1 argues a residual formulation may be easier if an identity mapping is useful, while §4.1 compares the 18- and 34-layer plain and residual models. Those results alone do not prove the proposed mechanism or guarantee that every deeper model improves. [He et al., §§3.1, 4.1, Fig. 4](https://arxiv.org/pdf/1512.03385)

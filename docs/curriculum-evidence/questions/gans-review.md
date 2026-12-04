# GAN assessment review

Seed-1 blind answers were saved before reveal. Checked the minimax objective, alternating updates, non-saturating alternative and equal-density equilibrium against Goodfellow et al., §3, Algorithm 1 and §4.1, Proposition 1 and Theorem 1. [Original paper](https://arxiv.org/pdf/1406.2661)

- `gan-two-networks-basics` · options, solution — Generator maps noise to synthetic data; discriminator estimates a source probability. Submitted blind response to the grader: 1.
- `gan-two-networks-self-explain` · options, solution — 3+2=5 and the discriminator logit is zero. Submitted blind response to the grader: 1.
- `gan-two-networks-forward-fixed` · common_wrong, solution, answer — Generator yields 2; logit 4−4=0. Submitted blind response to the grader: 1.
- `gan-two-networks-forward-template` · common_wrong, solution, answer_expr — Generator 7 then score 21−3. Submitted blind response to the grader: 1. All 18 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `gan-two-networks-mistake` · options, solution — D sees real examples and G maps a prior draw to a new record. Submitted blind response to the grader: 1.
- `gan-two-networks-code-read` · solution, answer — Fake 4, score 0. Submitted blind response to the grader: 1.
- `gan-minimax-basics` · options, solution — Holding G fixed D increases real log score and fake log rejection. G minimizes the fake term. Submitted blind response to the grader: 1.
- `gan-minimax-self-explain` · options, solution — 0.6/(0.6+0.2)=3/4 under balanced source weights. Submitted blind response to the grader: 1.
- `gan-minimax-optimal-d-fixed` · common_wrong, solution, answer — 0.15/0.50. Submitted blind response to the grader: 1.
- `gan-minimax-optimal-d-template` · common_wrong, solution, answer_expr — 0.3/0.4. Submitted blind response to the grader: 1. All 6 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `gan-minimax-value-fixed` · common_wrong, solution, answer — 2 ln(0.5)=−1.38629. Submitted blind response to the grader: 1.
- `gan-minimax-mistake` · options, solution — Equal densities imply 1/2 wherever their sum is positive; off support the optimum is unconstrained. Submitted blind response to the grader: 1.
- `gan-alternating-basics` · options, solution — Alternate maximizing D's objective and minimizing G's, with the other parameter set fixed. Submitted blind response to the grader: 1.
- `gan-alternating-self-explain` · options, solution — Frozen parameters still define the input derivative. Submitted blind response to the grader: 1.
- `gan-alternating-g-grad-fixed` · common_wrong, solution, answer — Minimax score slope −0.5 times discriminator weight 2. Submitted blind response to the grader: 1.
- `gan-alternating-g-grad-template` · common_wrong, solution, answer_expr — 1−0.5×(−0.5×4)=2. Submitted blind response to the grader: 1. All 11 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `gan-alternating-debug` · solution, fix_options — Ascend in w_d, but descend in b_g using the updated D. Submitted blind response to the grader: 1.
- `gan-alternating-code-complete` · solution, accept — d(log(1−σ(s)))/ds=−σ(s). Submitted blind response to the grader: 1.
- `gan-failures-basics` · options, solution — Non-saturating score derivative d−1 approaches −1 when d is near zero. Submitted blind response to the grader: 1.
- `gan-failures-self-explain` · options, solution — At d=1/2, −d=d−1=−1/2. Submitted blind response to the grader: 1.
- `gan-failures-slope-fixed` · common_wrong, solution, answer — d−1. Submitted blind response to the grader: 1.
- `gan-failures-slope-template` · common_wrong, solution, answer_expr — (0.3−1)×2. Submitted blind response to the grader: 1. All 12 legal draws checked against an independent calculation; 0 wrong responses reached a different diagnostic.
- `gan-failures-mode-collapse` · options, solution — Plausible outputs across only one of the five modes. Submitted blind response to the grader: 1.
- `gan-failures-code-read` · solution, answer — 1−0.5×(0.2−1)×2. Submitted blind response to the grader: 1.
- `gans-explain` · rubric, exemplar — Game, equilibrium and score gradients. Compared the prompt, each criterion and exemplar with the blind explanation.
- `gan-review-conceptual-1` · options, solution — An implicit generator samples; the standard interface has no exact density evaluator. Submitted blind response to the grader: 1.
- `gan-review-conceptual-2` · options, solution — A fixed critic can reward a small high-scoring region for many latent inputs. Submitted blind response to the grader: 1.
- `gan-review-math-1` · common_wrong, solution, answer — 0.2/(0.2+0.6). Submitted blind response to the grader: 1.
- `gan-review-math-2` · common_wrong, solution, answer — 3×(1−0.5)−1×0.5. Submitted blind response to the grader: 1.
- `gan-review-impl-1` · solution, answer — 0.1/(0.1+0.4). Submitted blind response to the grader: 1.
- `gan-review-impl-2` · solution, fix_options — Use d_fake−1 as the loss slope; −d_fake belongs to the minimax alternative. Submitted blind response to the grader: 1.
- `gan-recall-two-networks-say` · rubric, exemplar — Two roles. Compared the prompt, each criterion and exemplar with the blind explanation.
- `gan-recall-two-networks-contrast` · options, solution — Noise is the generator input. Submitted blind response to the grader: 1.
- `gan-recall-two-networks-contrast-2` · options, solution — Only D directly reads real examples in the original GAN. Submitted blind response to the grader: 1.
- `gan-recall-minimax-say` · rubric, exemplar — Both zero makes the formula undefined. Compared the prompt, each criterion and exemplar with the blind explanation.
- `gan-recall-minimax-contrast` · options, solution — D maximizes and G minimizes. Submitted blind response to the grader: 1.
- `gan-recall-minimax-formula` · solution, variables, answer — Stationarity: a/d=b/(1−d). Submitted blind response to the grader: 1.
- `gan-recall-alternating-say` · rubric, exemplar — Two alternating updates. Compared the prompt, each criterion and exemplar with the blind explanation.
- `gan-recall-alternating-contrast` · options, solution — Keep D parameters fixed but propagate input gradients. Submitted blind response to the grader: 1.
- `gan-recall-alternating-formula` · solution, variables, answer — Score derivative −d times score derivative w. Submitted blind response to the grader: 1.
- `gan-recall-failures-say` · rubric, exemplar — Coverage of data modes. Compared the prompt, each criterion and exemplar with the blind explanation.
- `gan-recall-failures-contrast` · options, solution — d−1 remains near −1. Submitted blind response to the grader: 1.
- `gan-recall-failures-formula` · solution, variables, answer — Penalize a small discriminator probability of real. Submitted blind response to the grader: 1.

Independent post-correction recheck. In gan-two-networks-basics, the original GAN uses z drawn from the prior, a sample G(z), and a probabilistic real/fake classifier D. This scope supports choice a; label prediction/compression, input noising/denoising and explicit density estimation are distinct from the original game. In gan-recall-minimax-say, write p and q for the two densities at a point. Maximizing p log D + q log(1−D) gives D=p/(p+q) for p,q>0 and the corresponding boundary optimum when exactly one is zero. If p=q>0 this is 1/2. If p=q=0 the objective gives no preference there. The revised prompt and exemplar state the necessary domain.

Executed displayed Python and each accepted completion with fixed independent expected outputs. gan-two-networks-code-read (stdout 0.5), gan-alternating-code-complete (11 forms), gan-failures-code-read (stdout 1.8), gan-review-impl-1 (stdout 0.2).

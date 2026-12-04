# Tiny language model post-training project

Author check of content/projects/llm-post-training.yaml and the corresponding lab. The reference verifier ran offline on its default seeds and passed all ten checks.

| Passage | Evidence |
| --- | --- |
| t-base, README tiny language model | tiny_lm.py has four words plus their four uppercase forms and seven other tokens, so V=15. prefix_features concatenates counts and final-token one-hot features giving 30 inputs; the nonlinear hidden width is 24, so W has 15 rows and 24 columns. Prefixes “echo red please <assistant>” and “please red echo <assistant>” yielded identical final features. Moving “please” to the end changed them. The revised text describes the information actually available to the model. The prediction depends on this representation, which can discard earlier order. |
| t-mask, t-loss, t-sft | Input row i predicts original token i+1, so include it when i+1≥response_start. The mask includes the first response token and EOS. Each selected cross-entropy contributes (p−onehot)/number_selected to its logit gradient; an unselected row contributes zero. The reference response-only loss after training was .0047705. |
| t-adapter and t-sft | With rank 4, A is 4×24 and B is 15×4. B=0 makes the update BA zero initially. The trainable factor count is 96+60=156, versus 360 entries for W. Applying (W+BA)h equals Wh+B(Ah). For matrix derivative D, dA=BᵀD and dB=DAᵀ; both use the pre-update factors. Base model parameters stay frozen in the reference SFT run. |
| t-preferences, README reward model | Four words × two prompt templates × four alternatives give 32 pairs per split. The generator explicitly designates the correct uppercase echo as preferred. No human ratings were collected; revised the README sentence attributing preferences to people. Feature dimension 15+15²=240. For margin d=s_chosen−s_rejected the per-pair loss log(1+exp(−d)) has chosen derivative sigmoid(d)−1 and opposite rejected derivative. At d=0 these are −.5 and .5 before averaging. No training prompt has token “now”; its interaction features are zero and zero-initialized weights for those features receive zero gradients. |
| t-evaluate, t-verify, acceptance metrics | Seeded reference exact match on the held-out prompt templates was 0 for base and 1 for adapted, gain 1; the complete response including EOS is compared. Held-out reward pair accuracy was 1. These prompts use the same four words and preference rule. A ranked-pair tie gives no correct strict ranking; the separate tie-adjusted comparison metric gives half credit for a tie. |

Run `python labs/llm-post-training/verify.py --implementation labs/llm-post-training/_solution/post_training.py --output /tmp/oa-audit-llm-post-training.json`.

Full reference report verified 10/10 pass flags and five metrics; the `PASS` rows correspond to the ten stable test IDs declared in the project.

### Independent recheck of t-base and README, 2026-12-04

Running the supplied prefix encoder on “red echo blue” and “echo red blue” produced identical final feature rows. “blue echo red” retained exactly the same three count coordinates but moved the one-hot last-token coordinate from 23 to 22. Each trace had three rows of 30 features. The pretrained arrays contained 1,104 parameters and greedy generation for the documented red request returned “red <eos>”. Reading tiny_lm.py confirmed that inputs are cumulative prefix counts plus the current final token, transformed by a learned tanh layer before the next-token head. For a repeated red in the prompt and one RED in the reply, the corresponding reward interaction feature was 2. All 240 entries are response counts or count products; labels come separately from the pair generator's uppercase/matching-word rule, which produced 32 pairs. This supports both revised descriptions and limits their scope to generated preferences.

## Independent project and README coverage recheck, 2026-12-04

Reviewed the objective and background, task titles and instructions (t-base, t-mask, t-adapter, t-loss, t-sft, t-preferences, t-evaluate, t-verify), 5 acceptance statements, tests, metrics and extensions alongside the method and fixture evidence above. In a temporary lab copy, ran setup twice around a learner edit and confirmed its preservation. The root verifier ran the reference implementation and returned exactly the 10 declared passing test IDs. Measured metrics: base_exact_match=0, adapted_exact_match=1, exact_match_gain=1, sft_response_loss=0.00477051, reward_pair_accuracy=1. All configured thresholds were met on this run.

The adapter-rank, DPO comparison and arithmetic-checker follow-ups are extensions beyond the trained SFT adapter and separate preference scorer. Evaluation prompts are excluded by the disjoint prompt lists. The rank of BA cannot exceed the adapter rank. The 4 reflection IDs resolve to the project reflection exercises.

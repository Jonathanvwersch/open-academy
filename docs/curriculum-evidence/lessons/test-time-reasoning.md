# Test-time reasoning

| Passage | Occurrence | Evidence and boundary |
|---|---|---|
| TTR-L1 | objective, recap, where_this_fits, ttr-write-the-steps.tldr/explain/worked, summary | Wei et al. §2 Fig. 1 show demonstrations containing intermediate reasoning; Kojima et al. §3 add a zero-shot reasoning cue. The worked prompt illustrates (36−6)/3=10 before presenting the new case. The first rendered diagram/description follow (60−12)/4=12. Fixed weights and extra generated steps allow earlier text to inform subsequent steps. Incorrect steps can propagate. [Wei et al.](https://arxiv.org/pdf/2201.11903) · [Kojima et al.](https://arxiv.org/pdf/2205.11916) |
| TTR-L2 | ttr-vote-on-answers.tldr/explain/worked, answer extraction/counting code, summary | Wang et al.'s abstract specifies sampling multiple reasoning paths and aggregating final answers. The second rendered graphic and its description collect two votes for 12 and one for 15. Executed code returns 12 after normalizing the trailing period. Votes from shared systematic errors can select a wrong answer; tie handling must be specified. [Wang et al., abstract](https://research.google/pubs/self-consistency-improves-chain-of-thought-reasoning-in-language-models/) |
| TTR-L3 | ttr-spend-a-budget.tldr/explain/worked, summary | The third rendered graphic/description make the same output-token allowance visible as 120 or 3×40. In a fresh sample 15,12,15, an exact known-answer checker selects the middle candidate whereas voting yields 15. A shared output-token limit alone does not establish equal total inference cost. Verifier-guided selection at inference leaves weights fixed. Cobbe et al. §2 applies selection to sampled solutions using a learned verifier; the lesson uses a deterministic example. [Cobbe et al.](https://arxiv.org/pdf/2110.14168) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L196 | ttr-write-the-steps | Intermediate statements become additional context for subsequent generated tokens; they may also be incorrect. |
| Bullet 2, L197 | ttr-vote-on-answers | Two independently sampled strings can normalize to the same answer. Majority agreement establishes frequency, not truth. |
| Bullet 3, L198 | ttr-spend-a-budget | With m attempts and a cap n tokens each, mn bounds total generated tokens. Early completion lowers the realized count. |
| Bullet 4, L199 | ttr-spend-a-budget | A checker selects according to its acceptance rule, which can disagree with majority vote; reliability depends on that rule. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/test-time-reasoning.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Independent draws with per-draw success p=.5 give probability 1−.5³=.875 of at least one success in three draws. A selection procedure must identify the good candidate for the user to benefit.

- Opening L13 (“Test-time reasoning uses computation to work…”) → ttr-write-the-steps, L27 (“A chain of thought is a sequence of intermediate reasoning steps…”).
- Opening L15 (“Generating one direct answer uses some…”) → ttr-spend-a-budget, L156 (“A generation budget is a limit on the total number of new tokens…”).
- Recap L7, prompting. Changing instructions, examples or context changes the conditioned next-token distribution with the deployed weights fixed. [Prerequisite lesson](../../../content/lessons/prompting.yaml).
- Recap L9, rl-verifiable-rewards. An exact-answer checker maps the parsed output to a score. It can check an answer while remaining insensitive to the quality of an ungraded derivation. [Prerequisite lesson](../../../content/lessons/rl-verifiable-rewards.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| ttr-write-the-steps | L21 → L27, L22 → L44, L23 → L70 | L32, The model reply moves from 60 rows through removing 12 duplicates to… (visible labels include 60 rows, 12 per file, Divide by 4) |
| ttr-vote-on-answers | L81 → L87, L82 → L113, L83 → L114 | L96, Three replies end in 12, 15 and 12. The first and third arrows go to… (visible labels include Reply 1: 12, Reply 3: 12, 15 gets 1 vote) |
| ttr-spend-a-budget | L150 → L156, L151 → L156, L152 → L187 | L159, Two rows show the same 120-token budget. The top row is one block of… (visible labels include One attempt: 120 tokens, 40 tokens, 40 tokens, 40 tokens) |

# Supervised fine-tuning

| Passage | Occurrences and checks |
| --- | --- |
| SFT-L01, Ouyang et al. §3.5 and Fig. 2; TRL SFTTrainer, supported formats | Objective, prerequisite recap, introduction, sft-example-responses.tldr, explain “From continuing text to answering”, “Marking who is speaking”, “Limitations”, worked 1–3, summary and SVG 1. Demonstration examples fit model weights on desired responses conditioned on prompts. Role and end tokens identify the training format; at inference the target is generated from the formatted prompt. The rendered diagram orders pretrained model, demonstration/update and increased demonstration likelihood. Generalization to the novel prompt is an evaluation question. [Paper](https://arxiv.org/pdf/2203.02155v1#page=8) · [Trainer](https://huggingface.co/docs/trl/sft_trainer) |
| SFT-L02, TRL SFTTrainer, “Train on completion only” | sft-response-loss.tldr, explain “Choose which prediction losses count”, “Average the selected losses”, “Keep the prompt in the input”, worked 1–3, Python, summary/Next and SVG 2. The rendered mask aligns (0,0,1,1) with the/cat/sat/on as targets. Causal next-token indexing shifts which output predicts each target; excluding prompt-target losses does not remove the conditioning prompt. Unit weights on the last two losses give (ln 2+ln 4)/2=1.03972077. Executing the snippet returned 1.04 and skipped the None slot. The selected-count denominator requires a positive count. Completion-only masking is a training choice. The next course entry is eigen-svd. [Documentation](https://huggingface.co/docs/trl/sft_trainer) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L171 | sft-example-responses | Fitting demonstrated completions can increase likelihood of an erroneous demonstration too. The data define the training target. |
| Bullet 2, L172 | sft-example-responses | Role markers and termination tokens specify the serialized conversation that determines conditioning context. |
| Bullet 3, L173 | sft-response-loss | The first response target uses logits at the preceding position, even if that position is a prompt token. Masked prompt targets still supply context. |
| Bullet 4, L174 | sft-response-loss | Dividing by the selected target count defines the mean. A zero count needs a skip or explicit handling. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/sft.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. With response-only loss, prompt tokens enter the conditioning context but only labeled response predictions contribute directly to the objective.

- Opening L10 (“Supervised fine-tuning (SFT) continues training…”) → sft-example-responses, L46 (“Supervised fine-tuning (SFT) is further training on…”).
- Opening L12 (“SFT pairs requests with example answers called…”) → sft-example-responses, L24 (“A pretrained language model predicts the next token, a piece of…”).
- Recap L6, pretraining. Pretraining predicts the next corpus token, then a supervised response objective changes the relative weight of selected response tokens. Weights inherited from pretraining are the fine-tuning starting point. [Prerequisite lesson](../../../content/lessons/pretraining.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| sft-example-responses | L18 → L58, L19 → L50, L20 → L28 | L31, A pretrained model enters training with a prompt and desired… (visible labels include Pretrained model, Train on prompt +…, Update the model's…, Example responses become…) |
| sft-response-loss | L83 → L122, L84 → L118, L85 → L89 | L96, Four input tokens are the, cat, sat, on. The prompt words the and cat… (visible labels include Prompt, 0, Select the two response…) |

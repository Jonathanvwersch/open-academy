# encoder-decoder grader review

[Recorded blind answers](encoder-decoder-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `ed-enc-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Encoder blocks return one contextual hidden vector per token; a prediction head maps those vectors to vocabulary scores.
- `ed-enc-reason` — Submitted a, b, c, d. Only a earned credit. Field review: Bidirectional access lets position 2 use position 3's context, without exposing the masked original word.
- `ed-enc-unchanged-length` — Blind 12. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Three output positions times four entries per vector.
- `ed-enc-mask-transfer` — Submitted a, b, c, d. Only a earned credit. Field review: Adding causality removes the right context but keeps both earlier sources and the diagonal.
- `ed-enc-pick-layer` — Submitted a, b, c, d. Only a earned credit. Field review: Read the hidden vector of the changed middle position. The original target is unavailable in the input.
- `ed-enc-tag` — Submitted a, b, c, d. Only a earned credit. Field review: Only bidirectional access can bring the later verb to the first token across such layers.
- `ed-dec-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Prompt and all previously selected tokens share one growing causal sequence.
- `ed-dec-reason` — Submitted a, b, c, d. Only a earned credit. Field review: The training label is supplied to the loss independently of what the hidden state can see.
- `ed-dec-input` — Submitted a, b, c, d. Only a earned credit. Field review: The prefix now contains both prompt tokens followed by the generated word.
- `ed-dec-code-row` — Blind 0. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The fourth list entry describes source position 4; it exceeds 3. Python replay printed 0 on the supplied inputs.
- `ed-dec-leak` — Submitted a, b, c, d. Only a earned credit. Field review: A finite zero score has exp(0)=1 positive mass so the future word source can leak into position 2.
- `ed-dec-template` — Blind 15. Checked 12 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Last two queries can read 7 and 8 keys, respectively.
- `ed-cross-basics` — Submitted a, b, c, d. Only a earned credit. Field review: Decoder hidden states query the encoder representations supplying keys and values.
- `ed-cross-reason` — Submitted a, b, c, d. Only a earned credit. Field review: Q and K are unchanged. Only the returned weighted sum changes.
- `ed-cross-code-scores` — Blind 15. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The encoder's second key is 5; dot 3*5 with unit key width gives 15. Python replay printed 12, 15 on the supplied inputs.
- `ed-cross-template` — Blind 5. Checked 6 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Unrounded calculation received credit on 1/6 cases. Field review: Equal scores average the three scalar values: (2+4+9)/3.
- `ed-cross-order` — Submitted a, b, c, d. Only a earned credit. Field review: The causal decoder self-attention first builds target context, cross-attention reads source representations, then the MLP transforms each position.
- `ed-cross-code-width` — Accepted blind source_count and equivalent (source_count). Rejected target_count. All 4 authored spellings accepted. Field review: There are target_count rows; each row needs one cell per encoder source. Executed all 4 accepted spellings in Python. Each produced two rows of five zeros.
- `ed-cross-source-mask` — Submitted a, b, c, d. Only a earned credit. Field review: A direct j>2 mask on source columns blocks document positions 3–5 for decoder query 2.
- `ed-architecture-explain` — Required r1, r2, r3, r4. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Separate source and target streams distinguish T5 from GPT and distinguish cross-attention from an encoder's self-attention.
- `ed-recall-enc-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The block maintains position count and the receptive field includes the full input.
- `ed-recall-enc-contrast` — Submitted a, b, c. Only a earned credit. Field review: Both directions are visible inside a single sequence.
- `ed-recall-enc-training` — Submitted a, b, c. Only a earned credit. Field review: A changed token position leaves a label to reconstruct while retaining both left and right context.
- `ed-recall-dec-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The mask restricts even the parallel training pass while inference extends the same sequence.
- `ed-recall-dec-contrast` — Submitted a, b, c. Only a earned credit. Field review: The GPT-style decoder-only model extends its single stream. BERT encodes and T5 separates source from target.
- `ed-recall-dec-target` — Submitted a, b, c. Only a earned credit. Field review: The position of the sees the observed the and its next label is test.
- `ed-recall-cross-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: This attention direction is distinct from target self-attention.
- `ed-recall-cross-contrast` — Submitted a, b, c. Only a earned credit. Field review: Cross-attention directly connects target query 1 to every unmasked source position, including the final one.
- `ed-recall-cross-formula` — Accepted Q K^T and Q @ K.T. Rejected K Q^T. Field review: Multiplying the target-by-width query matrix by width-by-source transposed keys yields target-by-source scores.
- `ed-review-task-fit` — Submitted a, b, c. Only a earned credit. Field review: BERT's prediction head at the changed position uses bidirectional context. GPT's left neighbor cannot use right context.
- `ed-review-early-source` — Submitted a, b, c. Only a earned credit. Field review: A decoder query reads the fifth encoder key and value; target-side causality does not remove source positions.
- `ed-review-key-count` — Blind 10. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Two target queries times five source keys, distinct from the square self-attention grids. Python replay printed 4, 25, 10 on the supplied inputs.
- `ed-review-block-scores` — Accepted blind j <= t and equivalent t >= j. Rejected j < t. All 10 authored spellings accepted. Field review: Read all and only the sources at or before the query, including equality. Executed all 10 accepted spellings in Python. Each produced [True, True, False, False] for four keys and t=1.

Independent recheck of ed-cross-code-width. With 3 source and 2 target positions, the displayed comprehension makes two rows; [0] * source_count gives each row the three required source-key columns. Choosing target_count yields a 2×2 array. The revised prompt limits the blank to a parameter name.

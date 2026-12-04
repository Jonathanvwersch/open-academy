# LoRA guide evidence

Compared the stored blind responses with the four question IDs, summary prompt, four rubric IDs and all five exemplar sentences. Passage IDs below refer to the linked version and printed page numbers.

| Passage ID and location | Guide fields and finding |
| --- | --- |
| LORA-01, §4.1 p. 4, Eq. 3 and following paragraph | Rationale, claim, contribution, method, exemplar 1–2. Constraining a selected update to BA leaves the base fixed. Low intrinsic rank is a hypothesis for adaptation. Implementation scales the update by α/r. [Original](https://arxiv.org/pdf/2106.09685v2#page=4) |
| LORA-02, §4.1 pp. 4–5, inference paragraph, §4.2 p. 5, practical benefits | Rationale, reading directions, method, limitation, exemplar 3 and 5. A single merged matrix serves one adaptation. Frozen weights save optimizer state and parameter gradients. Mixed-task batching becomes harder specifically when weights are merged. [Original](https://arxiv.org/pdf/2106.09685v2#page=5) |
| LORA-03, §5.5 p. 8, Table 4 | Evidence question, summary, evidence rubric and exemplar 4. GPT-3 adaptation compares WikiSQL, MNLI and SAMSum. The table supports the parameter-count comparison; it does not isolate rank. [Original](https://arxiv.org/pdf/2106.09685v2#page=8) |
| LORA-04, §7.2 p. 10, Table 6 and footnote 6 | Rank sweep, evidence and limitation rubric, exemplar 4. With query and value adapted, r=1 to 64 shows no monotonic gain on the two validation tasks. Query-only WikiSQL benefits from moving from r=1 to 4. The footnote cautions against extrapolation. [Original](https://arxiv.org/pdf/2106.09685v2#page=10) |

Repair the evidence rubric. Its “or” permits Table 4 alone, yet its conjunction also asks for the consequence of increasing rank, which requires Table 6. Credit a correct table-specific conclusion from either table for the summary. Keep both tables in the separate evidence question.

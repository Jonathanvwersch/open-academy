# retrieval-augmented-generation grader review

[Recorded blind answers](retrieval-augmented-generation-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `rag-find-basics` — Submitted a, b, c. Only a earned credit. Field review: Dot products compare the current query vector with each candidate passage vector, not two queries or two passages.
- `rag-find-self-explain` — Submitted a, b, c. Only a earned credit. Field review: Every candidate should be measured against the same question; equal vector widths do not imply identical scores.
- `rag-find-score` — Blind 36. Checked 24 legal parameter combinations with adjacent submissions ±0.01 and 24 authored wrong-answer feedback submissions. Field review: 3*7+5*3=36.
- `rag-find-rank` — Accepted storage and  storage . Rejected network. Field review: Query dots are 5 for network and 8 for storage; max chooses storage. Python replay printed storage on the supplied inputs.
- `rag-find-score-mistake` — Submitted a, b, c. Only b earned credit. Field review: The larger score -2 outranks -5, but a ranking alone cannot establish exact answer support.
- `rag-find-update` — Submitted a, b, c. Only b earned credit. Field review: Replace the edited passage embedding to reflect its new text while keeping unrelated passage embeddings.
- `rag-use-basics` — Submitted a, b, c. Only a earned credit. Field review: The generator conditions on the question and retrieved textual evidence. Scores and vectors belong to retrieval.
- `rag-use-self-explain` — Submitted a, b, c. Only a earned credit. Field review: Naming the passage permits a support check, without retroactively changing its score.
- `rag-use-build` — Submitted a, b, c. Only a earned credit. Field review: Supply both the location question and the actual retrieved sentence identifying Reports.
- `rag-use-missing` — Submitted a, b, c. Only c earned credit. Field review: The passage mentions where to export but gives no file format. Absence of a stated type does not establish that no format exists.
- `rag-use-score-to-prompt` — Submitted a, b, c, d. Only c earned credit. Field review: A scores 6 and B scores 5. With top one, send only A's text alongside the question.
- `rag-use-debug` — Submitted a, b, c. Only b earned credit. Field review: The Security page fact was available in the prompt but the generated Settings claim contradicts it.
- `rag-connect` — Required first, second, third. Optional none. Submitted all required rows, each single omission, and no rows. Field review: This traces retrieval, assembly and grounding separately while permitting an honest response to missing information.
- `rag-find-recall-say` — Required first, second. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The vector and score identify a candidate, but the linked passage is what supplies textual evidence.
- `rag-find-recall-contrast` — Submitted a, b, c. Only a earned credit. Field review: Passage embeddings are reusable as long as their text and encoder are unchanged.
- `rag-find-recall-formula` — Accepted sum and total. Rejected product. Field review: Dot product adds products at matching coordinates.
- `rag-use-recall-say` — Required first, second. Optional none. Submitted all required rows, each single omission, and no rows. Field review: A fixed generator can use newly retrieved content without weight updates.
- `rag-use-recall-contrast` — Submitted a, b, c. Only a earned credit. Field review: Index the new guide and link embeddings to its new text. Neither old text nor an isolated guide title supplies the content.
- `rag-use-recall-support` — Submitted a, b, c. Only c earned credit. Field review: Citation formatting and high ranking cannot establish entailment; read the actual cited assertion.
- `rag-review-top-k` — Submitted a, b, c. Only a earned credit. Field review: Increasing k with fixed ranking preserves rank 1 and adds rank 2, independently of collection storage order.
- `rag-review-query` — Submitted a, b, c. Only a earned credit. Field review: Different query vectors change each query-passage dot, allowing relative ordering to change while the passage collection stays fixed.
- `rag-review-code` — Accepted billing and  billing . Rejected setup. Field review: Dot scores are 3 for setup and 9 for billing, so the second is selected. Python replay printed billing on the supplied inputs.
- `rag-review-instruction` — My blind response marked b. Replaying all three options gave a full credit and b and c zero. Option a uses every supplied passage and reports missing support. Option b invites a guess and c ignores relevant passages beyond the first. The saved blind rationale favored abstaining, but its selected letter was wrong.
- `rag-review-retrieve-more` — Submitted a, b, c. Only a earned credit. Field review: The second-ranked passage states current expiry, so extending the prefix to two supplies the missing evidence.
- `rag-review-assembly` — Submitted a, b, c. Only b earned credit. Field review: Search already returned the right command; adding its passage at assembly fixes the point of failure.

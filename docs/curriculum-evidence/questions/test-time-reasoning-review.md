# test-time-reasoning grader review

[Recorded blind answers](test-time-reasoning-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `ttr-steps-basics` — Submitted a, b, c. Only b earned credit. Field review: The reply explicitly uses the intermediate 80 and halves it to get 40.
- `ttr-steps-worked` — Submitted a, b, c. Only c earned credit. Field review: The split operates on the retained population of 30, so subtraction precedes division.
- `ttr-steps-template` — Blind 27. Checked 60 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: 3*11-6=27.
- `ttr-steps-check-reply` — Submitted a, b, c. Only c earned credit. Field review: The final answer 8 matches (80-24)/7 despite the displayed erroneous intermediate 63 and quotient 9.
- `ttr-steps-new-prompt` — Submitted a, b, c. Only a earned credit. Field review: 66-18=48, then 48/6=8. The removed duplicates and queue count play different roles.
- `ttr-vote-basics` — Submitted a, b, c. Only b earned credit. Field review: Vote over final answers across multiple samples, not full reply likelihood or position in a list.
- `ttr-vote-worked` — Submitted a, b, c. Only c earned credit. Field review: Removing terminal punctuation consolidates equivalent numeric answers into one count.
- `ttr-vote-code` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: billing occurs three times and login twice. Python replay printed 3 on the supplied inputs.
- `ttr-vote-template` — Blind 7. Checked 18 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The normalized winner gets 6+4=10 votes and its rival gets 3.
- `ttr-vote-normalize` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: All three renderings of 64 strip to the same key.
- `ttr-vote-tie` — Submitted a, b, c. Only c earned credit. Field review: Each of the three labels has two votes; a unique winner needs a separate tie rule.
- `ttr-budget-basics` — Submitted a, b, c. Only a earned credit. Field review: Running tests provides independent verification at inference without parameter updates.
- `ttr-budget-worked` — Submitted a, b, c. Only b earned credit. Field review: The checker consults the known reference, so a minority answer can defeat an incorrect plurality.
- `ttr-budget-template` — Blind 190. Checked 36 legal parameter combinations with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: 280-3*30=190 generated tokens remain.
- `ttr-budget-checker` — Blind 3. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: The third reply alone matches the reference 18.
- `ttr-budget-tests` — Submitted a, b, c. Only c earned credit. Field review: Repeated filenames distinguish counting unique names from counting all inputs.
- `ttr-review-steps-wrong` — Submitted a, b, c. Only b earned credit. Field review: 72 minus 16 is 56, not 54; the reported 54 then correctly divides by 6 to give 9.
- `ttr-review-vote-plurality` — Blind 41. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: 41 occurs four times, 17 three times and 23 twice.
- `ttr-review-vote-complete` — Accepted blind counts.get(label, 0) and equivalent counts.get((label), (0)). Rejected counts.get(label,1). All 6 authored spellings accepted. Field review: Read the current count for this label with zero for unseen labels, then add one outside the blank. Executed all 6 accepted spellings in Python. Each produced receipt 2, invoice 1.
- `ttr-review-vote-reset` — Submitted a, b, c. Only b earned credit. Field review: Resetting to one loses multiplicity and makes all observed labels tie.
- `ttr-review-budget-attempts` — Blind 4. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: floor(190/45)=4 with 10 tokens unreserved.
- `ttr-review-budget-allocation` — Blind 75. Checked 1 fixed case with adjacent submissions ±0.01 and 0 authored wrong-answer feedback submissions. Field review: Two independent attempts both fail with chance .25, yielding .75 for at least one success versus .70 for one long attempt.
- `ttr-review-checker-empty` — Submitted a, b, c. Only a earned credit. Field review: Each candidate fails at least one required case, so there is no eligible solution.
- `ttr-review-repeat` — Submitted a, b, c. Only b earned credit. Field review: A header plus two data rows yields 3 if everything is counted and 2 if only data rows are counted.
- `ttr-steps-recall-explain` — Required contents, order. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Intermediate working can still be mistaken and should be checked.
- `ttr-steps-recall-prompt` — Submitted a, b, c. Only b earned credit. Field review: Show the intermediate solution method and final answer on a prior solved example.
- `ttr-steps-recall-check` — Submitted a, b, c. Only c earned credit. Field review: The presence of intermediate calculations makes them inspectable but does not establish correctness.
- `ttr-vote-recall-explain` — Required draw, tally. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Distinct paths to the same answer contribute separate votes; ties need an explicit rule.
- `ttr-vote-recall-clean` — Submitted a, b, c. Only a earned credit. Field review: Punctuation variants of one number are one normalized answer with two votes.
- `ttr-vote-recall-routes` — Submitted a, b, c. Only c earned credit. Field review: Two sampled replies mean two votes for their common extracted answer.
- `ttr-budget-recall-explain` — Required cap, split. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Maximum reserved tokens and actual generated tokens can differ when replies stop early.
- `ttr-budget-recall-check` — Submitted a, b, c. Only a earned credit. Field review: Inference-time checking selects a returned output and does not update the weights.
- `ttr-budget-recall-formula` — Submitted a, b, c. Only a earned credit. Field review: More attempts times the same positive cap raises the maximum possible total; actual output lengths are unknown.
- `ttr-final` — Required steps, vote, check. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Majority support is an empirical frequency, whereas verification depends on the independent rule and its coverage.

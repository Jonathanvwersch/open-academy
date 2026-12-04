# positional-encoding grader review

[Recorded blind answers](positional-encoding-blind.md). All deterministic submissions below use the course grader. Explanation scores use its criterion-based self-check.

- `pe-order-basics` — Submitted a, b, c. Only a earned credit. Field review: Equivariance applies the same permutation to outputs. Invariance would preserve old order.
- `pe-order-worked` — Submitted a, b, c. Only b earned credit. Field review: The cat query's key matches and source values move together. No averaging or slot-tied weight is necessary.
- `pe-order-mixture` — Blind 6. Checked 16 legal parameter combinations with adjacent submissions ±0.01 and 16 authored wrong-answer feedback submissions. Field review: The query stays paired with the same source-value weights: .25*12+.75*4.
- `pe-order-not-invariant` — Submitted a, b, c. Only c earned credit. Field review: Swapping distinct inputs swaps their corresponding outputs without merging them.
- `pe-order-three` — Submitted a, b, c. Only a earned credit. Field review: The output for C goes first, followed by those for A and B, giving (w,u,v).
- `pe-order-position-rule` — Submitted a, b, c. Only b earned credit. Field review: Shared transformations and full access treat slots symmetrically. A causal mask or slot-specific weights breaks that symmetry.
- `pe-add-basics` — Submitted a, b, c. Only c earned credit. Field review: Position is added componentwise, preserving embedding width and content information.
- `pe-add-worked` — Submitted a, b, c. Only a earned credit. Field review: The lexical embedding (0,2) remains fixed, while moving to slot 1 changes its addend to (1,0).
- `pe-add-entry` — Blind 5. Checked 15 legal parameter combinations with adjacent submissions ±0.01 and 30 authored wrong-answer feedback submissions. Field review: Add first coordinates 4+1.
- `pe-add-width` — Blind 36. Checked 32 legal parameter combinations with adjacent submissions ±0.01 and 64 authored wrong-answer feedback submissions. Field review: Three vectors keep 12 coordinates each after addition.
- `pe-add-table-limit` — Submitted a, b, c, d. Only b earned credit. Field review: A learned table for four positions has no fifth row, absent an explicit extension rule.
- `pe-add-waves` — Submitted a, b, c. Only a earned credit. Field review: The deterministic waves are defined at eight positions, whereas training at length four offers no performance guarantee there.
- `pe-add-collision` — Submitted a, b, c. Only c earned credit. Field review: Both sums are (2,1), demonstrating a collision without implying that positions always have no effect.
- `pe-rotary-basics` — Submitted a, b, c. Only b earned credit. Field review: Position rotates pairs in Q and K before scoring; neither normalized weights nor output values enter this operation.
- `pe-rotary-worked` — Submitted a, b, c. Only c earned credit. Field review: For fixed underlying vectors, Q and K both rotating by another quarter-turn preserves their mutual dot.
- `pe-rotary-quarter` — Blind -3. Checked 36 legal parameter combinations with adjacent submissions ±0.01 and 72 authored wrong-answer feedback submissions. Field review: Two quarter turns negate both components.
- `pe-rotary-dot` — Blind -2. Checked 9 legal parameter combinations with adjacent submissions ±0.01 and 9 authored wrong-answer feedback submissions. Field review: Rotating the query to (0,2) and key to (0,-1) gives -2.
- `pe-rotary-shift` — Submitted a, b, c. Only a earned credit. Field review: Moving both by the same displacement preserves the key-minus-query angle for any rotation frequency.
- `pe-rotary-content` — Submitted a, b, c. Only b earned credit. Field review: Relative offset fixes the relative rotation, but its dot product depends on the underlying vectors.
- `pe-rotary-repeat` — Submitted a, b, c. Only a earned credit. Field review: A single quarter-turn frequency repeats every four slots; rotation preserves norm and cannot generally zero a query.
- `pe-connect-order` — Required two-mechanisms, sinusoidal, rotary. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The three constructions distinguish learned and deterministic additive inputs from relative-angle comparisons in the score.
- `pe-recall-order-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Equivariance requires shared transformations and no slot-dependent restrictions.
- `pe-recall-order-contrast` — Submitted a, b, c. Only a earned credit. Field review: Corresponding outputs follow tokens; preserving old order or attaching a position vector describes a different property.
- `pe-recall-order-contrast2` — Submitted a, b, c. Only b earned credit. Field review: A slot-indexed vector explicitly encodes the moved token's new position. Shared projections and content-only mixing have no slot index.
- `pe-recall-add-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: Both mechanisms supply slot-dependent vectors of model width.
- `pe-recall-add-contrast` — Submitted a, b, c. Only c earned credit. Field review: Sinusoids are fixed position functions. A trained slot table is learned encoding and a token-ID lookup supplies lexical content.
- `pe-recall-add-formula` — Accepted + and vector addition. Rejected multiply. Field review: The additive rule preserves model width by summing matching coordinates.
- `pe-recall-rotary-say` — Required r1, r2. Optional none. Submitted all required rows, each single omission, and no rows. Field review: The score combines relative angular offset with vector content.
- `pe-recall-rotary-contrast` — Submitted a, b, c. Only b earned credit. Field review: The position operation precedes score computation and acts on Q and K.
- `pe-recall-rotary-formula` — Accepted sqrt(d_k) and square root of the key width. Rejected d_k. Field review: Rotation preserves the standard square-root-of-key-width scale.

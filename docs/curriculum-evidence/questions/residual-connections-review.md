# Answer-field review for residual-connections

The field paths below are relative to each exercise ID in `content/exercises/residual-connections.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](residual-connections-blind.md).

- `residual-add-basics` · `solution, options[a,b,c]` — Solving x+F=x for F requires the zero vector. Copies would double or cancel x.
- `residual-add-self-explain` · `solution, options[a,b,c]` — Parallel path addition gives 8+(−3)=5. Shortcut itself copies 8.
- `residual-add-feature` · `tolerance, solution, params, answer_expr, common_wrong` — The signed correction is added directly; seed 8−3=5. Returning c omits the shortcut.
- `residual-add-size` · `solution, options[a,b,c]` — A 2×3 matrix maps a 3×1 input to 2×1 output. Reversing dimensions or dropping a column breaks multiplication.
- `residual-add-projection` · `solution, accept` — Projected value is 5; correction −2. Both operand orders of the one required addition and their parenthesized forms yield 3.
- `residual-add-layer-chain` · `tolerance, solution, answer, common_wrong` — Three successive halvings produce 2. Adding original 16 gives 18; 24 misses two halvings.
- `residual-slope-basics` · `solution, options[a,b,c]` — The adjoint g splits into g and 0, hence input adjoint g, not zero or double.
- `residual-slope-self-explain` · `solution, options[a,b,c]` — With parallel paths from the same input, signed contributions sum; serial derivatives would multiply.
- `residual-slope-template` · `tolerance, solution, params, answer_expr, common_wrong` — g(1+s) gives seed 12. Added a constraint separating two wrong pathways: for g=s=2 both gs and g+s gave 4, prompting indistinguishable diagnoses.
- `residual-slope-cancel` · `tolerance, solution, answer, common_wrong` — Output x+7−x is constant. The shortcut slope +4 and residual −4 cancel to zero.
- `residual-slope-complete` · `solution, accept` — Product of arriving adjoint and local derivative is the branch contribution. Either order accepted; final return adds the separate shortcut contribution.
- `residual-slope-relu` · `tolerance, solution, answer, common_wrong` — At negative preactivation ReLU derivative zero stops the signal before it splits; 15 skips this gate and 5 counts shortcut alone.
- `residual-review-correction` · `tolerance, solution, answer, common_wrong` — Target 5 minus copied 9 gives −4. +4 increases the output and 5 makes total 14.
- `residual-review-shrink` · `solution, options[a,b,c]` — For g>0 and small s>0 the slope g+gs exceeds g by the small positive contribution gs.
- `residual-review-code-add` · `tolerance, solution, answer` — Second corrected list entry is −3+4=1. The original print would give −3.
- `residual-review-two-slopes` · `tolerance, solution, answer, common_wrong` — Derivative chain (1+.5)(1−.5) times 8 gives 6. Omitting shortcut contributions yields −2 while skipping second block gives 12.
- `residual-explain` · `solution, rubric[output,shortcut,layers,add], exemplar` — Rubric output x+F plus both incoming contributions g and gF' and their sum matches exemplar and derivation.
- `residual-recall-add-say` · `rubric[copy,sum], exemplar` — Identity copy and component-wise addition match both rubric demands.
- `residual-recall-add-contrast` · `solution, options[a,b,c]` — A 1×2 matrix combines two entries into one. Neither elementwise activation nor identity changes the dimension.
- `residual-recall-add-formula` · `solution, answer, variables` — x+r includes both paths over positive and negative sampled values.
- `residual-recall-slope-say` · `rubric[copy,sum], exemplar` — Incoming g passes through identity and gF' through layers; both reach the same input and add.
- `residual-recall-slope-contrast` · `solution, options[a,b,c]` — The post-addition negative ReLU receives the arriving gradient first. Its zero derivative blocks both paths, whereas addition and identity pass their incoming signals.
- `residual-recall-slope-formula` · `solution, answer, variables` — g(1+s) covers cancellation at s=−1 and zero g as well as all signed variable draws.

Independent correction check for residual-slope-template. A skip branch with derivative 1 and residual branch with derivative s gives incoming slope g(1+s). At g=s=2 the correct slope is 6 while g*s and g+s both equal 4. The revised constraint excludes this shared wrong answer; for g=3,s=2 the correct slope is 9 and the two misconceptions give 6 and 5.

# Independent answers for residual-connections

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `residual-add-basics` — b. x+0=x elementwise.
- `residual-add-self-explain` — c. Addition of correction gives 8−3=5.
- `residual-add-feature` — 5.
- `residual-add-size` — a. P has shape 2×3 for a 3×1 column input and 2×1 output.
- `residual-add-projection` — projected + correction (or reversed).
- `residual-add-layer-chain` — 18=16+16×.5³.
- `residual-slope-basics` — c. g(1+0)=g.
- `residual-slope-self-explain` — a. A shared input has two parallel contributions that add.
- `residual-slope-template` — 12=4(1+2).
- `residual-slope-cancel` — 0 since x+7−x=7 constant.
- `residual-slope-complete` — arriving * derivative (or reversed).
- `residual-slope-relu` — 0 because ReLU at −3 has derivative 0.
- `residual-review-correction` — −4=5−9.
- `residual-review-shrink` — b. g(1+s)>g for positive small s and g.
- `residual-review-code-add` — 1=−3+4.
- `residual-review-two-slopes` — 6=8(1−.5)(1+.5).
- `residual-explain` — y=x+F(x); identity sends g, residual sends gF'(x), combined input gradient g(1+F'(x)).
- `residual-recall-add-say` — Shortcut forwards x unchanged; add F(x) componentwise to produce x+F(x).
- `residual-recall-add-contrast` — c. Learn a 1×2 projection matrix.
- `residual-recall-add-formula` — x+r.
- `residual-recall-slope-say` — Identity route gives arriving slope g, residual route gF', and sum g+gF' at input.
- `residual-recall-slope-contrast` — b. Negative preactivation blocks both paths at the downstream ReLU.
- `residual-recall-slope-formula` — g*(1+s).

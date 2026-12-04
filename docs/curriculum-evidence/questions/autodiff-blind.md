# Independent answers for autodiff

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `ad-recording-basics` — a. Record executed operations, dependencies and derivative-relevant forward values.
- `ad-record-why-save` — a. The local derivative 2e requires the signed pre-square value.
- `ad-record-value` — 4. z=4, e=2, L=4.
- `ad-record-constants` — a. Product depends on w, and x supplies local derivative for w without having its own gradient.
- `ad-record-branch` — a. Eager execution at w>0 traces w×3.
- `ad-record-robot` — a. q affects b both through a and directly, so preserve both edges.
- `ad-reverse-basics` — a. Propagate adjoints backward to compute tracked leaf gradients.
- `ad-reverse-why-multiply` — a. Chain rule dL/dz=4 times dz/dw=3.
- `ad-reverse-gradient` — 8=2(4−2)×2.
- `ad-reverse-update` — a. Weight remains 2 while its gradient slot receives 12.
- `ad-reverse-accumulate` — 2=1+1.
- `ad-reverse-robot` — 54. b=3q and ∂b/∂q=3 gives 2×9×3.
- `ad-modes-basics` — a. Full Jacobian columns from one direction per input; rows from one reverse seed per output after recording.
- `ad-modes-why-two` — a. Separate input seeds for u and v.
- `ad-modes-forward-count` — 4. Each input seed propagates to both outputs.
- `ad-modes-same-slopes` — a. Same (v,u)=(3,2).
- `ad-modes-reverse-count` — 2. One recording forward and one reverse pass.
- `ad-modes-robot` — a. One input seed reaches all three outputs at once.
- `ad-explain` — Trace executed differentiable operations and dependencies, saving values needed by local derivative rules. Seed scalar loss with 1 and propagate backwards multiplying by local partials and summing across paths to parameters. This fills gradient slots; parameter updates are separate.
- `ad-recall-record-say` — Record operations actually executed on tracked values and the dependencies between them. Save needed operand or output values for evaluating local derivatives during reverse traversal.
- `ad-recall-record-contrast` — b. Only actually executed choice appears.
- `ad-recall-record-contrast2` — c. ∂(wx)/∂w=x.
- `ad-recall-reverse-say` — Seed one at scalar loss and propagate derivatives backwards to inputs. Sum adjoint contributions arriving at the same value through distinct paths.
- `ad-recall-reverse-contrast` — c. New slope adds to the existing accumulator.
- `ad-recall-reverse-formula` — 2*(w*x-y)*x.
- `ad-recall-modes-say` — One input seed carries that input's derivatives to all outputs, a Jacobian column. One output seed propagates that output's derivatives to all inputs, a Jacobian row.
- `ad-recall-modes-contrast` — a. Forward 1 vs retained forward plus four reverse sweeps=5.
- `ad-recall-modes-formula` — 1+o.
- `ad-record-squared-input` — b. Signed error e yields 2e.
- `ad-rebuild-before-backward` — c. Re-evaluate loss to build a fresh graph; clearing gradients only empties the leaf slot.
- `ad-mode-count-with-recording` — 3. 1+6 reverse plan vs 4 forward passes.

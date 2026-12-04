# Activation functions

[Goodfellow, Bengio and Courville, ch. 6](https://www.deeplearningbook.org/contents/mlp.html) §§6.1–6.3 discuss affine composition, nonlinear hidden units and common activations.

| Passage and checked fields | Verification |
|---|---|
| act-stacking-stays-straight — tldr L21, explain L25, Feeding one score into another L26, A straight line stays straight L32, figure/accessible description L45, Putting a bend between the layers L93, worked L106 | Composing affine maps gives 3(2x+1)−4=6x−1. Inserting a ReLU instead yields −4 for x≤−0.5, with the original sloped branch above. The endpoints and bend on the first figure agree. |
| act-relu-sigmoid-tanh — tldr L140, explain L145, Why not use the step? L146, Three curves L150, figure/accessible description L155, The three formulas L180, Where each one is used L192, worked L195 | At z=2 the three outputs are 2, .880797, .964028 for ReLU, sigmoid and tanh. At −2 they are 0, .119203, −.964028; at 0 they are 0,.5,0. Curves are bounded for the latter two. The zero derivative convention for ReLU at its kink is an implementation choice. |
| act-slopes —  | Logistic slope s(1−s) peaks at 1/4 and is .045177 at 3. Nudging from 0 to .1 changes output by .024979. Tanh slope 1−tanh² and sigmoid both approach zero at large absolute scores. A negative ReLU preactivation stops the local gradient. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L316 | act-stacking-stays-straight | Composing Wx+b with Vy+c gives VWx+(Vb+c). ReLU applied between them can produce a bend. |
| Bullet 2, L317 | act-relu-sigmoid-tanh | The max formula yields zero at −1, whereas sigmoid and tanh approach their limits without reaching them for finite real inputs. |
| Bullet 3, L318 | act-slopes | At zero sigmoid slope is .25 and tanh slope is 1. ReLU has distinct one-sided derivatives there. |
| Bullet 4, L319 | act-slopes | The sigmoid and tanh derivatives tend to zero as the input magnitude grows. Inactive ReLU paths have zero local derivative under the stated convention. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/activation-functions.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For z=−2,0,3 the ReLU output is 0,0,3. Away from zero its slope is 0 or 1 respectively.

- Opening L13 (“An activation function is the function a neuron…”) → act-relu-sigmoid-tanh, L152 (“The picture plots three such functions against a neuron's score…”).
- Opening L15 (“Why do we need anything new? Real networks feed…”) → act-relu-sigmoid-tanh, L148 (“Training adjusts weights to reduce the loss, a number that…”).
- Recap L7, perceptron. With score w·x+b, a threshold at zero partitions space by a hyperplane; the predicted label depends on the learner's stated tie convention. [Prerequisite lesson](../../../content/lessons/perceptron.yaml).
- Recap L9, derivatives. For f(x)=x² the difference quotient is 2x+h and tends to 2x. The local change is 2xh plus the second-order remainder h². [Prerequisite lesson](../../../content/lessons/derivatives.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| act-stacking-stays-straight | L22 → L73, L23 → L91, L24 → L95 | L45, Output y against input x for two stacked rules. Without anything… (visible labels include −7, max(0, u) between: bends, 1) |
| act-relu-sigmoid-tanh | L141 → L148, L142 → L148, L143 → L214, L144 → L214 | L155, ReLU, sigmoid and tanh plotted against the score z from −3 to 3. ReLU… (visible labels include ReLU, −1, 2) |
| act-slopes | L227 → L233, L228 → L278, L229 → L278 | L240, The sigmoid curve with two tangent lines. At z = 0 the curve is… (visible labels include z = 0: slope 0.25, z, 4) |

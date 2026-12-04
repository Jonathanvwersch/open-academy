# Residual connections

[He et al., §3.2 Eqs. 1–2 and Fig. 2](https://arxiv.org/pdf/1512.03385) distinguishes identity and projected shortcuts.

| Passage and checked fields | Verification |
|---|---|
| residual-add-correction — tldr L22, explain L26, How the two results add L27, figure/accessible description L36, What the layers need to learn L55, When the two outputs have different sizes L59, Where ReLU goes L65, worked L68, Python L87 | The addition requires compatible shapes. The identity example gives (8,3)+(−3,0)=(5,3), and the projection plus branch gives (8−3)+2=7. The first example code printed both. |
| residual-trace-slope — tldr L108, explain L112, The loss slope has two contributions L113, figure/accessible description L124, What happens across many blocks L144, When the slope can still vanish L157, worked L160, Python L179 | Differentiating the bare sum gives arriving slope times (1+F′). For F(x)=−x/3 and arriving gradient 3, the result is 2; the code printed 2. A negative path can cancel part of the shortcut, and a post-add activation changes the derivative. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L197 | residual-add-correction | Setting F(x)=0 makes the identity-shortcut block output x. |
| Bullet 2, L198 | residual-add-correction | A projection with compatible output dimension makes Px and F(x) addable. It can also change values even when F is zero. |
| Bullet 3, L199 | residual-trace-slope | Differentiating the two branches gives g+gF′(x). With a projection the shortcut derivative instead involves Pᵀ. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/residual-connections.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For y=x+F(x), differentiating gives I+J_F. If F=0 the exact identity survives, and if J_F=−I the paths can still cancel.

- Opening L15 (“A residual connection adds the results of two…”) → residual-trace-slope, L117 (“If either term increases by one while the other stays fixed, the…”).
- Opening L17 (“More layers can help an image classifier…”) → residual-add-correction, L63 (“A projection shortcut multiplies the input column vector x by a…”).
- Recap L7, backpropagation. For h=wx and L=h², a reverse pass multiplies the arriving slope 2h by local slopes x or w. If w occurs twice its separate contributions add. [Prerequisite lesson](../../../content/lessons/backpropagation.yaml).
- Recap L9, weight-init-normalization. Ten repeated factors of .5 give 1/1024. Products of local derivatives can similarly shrink gradients, while larger factors can amplify them. [Prerequisite lesson](../../../content/lessons/weight-init-normalization.yaml).
- Recap L11, convolutions. A two-tap kernel (1,−1) on (3,1,0) yields (2,1) by sliding the same weights across adjacent pairs, under cross-correlation convention. [Prerequisite lesson](../../../content/lessons/convolutions.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| residual-add-correction | L23 → L71, L24 → L29, L25 → L75 | L36, Input 6 follows two paths. The blue shortcut brings 6 to the plus… (visible labels include Input: 6, −2, 4) |
| residual-trace-slope | L109 → L171, L110 → L115, L111 → L163 | L124, Read right to left. At output y, g equals dL/dy. The shortcut… (visible labels include dL/dx, Shortcut: g × 1, at output y) |

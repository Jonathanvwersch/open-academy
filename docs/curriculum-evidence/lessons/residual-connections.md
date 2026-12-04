# Residual connections

[He et al., §3.2 Eqs. 1–2 and Fig. 2](https://arxiv.org/pdf/1512.03385) distinguishes identity and projected shortcuts.

| Passage and checked fields | Verification |
|---|---|
| residual-add-correction — tldr L22, explain L26, How the two results add L27, figure/accessible description L36, What the layers need to learn L55, When the two outputs have different sizes L59, Where ReLU goes L65, worked L68, Python L87 | The addition requires compatible shapes. The identity example gives (8,3)+(−3,0)=(5,3), and the projection plus branch gives (8−3)+2=7. The first example code printed both. |
| residual-trace-slope — tldr L108, explain L112, The loss slope has two contributions L113, figure/accessible description L124, What happens across many blocks L144, When the slope can still vanish L157, worked L160, Python L179 | Differentiating the bare sum gives arriving slope times (1+F′). For F(x)=−x/3 and arriving gradient 3, the result is 2; the code printed 2. A negative path can cancel part of the shortcut, and a post-add activation changes the derivative. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

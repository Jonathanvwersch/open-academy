# Generative adversarial networks

[Goodfellow et al., §3 Algorithm 1 and §4.1 Proposition 1 and Theorem 1](https://arxiv.org/pdf/1406.2661)

| Passage and checked fields | Verification |
|---|---|
| gan-two-networks — tldr L22, explain L26, Two functions with opposite jobs L27, figure/accessible description L36, Running the smallest pair by hand L55, How the gradient reaches the generator L61, worked L66 | Given G(z)=3z+2 and D(x)=σ(x−5), real 7 scores .881, z=1 generates 5 scoring .5 and z=0 generates 2 scoring .0474. The source discriminator estimates real membership under the specified real/fake sampling mixture. |
| gan-minimax-game — tldr L89, explain L94, One shared value function L95, The optimal discriminator and the game's equilibrium L111, figure/accessible description L128, worked L152 | For equal prior weighting, maximizing a log d+b log(1−d) gives d=a/(a+b) on their joint support. At equality d=.5 and objective −ln 4. For two homogeneous batches scored .8 on real and .2 on fake the value is 2 ln .8=−.4463. |
| gan-alternating-training — tldr L180, explain L184, Why training alternates L185, How gradients reach the generator L196, worked L207, Python L229 | Starting with zero D parameters produces real/fake output .5; its gradient for the weight is 2, bias 0. Step .5 yields w_d=1. With frozen weights, the input path still differentiates, sending −.5 to generator bias, updated to .25. Code printed (1,0,.25). |
| gan-training-failures — tldr L264, explain L268, Why the minimax generator gradient vanishes L269, figure/accessible description L282, Mode collapse and other limitations L300, worked L305 | At score −3, σ=.04743 so the minimax score slope is −.04743 and non-saturating slope −.95257; at zero both are −.5. Generator collapse concerns lost diversity; these derivatives describe signal strength, not a universal cure. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

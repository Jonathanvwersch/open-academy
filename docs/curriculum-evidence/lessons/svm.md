# Svm

[James et al., ch. 9, margins, kernels and hinge loss](https://hastie.su.domains/ISLR2/Slides/Ch9_Support_Vector_Machines.pdf)

| Passage and checked fields | Verification |
|---|---|
| svm-score-distance — tldr L22, explain L26, Which class does the score predict? L27, From scores to distances L35, A line for support tickets L51, figure/accessible description L58, worked L76 | At (7,2) positive-label functional margin 6 divided by weight norm 2 gives signed distance 3; boundary lies at x₁=4. |
| svm-hard-margin — tldr L102, explain L106, Which line leaves more room? L107, figure/accessible description L116, A rule for choosing weights L145, When no line separates the classes L153, worked L156 | Closest opposing training locations 2 and 6 admit midpoint boundary 4 with geometric half-margin 2. Canonical score (x₁−4)/2 is ±1 at the supports. |
| svm-soft-margin — tldr L182, explain L187, A price for falling short L188, figure/accessible description L197, Balance gap width against hinge loss L219, worked L227 | Hinge loss max(0,1−yz) is zero beyond the correct edge. With C=1/16 the wider candidate costs 13/64 vs 1/4; at C=1/4 it costs 23/32 vs 5/8, reversing the choice. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

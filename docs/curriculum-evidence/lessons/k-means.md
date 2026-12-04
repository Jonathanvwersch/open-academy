# K means

[James et al., ch. 12, PCA, variance explained, clustering objective and algorithm](https://hastie.su.domains/ISLR2/Slides/Ch12_Unsupervised_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| km-score-groups — tldr L19, explain L23, What goes into the score L24, Add the squared distances L32, figure/accessible description L43, worked L58, Optional: compare points within each group L75 | Within {0,2} the squared distances to mean 1 sum to 2. The sum over all ordered squared pair distances is 8, divided by group size gives 4, twice the center-based objective. |
| km-assign-update — tldr L95, explain L99, Assign each point to a centre L100, Move each centre to its mean L104, figure/accessible description L123, worked L141, Python L165 | Assigning to 0 and 7 yields groups {0,2} and {7,15}, whose means are 1,11. The executed update matches. |
| km-compare-runs — tldr L196, explain L200, Repeat until the groups stay the same L201, Starting centres can change the result L211, figure/accessible description L218, worked L240 | Starting 0,7 reaches distortion 2+32=34. Starting 0,15 reaches {0,2,7} and {15}, with distortion 9+1+16=26. Both assignments are stable. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

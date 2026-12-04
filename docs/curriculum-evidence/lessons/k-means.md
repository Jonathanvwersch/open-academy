# K means

[James et al., ch. 12, PCA, variance explained, clustering objective and algorithm](https://hastie.su.domains/ISLR2/Slides/Ch12_Unsupervised_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| km-score-groups — tldr L19, explain L23, What goes into the score L24, Add the squared distances L32, figure/accessible description L43, worked L58, Optional: compare points within each group L75 | Within {0,2} the squared distances to mean 1 sum to 2. The sum over all ordered squared pair distances is 8, divided by group size gives 4, twice the center-based objective. |
| km-assign-update — tldr L95, explain L99, Assign each point to a centre L100, Move each centre to its mean L104, figure/accessible description L123, worked L141, Python L165 | Assigning to 0 and 7 yields groups {0,2} and {7,15}, whose means are 1,11. The executed update matches. |
| km-compare-runs — tldr L196, explain L200, Repeat until the groups stay the same L201, Starting centres can change the result L211, figure/accessible description L218, worked L240 | Starting 0,7 reaches distortion 2+32=34. Starting 0,15 reaches {0,2,7} and {15}, with distortion 9+1+16=26. Both assignments are stable. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L278 | km-score-groups | The center criterion sums squared Euclidean distance to the assigned mean. No square root is taken. |
| Bullet 2, L279 | km-assign-update | For fixed centers each point minimizes its own cost with a nearest assignment. For a nonempty fixed group, differentiating its SSE gives the mean. |
| Bullet 3, L280 | km-compare-runs | Stable assignments reproduce their means; the two runs in the lesson end at costs 34 and 26, so 26 wins among those runs. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/k-means.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. A row nearer center 1 than center 2 is assigned to center 1 under squared Euclidean distance. The assigned rows' arithmetic mean minimizes their within-cluster squared error.

- Opening L12 (“K-means clustering puts examples given as…”) → km-assign-update, L102 (“With just a list of starting centres, we first need a grouping.…”).
- Opening L14 (“Each group is called a cluster . Write an app…”) → km-score-groups, L40 (“Let's score two groups of app accounts using just saved-search…”).
- Recap L6, vectors. Subtracting components of (1,2) from (4,6) gives (3,4), whose norm 5 is their Euclidean distance. [Prerequisite lesson](../../../content/lessons/vectors.yaml).
- Recap L8, what-is-ml. Supervised house-price pairs contain a target price. Clustering on house features alone can use distance without any target prices. [Prerequisite lesson](../../../content/lessons/what-is-ml.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| km-score-groups | L20 → L26, L21 → L61, L22 → L38 | L43, Number line of saved searches. One dark segment connects points at 0… (visible labels include Saved searches, 7, Centre at 11) |
| km-assign-update | L96 → L144, L97 → L144, L98 → L110 | L123, Saved-search counts 0, 2, 7 and 15 on two matching number lines. Top:… (visible labels include Assign with centres at 0…, 15, 15) |
| km-compare-runs | L197 → L206, L198 → L243, L199 → L207 | L218, Two stable groupings of the same saved-search counts. Starting at 0… (visible labels include Final groups after…, 2, 15) |

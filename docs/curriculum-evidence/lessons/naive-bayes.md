# Naive bayes

[Goodfellow, Bengio and Courville, §§3.3–3.9, distributions, conditioning and Gaussian variables](https://www.deeplearningbook.org/contents/prob.html)

| Passage and checked fields | Verification |
|---|---|
| nb-within-class — tldr L19, explain L23, Independent once we know the class L24, Check the assumption within each class L34, When two clues repeat each other L49, worked L52 | The within-class factorization gives (3/4)(2/3)=1/2; unconditional independence is unnecessary. Correlated clues within class can double-count evidence. |
| nb-score-classes — tldr L72, explain L77, From clues to a class score L78, Turn a class score into a probability L84, worked L93 | Unnormalized class scores 1/6 versus 1/12 divide by 1/4 to give 2/3 versus 1/3. |
| nb-learn-counts — tldr L123, explain L127, Counting labelled emails L128, What happens when a count is zero L132, worked L141 | Bernoulli add-one smoothing for four class observations and zero occurrences gives (0+1)/(4+2)=1/6, hence absence 5/6. |
| nb-python-score — tldr L162, explain L166, Encode words as ones and zeros L167, Multiply by one feature probability at a time L173, figure/accessible description L180, worked L194, Python L201 | For observed offer and absent invoice the Bernoulli model includes both factors. The code gives spam, with scores 2/9 vs 3/40. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L234 | nb-within-class | Conditional independence factors the joint evidence likelihood given a class. Marginal independence across classes is unnecessary. |
| Bullet 2, L235 | nb-score-classes | The common denominator P(E) cancels in an argmax, and dividing by the sum gives normalized posterior probabilities. |
| Bullet 3, L236 | nb-learn-counts | Add one pseudo-count to each of two outcomes. With four emails and zero presences, smoothing gives 1/6. |
| Bullet 4, L237 | nb-python-score | An absent binary feature contributes 1−p. Multiplying the correct presence and absence factors gave the code’s spam result. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/naive-bayes.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Under conditional independence within each class, unnormalized class score is prior times the product of class-conditional clue probabilities. Likelihoods of repeated correlated clues can multiply the same evidence twice.

- Opening L12 (“Naive Bayes is a method for predicting which…”) → nb-within-class, L32 (“Whether a word appears is a binary feature because it has two…”).
- Opening L14 (“Naive Bayes treats clues as independent within…”) → nb-within-class, L26 (“The conditional independence assumption says that within a…”).
- Recap L6, bayes-rule. Prior .2, true-positive rate .9 and false-positive rate .15 give posterior .18/(.18+.12)=.6. [Prerequisite lesson](../../../content/lessons/bayes-rule.yaml).
- Recap L8, logistic-regression. Disjoint exhaustive binary labels have probabilities p and 1−p. If one score corresponds to p=.8 the other class has probability .2. [Prerequisite lesson](../../../content/lessons/logistic-regression.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| nb-within-class | L20 → L28, L21 → L26, L22 → L36 | No embedded SVG |
| nb-score-classes | L73 → L82, L74 → L105, L75 → L80, L76 → L107 | No embedded SVG |
| nb-learn-counts | L124 → L144, L125 → L136, L126 → L140 | No embedded SVG |
| nb-python-score | L163 → L208, L164 → L169, L165 → L175 | L180, For the spam class, the running score starts at two fifths, becomes… (visible labels include Spam starts at 2/5, “offer” appears: 2/5 ×…, No “invoice”: 4/15 × (1…) |

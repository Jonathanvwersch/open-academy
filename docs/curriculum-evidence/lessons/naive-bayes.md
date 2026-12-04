# Naive bayes

[Goodfellow, Bengio and Courville, §§3.3–3.9, distributions, conditioning and Gaussian variables](https://www.deeplearningbook.org/contents/prob.html)

| Passage and checked fields | Verification |
|---|---|
| nb-within-class — tldr L19, explain L23, Independent once we know the class L24, Check the assumption within each class L34, When two clues repeat each other L49, worked L52 | The within-class factorization gives (3/4)(2/3)=1/2; unconditional independence is unnecessary. Correlated clues within class can double-count evidence. |
| nb-score-classes — tldr L72, explain L77, From clues to a class score L78, Turn a class score into a probability L84, worked L93 | Unnormalized class scores 1/6 versus 1/12 divide by 1/4 to give 2/3 versus 1/3. |
| nb-learn-counts — tldr L123, explain L127, Counting labelled emails L128, What happens when a count is zero L132, worked L141 | Bernoulli add-one smoothing for four class observations and zero occurrences gives (0+1)/(4+2)=1/6, hence absence 5/6. |
| nb-python-score — tldr L162, explain L166, Encode words as ones and zeros L167, Multiply by one feature probability at a time L173, figure/accessible description L180, worked L194, Python L201 | For observed offer and absent invoice the Bernoulli model includes both factors. The code gives spam, with scores 2/9 vs 3/40. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

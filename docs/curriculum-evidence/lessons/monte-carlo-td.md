# Monte Carlo and temporal differences

[Sutton and Barto, ch. 5, Monte Carlo prediction, and ch. 6, TD prediction and batch updating](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf)

| Passage and checked fields | Verification |
|---|---|
| mc-td-mc-prediction — tldr L18, explain L23, Learning values without a model L24, Two episodes in a ticket pipeline L30, figure/accessible description L37, First-visit and every-visit Monte Carlo L93, Limitations L103, worked L106 | First occurrences of B yield returns 6,3 giving 4.5. Including its later visit adds another 6 for mean 5. Episodic MC observes subsequent rewards through termination. |
| mc-td-incremental-mc — tldr L146, explain L151, Averaging without storing every return L152, Constant-alpha Monte Carlo L166, figure/accessible description L181, worked L217, Python L228 | Updating with step 1/n reproduces the arithmetic mean; inserting return 6 at n=3 into 4.5 gives 5. Constant step .5 instead weights recent observations more; code returned 5 and 4.5. |
| mc-td-td0-update — tldr L265, explain L270, Learning from a single transition L271, TD target, TD error, and bootstrapping L279, figure/accessible description L290, Does bootstrapping converge? L321, worked L326, Python L355 | Starting (1,4,10), online TD(0) with γ=α=.5 gives A=1.5,B=4.5,C=11. The terminal target has no continuation. Code produced these three entries. |
| mc-td-compare-mc-td — tldr L384, explain L388, Online learning, bias, and noise L389, Batch training on eight short episodes L401, figure/accessible description L412, Batch updates and sharing information across states L447, worked L450 | Both batch estimates at B equal 6/8=.75. A occurred only in the return-zero episode, so its batch MC value is 0; the TD fixed point for A is .75. The comparison concerns this empirical batch. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

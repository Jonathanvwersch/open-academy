# Minibatch SGD

[Goodfellow et al., §8.1.3 and §8.3.1](https://www.deeplearningbook.org/contents/optimization.html) relates minibatch gradients and full-data gradients under sampling.

| Passage and checked fields | Verification |
|---|---|
| sgm-average-slopes — tldr L18, explain L22, Choosing the examples for one update L23, figure/accessible description L41, Averaging, then moving L53, Three sizes of batch L74, worked L83 | For the stated mean squared loss, slopes 4 and 0 average to 2 and the single update gives 2.8. Sequential single-example updates generally differ. |
| sgm-count-passes — tldr L105, explain L109, Moving through all four examples L110, figure/accessible description L117, Count the updates L131, Changing the order next time L153, worked L158 | At 2.8 the second pair gives −4.4,−8.4 and mean −6.4, so the epoch ends at 3.44. Two batches consume four examples once. If a remainder batch is retained, the update count rounds up. |
| sgm-choose-size — tldr L180, explain L185, When two batches disagree L186, figure/accessible description L193, Less work, less reliable directions L210, Limitations L222, worked L225 | At the full-data minimizer 4 the lower pair has slope +4 and the upper pair −4; full loss =5+(w−4)² goes to 5.16 after the lower pair. An individual sampled update can increase full loss. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

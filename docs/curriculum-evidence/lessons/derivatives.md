# Derivatives

[Goodfellow, Bengio and Courville, §4.3, gradients and directional derivatives](https://www.deeplearningbook.org/contents/numerical.html)

| Passage and checked fields | Verification |
|---|---|
| der-speed-at-instant — tldr L16, explain L20, Average speed over one second L21, figure/accessible description L34, Shrinking the stretch L58, The definition L70, Estimating with the slope L80, worked L87 | For t² the forward difference quotient at 3 is 6+h. Taking h=1 gives average 7, and taking the limit gives instantaneous 6. |
| der-power-rule — tldr L114, explain L119, A pattern in the slopes L120, figure/accessible description L125, The power rule L146, Numbers in front, sums and constants L155, worked L177, Finding a top or bottom L191 | Differentiating x² gives slopes −2,0,2 and 4 at −1,0,1 and 2. Stationarity alone does not classify extrema. |
| der-exp-log — tldr L221, explain L226, When the input is the power L227, The slope of e to the x L231, figure/accessible description L236, Logarithms undo exponentials L267, worked L277, Logarithm rules and changing base L291 | The slope of exp equals its height, and the slope of ln x is 1/x for x>0. At 4 the latter is .25. |
| der-product-quotient —  | Expanding (u+du)(v+dv) leaves two first-order strips and a second-order corner. For v nonzero, differentiating u/v gives (u′v−uv′)/v². |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

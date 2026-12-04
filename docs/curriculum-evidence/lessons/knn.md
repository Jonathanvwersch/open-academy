# Knn

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| knn-classify — tldr L22, explain L26, Give each neighbour a vote L27, Classifying a support ticket L37, figure/accessible description L42, Breaking ties and skipping the square root L91, worked L96, Python L120 | At (3,3), the three nearest distances 1,2,3 give two routine votes to one urgent. Squaring preserves distance order. Code agrees. |
| knn-regression — tldr L153, explain L157, Average the neighbours' targets L158, Parametric versus non-parametric models L166, figure/accessible description L171, worked L204, Python L220 | Resolution-time code and hand calculation give (42+12+18)/3=24 minutes. The selected neighborhood changes with the query. |
| knn-choose-k — tldr L250, explain L254, How k shapes the decision boundary L255, Choosing k with a validation set L265, figure/accessible description L268, worked L310 | Among candidate k values, 5 minimizes validation error at 12%. Perfect self-prediction at k=1 assumes no conflicting duplicate at zero distance. |
| knn-scaling-limits — tldr L340, explain L344, Why feature scale changes who counts as a neighbour L345, Min-max scaling without data leakage L349, figure/accessible description L358, Limitations of k-NN L392, worked L398, Python L417 | With training min-max statistics the query maps to (.3,.4). Distances .5,.6,.7 choose A, whereas raw distances choose B. Scaling code reproduced the coordinates. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

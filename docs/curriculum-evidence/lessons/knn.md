# Knn

[James et al., ch. 2, prediction and assessment](https://hastie.su.domains/ISLR2/Slides/Ch2_Statistical_Learning.pdf)

| Passage and checked fields | Verification |
|---|---|
| knn-classify — tldr L22, explain L26, Give each neighbour a vote L27, Classifying a support ticket L37, figure/accessible description L42, Breaking ties and skipping the square root L91, worked L96, Python L120 | At (3,3), the three nearest distances 1,2,3 give two routine votes to one urgent. Squaring preserves distance order. Code agrees. |
| knn-regression — tldr L153, explain L157, Average the neighbours' targets L158, Parametric versus non-parametric models L166, figure/accessible description L171, worked L204, Python L220 | Resolution-time code and hand calculation give (42+12+18)/3=24 minutes. The selected neighborhood changes with the query. |
| knn-choose-k — tldr L250, explain L254, How k shapes the decision boundary L255, Choosing k with a validation set L265, figure/accessible description L268, worked L310 | Among candidate k values, 5 minimizes validation error at 12%. Perfect self-prediction at k=1 assumes no conflicting duplicate at zero distance. |
| knn-scaling-limits — tldr L340, explain L344, Why feature scale changes who counts as a neighbour L345, Min-max scaling without data leakage L349, figure/accessible description L358, Limitations of k-NN L392, worked L398, Python L417 | With training min-max statistics the query maps to (.3,.4). Distances .5,.6,.7 choose A, whereas raw distances choose B. Scaling code reproduced the coordinates. |

The objective, prerequisite recaps, introduction and closing summary were read against the passages above. Figures were rendered from the lesson SVGs and inspected with their accessible descriptions.

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L441 | knn-classify | Distance ranking determines the neighborhood; a tie rule is needed at the cutoff when cases tie. |
| Bullet 2, L442 | knn-classify, knn-regression | The example yields two routine votes out of three, or mean target (42+12+18)/3=24 in regression. |
| Bullet 3, L443 | knn-choose-k | A unique query’s training copy has distance zero; conflicting duplicate labels would defeat that simple argument for zero training error. |
| Bullet 4, L444 | knn-scaling-limits | Distances change after training-only min-max scaling; new noisy dimensions can affect neighbor order even after rescaling. |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/knn.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. For three equally weighted neighbors labeled A,A,B the vote is A. Distances, K, scaling and tie rules can change the chosen neighbors or prediction.

- Opening L15 (“A k-nearest neighbours (k-NN) predictor is a…”) → knn-classify, L29 (“Each training example (x_i,y_i) pairs a feature vector x_i with…”).
- Opening L17 (“Linear regression fits one straight-line…”) → knn-regression, L201 (“When the true relationship is curved, a straight line misses it,…”).
- Recap L7, vectors. Euclidean distance between (1,2) and (4,6) is √(3²+4²)=5; zero feature differences add nothing. [Prerequisite lesson](../../../content/lessons/vectors.yaml).
- Recap L9, supervised-learning. A labeled pair (x,y) supplies the target against which the model prediction is scored. New examples need no target for inference. [Prerequisite lesson](../../../content/lessons/supervised-learning.yaml).
- Recap L11, train-test-split. Fitting or selecting a model using test outcomes makes its final test estimate dependent on those outcomes. Keep all learned preprocessing within the training split. [Prerequisite lesson](../../../content/lessons/train-test-split.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| knn-classify | L23 → L97, L24 → L29, L25 → L93 | L42, A 2D plot of five support tickets by error count and retry count,… (visible labels include 0, error count, prediction: routine) |
| knn-regression | L154 → L160, L155 → L201, L156 → L201 | L171, Two side-by-side plots of the same six points forming a U-shaped… (visible labels include Linear regression…, k-NN regression, k = 2…, follows local shape) |
| knn-choose-k | L251 → L257, L252 → L309, L253 → L322 | L268, Plot of training error rate in blue and validation error rate in… (visible labels include 0%, 7, training error) |
| knn-scaling-limits | L341 → L410, L342 → L415, L343 → L410 | L358, Left: unscaled support tickets with message characters on the… (visible labels include Unscaled (characters…, After min-max scaling to…, scaled errors) |

# Answer-field review for maximum-likelihood

The field paths below are relative to each exercise ID in `content/exercises/maximum-likelihood.yaml`. For an option ID, the review covers its text, correct flag, and feedback. Numeric wrong answers include their associated feedback. Read with the [prior independent responses](maximum-likelihood-blind.md).

- `mle-likelihood-basics` · `options[a,b,c], solution` — For discrete flips likelihood is probability of the observations as a function of the guess. A posterior reverses the conditioning; heads fraction is the estimator.
- `mle-likelihood-why` · `options[a,b,c], solution` — For HHT, L=p²(1−p), L′=p(2−3p). Interior candidate 2/3 scores 4/27 vs zero at endpoints. A zero derivative implies neither a zero function value nor a probability of p.
- `mle-sequence-template` · `params, answer_expr, tolerance, solution` — Ordered HTH has likelihood p²(1−p) for every grid value p=k/10. The given decimal grid gives results expressible to three places.
- `mle-fraction-template` · `params, answer_expr, tolerance, solution` — With positive head/tail counts h,t, h/p−t/(1−p)=0 gives h/(h+t). Seed 5/6 rounds to 0.83.
- `mle-not-probability` · `options[a,b,c], solution` — 4/27 is the probability of this sequence given p=2/3. Its complement covers all other sequences under this p. Revised b explains that probabilities about a parameter additionally require a prior.
- `mle-htt-peak` · `answer, tolerance, solution` — L′=(1−p)(1−3p) is positive on (0,1/3) and negative on (1/3,1). Endpoints score zero; rounded winner 0.33.
- `mle-gripper` · `options[a,b,c], solution` — Three successes give L=q³, maximal at one. At 0.5 and 0.75 it is 0.125 and 27/64; revised c compares scores directly.
- `mle-log-basics` · `options[a,b,c], solution` — d ln x/dx=1/x>0. Log preserves order but changes values, e.g. ln 0.5≈−0.693. Its negative reverses optimization direction.
- `mle-log-why` · `options[a,b,c], solution` — For 100 flips, logs around −67 and −69 correspond to tiny products. Summing individual logs bypasses products and preserves ordering; these scores have no unit-sum property.
- `mle-log-rule` · `options[a,b,c], solution` — ln(0.5×0.2)=ln(0.1)≈−2.3026=ln0.5+ln0.2. Neither multiplying logs nor logging the sum yields this value.
- `mle-loglik-template` · `params, answer_expr, tolerance, solution` — At h heads out of ten and p=k/10, log L=h ln p+(10−h)ln(1−p), without a count-order multiplier. Seed six at 0.2 gives −10.55.
- `mle-log-negative` · `options[a,b,c], solution` — −67.3>−69.3, so A assigns these flips higher probability. Revised b avoids implying B has a posterior probability; c restricts finite logs to positive probabilities.
- `mle-underflow` · `options[a,b,c], solution` — 10,000 ln 0.1≈−23025.85. The product underflows binary64 without a zero factor; log scores can distinguish guesses.
- `mle-log-ratio` · `answer, tolerance, solution` — exp(2.3)≈9.97418 gives 10.0 rounded. A ratio of logs or subtracting in the opposite direction answers a different question.
- `mle-centre-basics` · `options[a,b,c], solution` — For fixed variance the minus sign on SSE/(2σ²) makes the sample mean optimal. Fixed data still receive different density values under different centers.
- `mle-centre-why` · `options[a,b,c], solution` — Expansion preserves x²−2xμ+μ² and all x terms. Its slope in μ is −2x+2μ, as in the chain-rule calculation.
- `mle-mean-template` · `params, answer_expr, tolerance, solution` — Offsets −2d,0,5d from m give average m+d throughout the grid.
- `mle-sumsq-template` · `params, answer_expr, tolerance, solution` — Subtracting m+g from m−d,m,m+d yields −(d+g),−g,d−g. Square and sum as keyed; revised solution identifies negative terms as signed deviations.
- `mle-width-cancels` · `options[a,b,c], solution` — Common positive w³ preserves approximate likelihood ranking. Revised b explains all scores tie at w=0. Neither σ nor exact bin probabilities equal w.
- `mle-centre-sigma` · `options[a,b,c], solution` — Both fixed positive spreads give μ̂=101. Penalty divisor grows from 8 to 32 and preserves the minimizing center. Revised b names the actual divisor.
- `mle-centre-gap` · `answer, tolerance, solution` — SSE 18 and 30 give a log advantage (30−18)/8=1.5. Constants cancel.
- `mle-mse-basics` · `options[a,b,c], solution` — Independent zero-mean Gaussian errors with fixed common σ give log L=C−n MSE/(2σ²), hence complete ranking agreement. A perfect fit for just one candidate or an arbitrary noise distribution is insufficient.
- `mle-mse-why` · `options[a,b,c], solution` — Same n=4 and σ give equal 4c. At σ=1, c≈−0.919; neither zero nor small magnitude is necessary for cancellation.
- `mle-mse-template` · `params, answer_expr, tolerance, solution` — Four errors a,−b,c,0 yield (a²+b²+c²)/4; seed is 19/4=4.75.
- `mle-sse-loglik-template` · `params, answer_expr, tolerance, solution` — σ=1 yields penalty SSE/2=nq/2 for all generated n and MSE q. Eight readings at MSE 1 yield 4.
- `mle-outlier` · `options[a,b,c], solution` — Residual magnitude 43 has square 1849. Identical 1/n weighting preserves the 1849:1 contribution ratio.
- `mle-which-model` · `options[a,b,c], solution` — Same n and σ make Q's smaller MSE correspond to greater likelihood, independently of the numerical normalization. Increasing squared error under a fixed Gaussian reduces its density.
- `mle-arm-models` · `answer, tolerance, solution` — SSE A=0.25+0.25+0+1=1.5 vs B=3. Divide the difference by 2×0.5² for the log advantage of 3.
- `mle-explain` · `rubric[likelihood,estimate,mse], exemplar, solution` — Three required criteria and exemplar cover continuous likelihood as a product of densities, its maximizer and log L=C−SSE/(2σ²). Dividing SSE by fixed n leaves the minimizer unchanged.
- `lab-gauss-front-factor` · `options[a,b,c], solution` — Remaining score −SSE/(2σ²) rises strictly for SSE>0 and chooses 6. The true constrained optimum could coincidentally equal 6. Revised b therefore says dropping the term can change which σ wins.
- `lab-gauss-held-out-gap` · `options[a,b,c], solution` — Maximizing log likelihood also maximizes its average on these 200 observations. The two reported scores imply neither a guaranteed training/held-out ordering nor equal scores across parameters.
- `mle-recall-likelihood-say` · `rubric[point1,point2], exemplar` — Both rubric elements distinguish scoring fixed observed flips under guessed p and choosing a maximizer. The exemplar covers both.
- `mle-recall-likelihood-contrast` · `options[a,b,c], solution` — The sequence remains fixed; varying the guessed p allows its probability to change.
- `mle-recall-likelihood-formula` · `answer, variables, solution` — HHT yields p×p×(1−p), 0.125 at p=0.5. Ordered-sequence wording excludes the binomial coefficient.
- `mle-recall-logs-say` · `rubric[point1,point2], exemplar` — Revised point1 and exemplar cover densities as well as discrete probabilities for the general observations in the prompt. point2 gives strict monotonicity and the preserved maximizer.
- `mle-recall-logs-contrast` · `options[a,b,c], solution` — Minimize −ln L to maximize L. The other two directions choose a guess assigning the observations a lowest likelihood. Revised a avoids equating likelihood with probability of a parameter.
- `mle-recall-logs-formula` · `answer, variables, solution` — For h heads and t tails, log L=h ln p+t ln(1−p). The production expression grader recognizes ln as a log alias. Revised solution uses singular head and tail.
- `mle-recall-centre-say` · `rubric[point1,point2], exemplar` — The two criteria and exemplar state the minimized squared deviations and the mean that achieves this.
- `mle-recall-centre-contrast` · `options[a,b,c], solution` — Changing positive fixed σ rescales the sum but preserves its minimizing mean. No specific displacement by σ or shift to an extreme reading follows.
- `mle-recall-centre-formula` · `answer, variables, solution` — Set derivative of SSE to 2(3μ−a−b−c)=0 for (a+b+c)/3.
- `mle-recall-mse-say` · `rubric[point1,point2], exemplar` — The required criteria and exemplar define the mean of squared residuals and independent centered Gaussian noise with fixed common spread. Hence maximizing likelihood minimizes MSE.
- `mle-recall-mse-contrast` · `options[a,b,c], solution` — Tenfold residual magnitude contributes 100-fold squared error. Averaging retains the ratio; the Gaussian tail does not make large standardized deviations common.
- `mle-recall-mse-formula` · `answer, variables, solution` — For readings a,b and corresponding predictions u,v, MSE=((a−u)²+(b−v)²)/2. Sign swaps inside either square leave it unchanged.

Independent recheck. Three independent successes give likelihood q³, so q=.75 yields 27/64 and q=1 yields 1. The parameter remains fixed in this calculation; posterior probabilities need a prior. For a positive likelihood, log is strictly increasing, including on (0,1); −69.3 gives a smaller score than −67.3. A common strictly positive bin width or fixed positive Gaussian variance factor preserves the maximizer; multiplying by zero can tie all candidates. Omitting a factor that depends on the fitted scale can change the optimum, but need not do so for every constrained parameter domain. Squaring signed residuals makes their polarity irrelevant to the MLE Gaussian sum-of-squares criterion. These checks apply to the repaired wordings in the gripper, log, width, center and Gaussian fit items.

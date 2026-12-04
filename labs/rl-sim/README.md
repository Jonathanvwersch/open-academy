# RL policy in simulation

We will train two policies to play a small gridworld game. All computation uses NumPy on a CPU.
After installing NumPy, the lab works offline.

## Setup

Run these commands from the repository root:

```bash
python3 -m pip install -r labs/rl-sim/requirements.txt
python3 labs/rl-sim/setup.py
# edit labs/rl-sim/work/policy.py
python3 labs/verify.py rl-sim
```

Setup copies missing starter files and preserves existing work.
Upload `labs/rl-sim/work/results.json` on the project page.
The verifier trains fresh policies and uses fixed evaluation seeds.

## Environment and notation

Read the provided `environment.py`. The grid has five rows and five columns.
The observed cell index is `row * 5 + column`. Reset draws a start uniformly from states 0 through 23
using `np.random.default_rng(seed).integers(24)`.
The goal is state 24. Actions $a$ are up, right, down and left, numbered 0 to 3.
A boundary action keeps the agent in the same cell and uses one action.
The goal transition gives reward $r_{t+1}=1$. Every other transition gives $-0.02$.
An episode ends at the goal or after 50 actions.
The start is deterministic given the reset seed. Transitions are deterministic.
The policy samples actions with the supplied rng.

The full state includes the cell and the time left. For example, an upward move from the top-left cell ends the episode if it uses the last action. The policy sees only the cell, called `state` in the code. Its feature vector is one-hot with 25 entries. Parameters theta have shape (25, 4).
Multiplying the feature vector by theta selects a row of action logits.
The policy $\pi_\theta(a\mid s)$ is the softmax of that row.
$V^\pi(s)$ is expected discounted return from $s$ under $\pi$.
$Q^\pi(s,a)$ is expected discounted return after taking $a$ in $s$ and then following $\pi$.
Here $s$ in the value definitions includes time left. The advantage is $Q^\pi(s,a)-V^\pi(s)$. We estimate it using sampled returns and a baseline.

## Small functions

1. `action_probs(theta, state)` returns four probabilities. Subtract the
   largest logit before exponentiation. `log_prob` returns the scalar natural
   log probability directly from shifted logits and log-sum-exp. It must stay
   finite when an unlikely action's probability underflows to zero.
2. `collect_episode(env, theta, seed, rng)` resets once and samples actions with
   `rng.choice`. Return three aligned arrays of length $T$. Entry $t$ holds $s_t$,
   $a_t$ and $r_{t+1}$. Record the state before the action. Stop at done.
3. `returns_to_go(rewards, gamma)` computes the return $G_t$ backwards.
   Use $G_t=r_{t+1}+\gamma G_{t+1}$, with $G_T=0$ and discount $\gamma$.
   Empty rewards give an empty array.
4. `grad_log_prob` returns an array shaped like theta. Its active row is
   $\operatorname{one\_hot}(a)-\pi_\theta(\cdot\mid s)$. Every other row is zero.
5. `reinforce_update(theta, states, actions, advantages, eta)` returns a new
   array. Add learning rate $\eta$ times the mean of
   $\hat A_t$ times the log-probability gradient to theta.
   Keep theta unchanged.
6. `ppo_clipped_objective(theta, states, actions, old_log_probs, advantages, c=0.2)`
   returns the mean surrogate and its gradient for ascent.
   The PPO ratio $\rho_t(\theta)$ is the current action probability divided by
   its probability when the batch was collected. Compute it by exponentiating
   the difference between current and old log probabilities.
   The surrogate is the smaller of $\rho_t(\theta)\hat A_t$ and
   $\operatorname{clip}(\rho_t(\theta),1-c,1+c)\hat A_t$.
   Here $c$ is the clip range. The PPO paper calls it $\epsilon$.
   Its gradient is zero when $\hat A_t>0$ and $\rho_t(\theta)>1+c$, or when
   $\hat A_t<0$ and $\rho_t(\theta)<1-c$. Otherwise multiply
   $\rho_t(\theta)\hat A_t$ by the log-probability gradient.
   At a boundary use this latter gradient.
   Check whether a sample is clipped or has zero advantage before exponentiating
   its log ratio. In either case the score and gradient stay finite even when
   the ratio would overflow.
   Average both outputs over the batch. Preserve inputs.

## Provided training and evaluation

The harness runs 100 batches of 12 episodes with discount $\gamma=0.97$.
The one-hot value baseline starts at zero. Before fitting the baseline, it
subtracts the stored value for the visited cell from each return to get the
advantage estimate. After the policy update, each visited cell's value moves
halfway toward that batch's mean return for that cell.
This cell-only baseline pools sampled returns across visits with different amounts of time left.

The lab averages the REINFORCE terms equally over recorded actions. Discounting inside $G_t$ measures rewards from action $t$ onward. The gradient of discounted return from the episode start would also weight that action by $\gamma^t$.

REINFORCE takes one step per batch with learning rate $\eta=8$.
PPO takes six steps with $\eta=2$ and clip range $c=0.2$.
Old log probabilities and advantages stay fixed across those six epochs.
Training seeds are seed * 10000 + episode index. The verifier uses seed 0.
Evaluation uses 100 seeds from 1000000 through 1000099 and stochastic actions.
These held-out seeds select start cells as well as action-sampling sequences.
Training and evaluation share the grid and can visit the same start cells.
No evaluation episode is used for updates.
The metric is mean undiscounted episode return. Zero logits define the random policy.
The random policy must score below zero. Each trained policy must score above
0.5 and improve on random by more than 0.7.
For context, a shortest-path policy scores 0.9438 on these evaluation starts.
From a start at row i and column j, it takes d = 8 - i - j actions and earns
1 - 0.02 * (d - 1).

The ratio probe freezes a single old probability of 0.25 and advantage of 1.
It takes 20 ascent steps with $\eta=0.1$. The final ratio must be between 1.19 and 1.3.
An unclipped update keeps increasing this ratio.
Clipping removes a sample's incentive to move farther. It gives no hard bound
on ratios after arbitrary parameter updates. The probe measures one controlled
batch with small steps. Its slight overshoot is expected.

## Check the checker

```bash
python3 labs/verify.py rl-sim --implementation labs/rl-sim/_solution/policy.py --output labs/rl-sim/work/reference-results.json
python3 labs/verify.py rl-sim --implementation labs/rl-sim/starter/policy.py --output labs/rl-sim/work/starter-results.json
python3 labs/verify.py rl-sim --implementation labs/rl-sim/_solution/buggy.py --output labs/rl-sim/work/buggy-results.json
```

The reference implements all seven functions. The starter raises TODO errors.
The buggy fixture removes PPO clipping. The objective and ratio checks explain
why that changes the update. Each failed run exits nonzero and still writes JSON.
Load errors report every public test ID as failed.
This gridworld benchmark demonstrates policy gradients. Other games need their
own environments and evaluation.

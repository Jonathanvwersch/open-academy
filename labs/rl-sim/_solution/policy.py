import numpy as np


def collect_episode(env, theta, seed, rng):
    """Record s_t, a_t and r_{t+1}, stopping at termination."""
    states, actions, rewards = [], [], []
    state = env.reset(seed)
    done = False
    while not done:
        action = int(rng.choice(theta.shape[1], p=action_probs(theta, state)))
        states.append(state)
        actions.append(action)
        state, reward, done = env.step(action)
        rewards.append(reward)
    return np.array(states, dtype=int), np.array(actions, dtype=int), np.array(rewards)


def returns_to_go(rewards, gamma):
    result = np.zeros(len(rewards))
    total = 0.
    for t in reversed(range(len(rewards))):
        total = rewards[t] + gamma * total
        result[t] = total
    return result


def action_probs(theta, state):
    shifted = theta[state] - np.max(theta[state])
    weights = np.exp(shifted)
    return weights / weights.sum()


def log_prob(theta, state, action):
    shifted = theta[state] - np.max(theta[state])
    return float(shifted[action] - np.log(np.exp(shifted).sum()))


def grad_log_prob(theta, state, action):
    grad = np.zeros_like(theta)
    grad[state] = -action_probs(theta, state)
    grad[state, action] += 1
    return grad


def reinforce_update(theta, states, actions, advantages, eta):
    shifted = theta[states] - theta[states].max(axis=1, keepdims=True)
    probs = np.exp(shifted)
    probs /= probs.sum(axis=1, keepdims=True)
    residual = -probs
    residual[np.arange(len(states)), actions] += 1
    grad = np.zeros_like(theta)
    np.add.at(grad, states, advantages[:, None] * residual)
    return theta + eta * grad / len(states)


def ppo_clipped_objective(theta, states, actions, old_log_probs, advantages, c=0.2):
    """Return mean clipped surrogate and its ascent gradient."""
    shifted = theta[states] - theta[states].max(axis=1, keepdims=True)
    log_probs = shifted - np.log(np.exp(shifted).sum(axis=1, keepdims=True))
    log_ratio = log_probs[np.arange(len(states)), actions] - old_log_probs
    upper_clip = (advantages > 0) & (log_ratio > np.log(1 + c))
    lower_limit = np.log(1 - c) if c < 1 else -np.inf
    lower_clip = (advantages < 0) & (log_ratio < lower_limit)
    active = (advantages != 0) & ~upper_clip & ~lower_clip

    # Scale in log space so an extreme ratio never overflows a finite product.
    weights = np.zeros(len(states))
    weights[active] = np.sign(advantages[active]) * np.exp(
        log_ratio[active] + np.log(np.abs(advantages[active]))
    )
    objective = weights.copy()
    objective[upper_clip] = (1 + c) * advantages[upper_clip]
    objective[lower_clip] = (1 - c) * advantages[lower_clip]
    residual = -np.exp(log_probs)
    residual[np.arange(len(states)), actions] += 1
    grad = np.zeros_like(theta)
    np.add.at(grad, states, weights[:, None] * residual)
    return float(objective.mean()), grad / len(states)

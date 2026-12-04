# Deep Learning concept descriptions and objectives

Reviewed catalog titles, descriptions and the ordered learning objectives for the concepts assigned in the five AI outlines. Each lesson link identifies the specific tasks, source passages, calculations and limitations used to check its catalog entry.

| Catalog ID | Check against the lesson |
|---|---|
| perceptron | The examples compute an affine score and apply a threshold or other activation. The threshold decision surface is a hyperplane when the weights are nonzero. [Lesson passages](lessons/perceptron.md) |
| activation-functions | The ReLU bend and sigmoid derivative show how nonlinear activations change the class of functions. Without them, composed affine layers collapse to one affine map. [Lesson passages](lessons/activation-functions.md) |
| mlp-forward-pass | Matrix rows, biases and elementwise activations are traced through a two-layer network with explicit shapes. [Lesson passages](lessons/mlp-forward-pass.md) |
| computational-graphs | The DAG records dependencies of intermediate values, and local derivatives describe each incoming edge independently of later use. [Lesson passages](lessons/computational-graphs.md) |
| backpropagation | Forward intermediates are reused by reverse accumulation. The lesson and implementation tasks distinguish missing fan-out contributions from overwritten gradients. [Lesson passages](lessons/backpropagation.md) |
| autodiff | Learners inspect a record of primitive operations and their reverse rules. Forward tangent propagation and reverse adjoints answer different cost questions. [Lesson passages](lessons/autodiff.md) |
| pytorch-basics | Despite its historical ID, the catalog title and lesson both describe a plain-Python linear-model training loop. The code clears gradients, predicts, accumulates and updates. [Lesson passages](lessons/pytorch-basics.md) |
| sgd-minibatch | Example gradient averages establish the per-update noise and compute tradeoff. Batch size changes the number of updates per epoch. [Lesson passages](lessons/sgd-minibatch.md) |
| momentum-adam | The lesson computes exponential moving averages of first and raw second moments, bias corrections and the division by the square root plus epsilon. [Lesson passages](lessons/momentum-adam.md) |
| weight-init-normalization | The examples show repeated scale changes across layers and distinguish normalizing a batch feature from normalizing one example across its features. [Lesson passages](lessons/weight-init-normalization.md) |
| debugging-training | Loss curves, single-batch fitting and numerical gradients are diagnostic probes. Several causes can give similar symptoms. [Lesson passages](lessons/debugging-training.md) |
| classification-softmax | Adding a constant to all logits preserves probabilities. The task computes the negative log score of the observed class and the logit gradient. [Lesson passages](lessons/classification-softmax.md) |
| autoencoders | The reconstruction exercise has a shorter code and the game example distinguishes latent next-state prediction by a world model from action choice by a policy. Revised the catalog description accordingly. [Lesson passages](lessons/autoencoders.md) |
| residual-connections | The shortcut must match the residual branch shape before addition. Its derivative and the branch derivative both contribute to the input gradient. [Lesson passages](lessons/residual-connections.md) |
| rnns | The same weight is reused over time. The learner propagates state and accumulates contributions to its derivative across all occurrences. [Lesson passages](lessons/rnns.md) |
| lstm-gru | Direct cell-state and hidden-state paths illustrate how gates can preserve a signal. Retention depends on the gate values. [Lesson passages](lessons/lstm-gru.md) |
| contrastive-learning | Learners compute cosine, temperature-scaled softmax and an anchor loss, then score image embeddings against candidate text embeddings. [Lesson passages](lessons/contrastive-learning.md) |
| vaes | Reparameterized Gaussian sampling allows differentiation of the reconstruction term. The ELBO differs from marginal log likelihood by a nonnegative posterior KL. [Lesson passages](lessons/vaes.md) |
| gans | The alternating update example changes the discriminator and generator separately. A frozen discriminator still passes an input gradient to the generator. [Lesson passages](lessons/gans.md) |
| diffusion-models | The forward noise distribution has a closed form. The toy Python steps use known noise targets and distinguish the deterministic mean from the random reverse sample. [Lesson passages](lessons/diffusion-models.md) |

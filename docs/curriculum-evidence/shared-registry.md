# Shared curriculum and notation registries

The inventory pins content/curriculum.yaml as one record. Its schedule encodes study-minute defaults, subject and course lists order the catalog, default_course selects ML Foundations, and tutor_context is an instruction. These fields do not assert scientific results. The quantitative schedule is six 60-minute days plus one 300-minute day (660 configured minutes a week).

The nine domain descriptions identify covered topics. Math, classical ML and deep learning map to their vector, model-fitting and neural-network lessons; transformers to the tokenization, attention, transformer-block and pretraining lessons; inference to [the reviewed inference catalog](inference-concepts.md); vision to the images and convolutions lessons; RL to [the RL catalog](rl-concepts.md); post-training and research to [the post-training, vision and research evidence](post-training-concepts.md). The corrected memory-bandwidth sentence appears in both the domain and course description.

| Goal ID | Concrete referent |
|---|---|
| g-training | The supervised-learning, loss-functions, gradient-descent, sgd-minibatch and pytorch-basics lessons follow examples through fitting and updates. |
| g-optimization | Loss-functions supplies the objective, backpropagation computes derivatives, and gradient-descent and momentum-adam use them for updates. |
| g-architectures | The three named examples have distinct connectivity: dense hidden layers, shared spatial filters, and transformer attention plus MLP blocks. |
| g-transformer | The char-transformer project requires decoder components and a training run. [Project tasks and checks](projects/char-transformer.md) |
| g-llm-pipeline | Tokenization supplies model inputs; pretraining and supervised fine-tuning cover different training stages. |
| g-paradigms | Supervised-learning introduces examples with target labels and mdp introduces sequential action-dependent transitions and rewards. |
| g-build-eval | linreg-numpy trains a small regression model and checks it on a split. [Project tasks and checks](projects/linreg-numpy.md) |
| g-sim-policy | Changed the robot promise to the actual task. The rl-sim project trains a policy choosing four discrete moves on a 5×5 game grid, with seeded initial cells; it supplies no robot dynamics or actuators. [Project and executed transitions](projects/rl-sim.md) |
| g-papers | Assigned paper guides individually ask about experimental contributions and limitations. The experimental-design topic supplies the baseline and ablation vocabulary. [Guide evidence](papers/) |

Content/notation.yaml is an author-side registry of expression match patterns, suggested wording, and which topics introduce each term. The loader parses it in packages/engine/src/course/load.ts and validate-notation.ts checks matches against prerequisites, producing author diagnostics. It does not supply learner-facing term definitions. The registry’s automated prerequisite test and semantic checks of the corresponding learner passages serve different purposes.

Independent g-sim-policy recheck on 2026-12-04 ran the provided gridworld and reference PPO policy: seed 1234 started at cell 23, a right move reached terminal cell 24 with reward 1, and two training batches with seed 4 changed 88 entries of the 25×4 action-logit table.

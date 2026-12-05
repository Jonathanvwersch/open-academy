declare const __ACADEMY_COURSE_ENTRIES__: Record<
  string,
  {
    entrySkills?: Array<{ skill: string; topicId?: string; courseId?: string }>;
    outcomes?: string[];
  }
>;
export const courseEntries =
  typeof __ACADEMY_COURSE_ENTRIES__ === 'undefined'
    ? ({} as typeof __ACADEMY_COURSE_ENTRIES__)
    : __ACADEMY_COURSE_ENTRIES__;
type PublicCourse = {
  id: string;
  title: string;
  description: string;
  units: { title: string; topics: string }[];
};

export const publicCourses: PublicCourse[] = [
  {
    id: 'ml-foundations',
    title: 'Machine Learning Foundations',
    description: 'Fit models to data and test how well they predict on new examples.',
    units: [
      {
        title: 'ML fundamentals',
        topics:
          'Supervised learning, linear regression, loss functions, gradient descent and train and test splits, with the vectors, matrices and derivatives they use.',
      },
      {
        title: 'Probability and classification',
        topics:
          'The Gaussian, maximum likelihood, logistic regression and cross-entropy, softmax for many classes, and evaluation metrics.',
      },
    ],
  },
  {
    id: 'deep-learning',
    title: 'Deep Learning',
    description: 'Write a training loop in Python and learn how to spot and fix overfitting.',
    units: [
      {
        title: 'Neural networks',
        topics:
          'Neurons, activation functions, layers and the forward pass, computational graphs, backpropagation, automatic differentiation and training loops.',
      },
      {
        title: 'Deep learning practice',
        topics:
          'Minibatches, momentum and Adam, initialization and normalization, overfitting and regularization, debugging training runs, convolutional networks and autoencoders.',
      },
    ],
  },
  {
    id: 'transformers-llms',
    title: 'Transformers and LLMs',
    description:
      'Follow how a transformer processes text, then learn how language models are trained and fine-tuned.',
    units: [
      {
        title: 'Transformers and LLMs',
        topics:
          'Tokenization, embeddings, attention and multi-head attention, positional representations, transformer blocks, causal masking, language modelling, mixture of experts and pretraining at scale.',
      },
      {
        title: 'Post-training LLMs',
        topics:
          'Supervised fine-tuning, LoRA, reward models from preferences, RLHF, DPO, reinforcement learning with verifiable rewards, reward hacking and evaluating LLMs.',
      },
    ],
  },
  {
    id: 'llm-inference',
    title: 'LLM Inference',
    description:
      'Learn why generating tokens gets slow and how techniques like KV caching speed it up.',
    units: [
      {
        title: 'Inference',
        topics:
          'Measuring inference, prefill and decode, memory-bound and compute-bound work, GPUs, the KV cache, fast attention kernels, quantisation, speculative decoding, serving and ML compilers.',
      },
    ],
  },
  {
    id: 'reinforcement-learning',
    title: 'Reinforcement Learning',
    description: 'Train agents in simulation and see how different rewards change what they learn.',
    units: [
      {
        title: 'Reinforcement learning',
        topics:
          'Markov decision processes, policies and returns, value functions and Bellman equations, Q-learning, exploration, deep Q-learning, policy gradients, PPO, reward design and simulation environments.',
      },
    ],
  },
  {
    id: 'maths-for-ml',
    title: 'Mathematics for Machine Learning',
    description: 'Study the linear algebra, calculus and probability behind machine learning.',
    units: [
      {
        title: 'Linear algebra',
        topics:
          'Vectors, dot products and cosine similarity, matrices, determinants, inverses and linear systems, rank and span, orthogonality and projections, eigenvalues and the SVD.',
      },
      {
        title: 'Calculus',
        topics: 'Derivatives, partial derivatives, the chain rule and gradient vectors.',
      },
      {
        title: 'Probability and statistics',
        topics:
          'Probability, mean and variance, the Gaussian distribution, maximum likelihood, and entropy, cross-entropy and KL divergence.',
      },
    ],
  },
];

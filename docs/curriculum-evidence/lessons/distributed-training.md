# Distributed training

Reviewed all four rendered SVGs, their accessibility labels and the independently executed Python snippets. Numbers assume the model-state layout, equal shard sizes and idealized schedule stated in the lesson.

| Passage | Occurrences and checks |
| --- | --- |
| DT-L01, Rajbhandari et al. §3.1, mixed-precision Adam accounting; Llama 3 model table; NVIDIA H100 specifications | Objective, recaps, introduction, dt-memory.tldr, explain “What stays in memory”, “Count the bytes per parameter”, “What this estimate leaves out”, worked 1–2, code and summary. A 2-byte working weight and gradient, 4-byte master weight and two 4-byte moments use 16 bytes per scalar. At 2M weights the code prints 32,000,000. At 70B parameters model state alone is 1,120 GB in decimal units. NVIDIA lists an 80GB H100. Activations and temporary buffers can increase peak memory. [ZeRO](https://arxiv.org/pdf/1910.02054#page=6) · [Llama 3](https://arxiv.org/pdf/2407.21783#page=2) · [H100](https://www.nvidia.com/en-us/data-center/h100/) |
| DT-L02, ZeRO §§4–6 | dt-data.tldr, explain “A copy for each worker”, “How workers share the result”, “When a copy is too large”, worked 1–3, SVG 1 and summary. Replicated workers aggregate local gradients before matching updates. With equal counts, ([2,6]+[4,2])/2=[3,4]. The table correctly sends component sums 6 and 8 to different workers, then all-gathers the complete sum before averaging. Executed code produced [3.0, 4.0]. If counts differ, a mean of means needs weights equal to local sample shares. [ZeRO](https://arxiv.org/pdf/1910.02054#page=8) |
| DT-L03, ZeRO §§4–6 and Fig. 1 | dt-shard.tldr, explain “What each worker keeps”, “How a worker runs a layer”, “What still takes space”, worked 1–3, SVG 2 and summary. Successive stages partition optimizer state, gradients and working parameters. In the pictured gather, left/right pieces become a full pair on both workers. For 2M parameters across two devices, 4+4+24/2=20 MB, 4+(4+24)/2=18 MB and 32/2=16 MB. These are persistent state counts; assembling a layer temporarily increases use. At 70B and 32 workers, 1,120/32=35 GB per device before transient costs. The code printed the three values in bytes. [Paper](https://arxiv.org/pdf/1910.02054#page=8) |
| DT-L04, Megatron-LM §3.1 and GPipe §2 | dt-model.tldr, explain “Two ways to divide the work”, “Send small batches through layers”, “The time spent waiting”, worked 1–2, gradient example, code, decision paragraph and summary/Next. Input (2,1) dotted with columns (1,1),(2,0) gives (3,4), matching SVG 3. Elementwise ReLU can run separately; a joint softmax denominator requires information from both. SVG 4 gives A/B/C/wait for stage 1 and wait/A/B/C for stage 2. Each works m slots in m+p−1 total. Idle fractions for two stages are 1/2 at m=1 and 1/4 at m=3. GPipe's forward and backward fill/drain assumptions and transfer costs delimit this arithmetic. Token-weighted averaging of gradients 2 and 6 at counts 1 and 3 gives 5. The code printed 0.5 and 0.25. SFT follows in the course. [Megatron-LM](https://arxiv.org/pdf/1909.08053#page=4) · [GPipe](https://arxiv.org/pdf/1811.06965#page=4) |

## Closing summary claims

| Summary occurrence | Worked or source passage above | Independent check |
|---|---|---|
| Bullet 1, L332 | dt-memory | N entries at b bytes per permanent model state give Nb. Activations depend on the execution schedule and require additional space. |
| Bullet 2, L333 | dt-data | Combining individual gradients with a consistent averaging convention gives each replica the full-batch gradient for equal batch sizes. |
| Bullet 3, L334 | dt-shard | The stages partition optimizer state, then gradients, then parameters; a stage-3 worker temporarily needs the working layer weights. |
| Bullet 4, L335 | dt-model | Splitting matrix operators and splitting consecutive layers distribute different quantities. With equal stage times and free transfers, each stage is busy m slots out of m+p−1 in each pass, leaving idle fraction (p−1)/(m+p−1). |

## Opening, recap and knowledge-point locators

Line numbers refer to the [lesson YAML](../../../content/lessons/distributed-training.yaml). The TLDR pairs give a line for each bullet and a nearby explanation or worked passage in the same knowledge point. The checks above give the source, derivation and conditions for the passage.

The opening’s main claim can be checked directly. Averaging equal-sized workers' mean gradients gives the global minibatch mean. Splitting parameters instead changes the communication pattern and local residency.

- Opening L15 (“Distributed training divides the work of…”) → dt-shard, L164 (“Sharding divides stored values into pieces called shards , each…”).
- Opening L17 (“Training can exceed one GPU's memory for…”) → dt-model, L247 (“Model parallelism assigns different pieces of a model's…”).
- Recap L7, pretraining. The dense decoder estimate 6ND counts approximate forward and backward training FLOPs for N active parameters across D tokens. It omits other costs and changes under sparse activation. [Prerequisite lesson](../../../content/lessons/pretraining.yaml).
- Recap L9, momentum-adam. Adam accumulates first and second raw gradient moments. For a constant nonzero gradient g, the bias-corrected moments are g and g². [Prerequisite lesson](../../../content/lessons/momentum-adam.yaml).
- Recap L11, sgd-minibatch. A batch of two gradients +4 and −2 averages to +1. Updating with its negative direction differs from following either single-example gradient. [Prerequisite lesson](../../../content/lessons/sgd-minibatch.yaml).

| Knowledge point | TLDR bullet line → supporting passage line | Figure and accessible-description occurrences |
|---|---|---|
| dt-memory | L23 → L29, L24 → L31, L25 → L70 | No embedded SVG |
| dt-data | L84 → L90, L85 → L96, L86 → L90 | L103, Worker 1 starts with gradient entries 2 and 6 and worker 2 with 4 and… (visible labels include Worker 1, After reduce-scatter, [6, 8]) |
| dt-shard | L158 → L174, L159 → L198, L160 → L192 | L181, Before the layer, worker 1 holds the left weight shard and worker 2… (visible labels include Worker 1, [·, right], [left, right]) |
| dt-model | L241 → L247, L242 → L263, L243 → L267 | L252, Both workers receive input row (2, 1). Worker 1 pairs it with weight… (visible labels include Same input row: (2, 1), Column: (2, 0), All-gather gives both…); L276, A four-slot timeline for two stages. Stage 1 runs A, B, C, then… (visible labels include Slot 1, C, C) |

# Final five-course learner simulation

The direct memory driver loaded a copy of the corrected curriculum tree `d075df137c1819d52861ab2953eb4166cf8fac82`. A recursive comparison against the committed content directory found no differences. All three profiles ran with a 500-day cap. Each used its default seed and the same course order.

| Profile | Seed | ML foundations | Deep learning | Transformers and LLMs | LLM inference | Reinforcement learning | Observed invariant violations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| diligent | 3588498683 | 38 | 60 | 101 | 116 | 135 | 0 |
| average | 392081960 | 54 | 113 | 196 | 228 | 259 | 0 |
| placement | 893222784 | 58 | 91 | 163 | 183 | 222 | 0 |

Numbers in the five course columns give the simulated day on which the profile finished each course. The simulator exercises the scheduler, content loader, and progression rules with synthetic learners and a simulated grader. The [evidence ledger](README.md) records the separate factual and grading reviews.

To reproduce from the repository root after building the engine, run the following for each profile, replacing `diligent` and the output directory as needed.

```sh
node packages/engine/dist/cli/index.js simulate content --profiles diligent --courses ml-foundations,deep-learning,transformers-llms,llm-inference,reinforcement-learning --days 500 --out /tmp/academy-diligent-report
```

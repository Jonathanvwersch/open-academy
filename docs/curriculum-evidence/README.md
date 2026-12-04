# AI curriculum evidence ledger

**Audit open.** The recorded main revision is `c447170daf401fdfaf3adcffb4eee52dbccdc8f8`. The working branch `fix/ai-factual-recheck` also contains corrections from `24417b44`. Keep original findings and label evidence for revised wording separately.

[inventory.tsv](inventory.tsv) indexes 9,124 source blocks at the baseline. The key is the repository path and selector. The SHA-256 digest identifies the exact YAML value (canonical JSON) or lab file bytes. Use `git show <revision>:<path>` to recover the passage. An exercise selector includes its nested options, rubrics, answers and all other fields. A lesson step selector indexes a single field including any embedded diagrams or captions. The shared registries are conservatively included whole. Reproduce the index with [inventory.py](inventory.py).

**Default status is unexamined.** File presence, a successful simulation, previously passing tests and a matching digest cannot close any claim. Evidence records must identify which exact nested fields and passages they support. A partially reviewed block stays open. When the text changes, reconcile both the corrected passage and other occurrences against the pinned inventory. Check learner-visible UI text generated from content when tracing a passage to its rendered surface.

## Working files

- [Blind question exporter](blind-question.mjs) prepares single-topic concrete assessment packets without keys, rubrics, answer feedback or solutions. Use a new reviewer and save independent reasoning before revealing those fields. A concrete template draw is only the first pass; verify its mathematical rule and valid domain at reveal.
- [Paper review](papers/) holds reviewer answers and source checks. Use the status of individual claims, including any pending repairs.
- [Workflow review](workflow.md) documents the authoring changes.
- [Inference probe](inference-probe.py) reproduces the fitted-parameter, quantization, incremental-attention and affine-chain checks for the inference project. Run from the repository root.
- Multistep and individual assessment reviewers are recording their work in this directory. Reconcile their coverage by ID before marking a collection complete.

## Inference project evidence recorded this pass

| Exact occurrence on corrected branch | Evidence |
| --- | --- |
| `labs/inference-engine/README.md` opening sentence, “fixed random position embeddings” and “fitted character prediction head” | `decoder.py:Decoder.__init__` and `workload`. After fitting, seeded initial positions, token embeddings and projections match exactly; at least one head weight changes. |
| README task 1, query–key scaling and prefix cache; project `tasks.cache.md` | The probe recomputes each final row from individual dot products divided by the square root of head width and a normalized weighted sum. Logits and both cached matrices agree at all 64 supported prefix lengths, starting from an empty cache. |
| README task 2; project `tasks.timing.md`, labels `full_ttft_ms` and `cached_ttft_ms` | `verify.py:benchmark` times logits for the first 16 tokens; decode calls consume the next 16 supplied tokens. Neither timed function samples a token or sends one to a client. `timed` warms up once and reports the median of five measurements. |
| README task 3, rounding and zero column | `_solution/engine.py:quantize` uses the column maximum absolute value divided by 127, falling back to scale one. An input column with maximum 127 maps 3.1 to 3, 2.5 to 2 and 3.5 to 4; the all-zero column in the probe has scale one. |
| README task 4, composing scalar additions and multiplications; project `tasks.fuse.md` | For an accumulated affine map ax+b, adding c replaces b with b+c and multiplying by c replaces both coefficients with ca and cb. Initial coefficients (1,0) give the identity. A fixed two-operation chain matched 1.5−x/8 at 33 inputs. |

These rows verify only the named occurrences. Lab timing thresholds, other labs, the remainder of the lesson and assessment banks, and all other unlisted claims still require reconciliation.

[Simulation report](simulation.md) records the five-course run started at the inventory checkpoint, with the diligent, average and placement profiles. All three finished all five courses without reported invariant violations. The simulator loaded the course pack at run start. Subsequent content and verifier corrections are covered separately. [Question coverage](question-coverage.py) counts stable assessment IDs appearing in the saved blind-answer and revealed-review records. Run it with `--missing` to list pending IDs; a row establishes review activity and may still document unresolved findings.

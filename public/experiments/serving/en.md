# How many of eight inference branches can we skip?

Inference Systems Lab Notes · 02　｜　December 13, 2026

We canceled three of eight branches and saved just 10.8% of the tokens. We traced what happened to each branch. Then, in an experiment mixing math problems and chat requests, we found that changing a latency budget by half a millisecond could reverse the ranking of two scheduling policies.

## Branch 6 had already generated 58 tokens

On one algebra problem, the model cast five identical votes. All five answers were 6. The system would accept at most eight votes, so even if the three remaining branches all produced the same alternative answer, they couldn't change the outcome.

The scheduler canceled all three on the spot. We'd canceled 37.5% of the eight branches. Had we saved that much computation? The logs showed that branch 6 had already generated 58 tokens, just 2 short of finishing. Branches 7 and 8 had already generated 56 and 44 tokens, respectively.

We could account for every token. First, we ran all eight branches to completion on the same problem and recorded how long each output actually was. Then we let different policies follow those same outputs and compared where they stopped.

**MATH-500 · algebra/7620**　Tokens generated per branch in the mixed-workload experiment on the PRO 5000.

| Branch | Run all eight | Fill all eight ASAP | Five first |
|:---|---:|---:|---:|
| 1 | 71 | 71 | 71 |
| 2 | 54 | 54 | 54 |
| 3 | 60 | 60 | 60 |
| 4 | 70 | 70 | 70 |
| 5 | 65 | 65 | 65 |
| 6 | 60 | 58 | 0 |
| 7 | 86 | 56 | 0 |
| 8 | 70 | 44 | 0 |
| Total | 536 | 478 | 320 |

Running all eight branches to completion took 536 tokens. Launching all eight as soon as possible and stopping once the vote was decided took 478, saving **58 tokens**. We kept the same candidates and voting rule but gave this problem five slots initially. By the time the vote was decided, the last three branches still hadn't gotten a slot. This time we used only 320 tokens, saving **another 158**.

Branch 6 is where it's easy to get the accounting wrong. We'd already paid for 58 tokens on that branch and saved just 2. The savings across all three canceled branches happened to total 58 tokens too. **When a branch is canceled, the tokens it has already generated still count toward the cost.**

## With early stopping, how many branches should start first?

That example came from a single MATH-500 problem. One problem can hardly tell us how much parallelism to use. As long as the GPU has spare slots, launching more branches gives faster candidates a chance to produce enough votes sooner. But when requests arrive in a burst, the slot taken by branch 6 could have let the next problem start.

We sent a burst of 24 short problems to each of two devices, an RTX PRO 5000 and a 2g.10gb MIG partition on an A100. We ran at most 32 branches at once, using Qwen3-0.6B with a limit of 256 generated tokens per branch. For each problem, we returned only the integer with the most votes. The smaller integer won ties. Truncated or malformed outputs counted as abstentions. We stopped as soon as no allocation of the remaining votes could change the result.

We compared three launch policies.

1. **Fill all eight ASAP.** Take problems in arrival order and launch all eight branches for each as soon as slots become available.
2. **Five first.** On the first pass, bring the combined number of completed and running branches for each problem to five. If the result is still undecided after five, keep at least one branch running. Once the entire queue has had a turn, use spare slots to bring each problem up to eight.
3. **By vote margin.** Assume every subsequent vote goes to the current leader. Calculate the fewest additional branches that could settle the vote, then allow one extra branch. As before, use spare slots on a second pass to launch more branches.

| Launch policy | PRO tokens | PRO batch time (s) | A100 partition tokens | A100 partition batch time (s) |
|:---|---:|---:|---:|---:|
| Fill all eight ASAP | 31,093 | 9.068 | 31,490 | 22.059 |
| Five first | 25,967 | 7.897 | 26,570 | 18.878 |
| By vote margin | 26,978 | 8.286 | 27,787 | 20.038 |

> Table 1　All 24 short problems arrived together. Each device generated its own candidate set. Values are medians over two runs. Compare policies only within each device.

On both devices, allocating by vote margin was about 9% faster than launching all eight branches as soon as possible. Adding the simpler five-first policy changed the picture. Compared with five first, allocating by vote margin increased batch completion time by 4.93% and 6.14% on the two devices, respectively.

The full eight-branch reference run on the PRO generated 32,616 tokens. Five first saved 6,649. The 42 branches that never started accounted for 6,326 of those tokens. Stopping branches that were already running saved just 323. In other words, **95.1% of the tokens saved on this batch came from branches that never started.** That percentage describes the breakdown of the savings.

Spacing out the same short problems at regular intervals gave us a different picture. With enough spare slots, all three policies kept launching additional branches and ended up generating exactly 31,278 tokens each on the PRO. We also tried launching six branches and waiting for all six to finish before considering the final two. Token count fell by 13.74%, but P95 latency per problem rose from about 1.93 seconds to 3.84 seconds. Keep a potentially decisive branch waiting too long and the user waits too.

## When chat arrives, which branch should pause?

Next we switched to a new set of problems. We submitted 20 math problems at once and sent 40 ordinary chat requests in 8 bursts of 5. A user waiting for the first words of a reply was now competing with the eighth candidate for a single math problem on the same GPU.

The simplest approach was to give chat first claim on any free slot. But if math branches occupied all 32 slots, chat had to wait for one to finish. In the main PRO experiment, P95 time to first token for chat reached 396.6 ms. Measured separately, P95 queueing time alone was 381.1 ms.

We let the scheduler pause math branches between steps and temporarily store their KV caches in 8 additional slots on the same GPU. At each step, we first set aside slots for waiting chat requests, then used the remaining slots to resume math branches in the order they had paused. Pausing the branches with the shortest KV caches first brought P95 time to first token down to 55.7 ms.

Could we do better? If a problem was close to a decisive vote, we could pause its surplus branches first. Perhaps the other branches would settle the vote and let us cancel the paused ones outright. We tried a second version that estimated the minimum number of branches to keep running from the current vote counts and gave priority to pausing branches above that number.

| Which branches to pause first | Pauses | Resumes | Canceled before resuming | KV data copied |
|:---|---:|---:|---:|---:|
| Shortest KV cache | 284 | 282 | 2 | 5.50 GB |
| Surplus branches by vote count | 294 | 293 | 1 | 7.75 GB |

> Copy volume counts only the logical data saved and restored. It excludes operations such as slot compaction.

We tested two GPUs and two arrival patterns, running the policies once in forward order and once in reverse for each combination. **Of the 294 pauses selected by vote count, only 1 ended in cancellation before the branch resumed.** A paused branch could still be canceled after resuming. Here we're counting how often we could skip the restore operation entirely. The same branch could pause more than once.

Vote counts sometimes helped keep the stream of tokens steady. But the explanation that they let us identify branches we'd never need to run again is hard to reconcile with these logs.

## What if we reserved the pause slots for chat instead?

The pause scheme needed room for the KV caches of 8 branches. Since we'd already allocated that GPU memory, what if we let chat requests run in those slots directly?

We repeated the comparison on the PRO using the same 40-row KV tensor. One policy ran up to 32 branches at once and stored paused states in the other 8 rows. A second capped concurrent math branches at 32 but let chat bring total concurrency up to 40. Finally, we lifted that cap so math branches could occupy all 40 rows too.

| Allocation of the same KV capacity | P95 time to first token | Chat requests meeting both targets | Time to finish all math |
|:---|---:|---:|---:|
| 32 active, pause shortest KV first | 57.2 ms | 87.5% | 7.61 s |
| 40 active, math capped at 32 | 58.7 ms | 90.0% | 7.35 s |
| 40 active, no separate math cap | 369.8 ms | 47.5% | 6.76 s |

> Table 2　Equal-capacity comparison on the PRO. Each chat request had to produce its first token within 100 ms and keep every gap between consecutive outputs within 50 ms. KV capacity was identical, though the number of rows participating in computation could differ at each step.

Reserving 8 slots for chat added only about 1.5 ms to P95 time to first token compared with pausing, and all the math problems finished about 0.26 seconds earlier. Giving math access to all 40 slots finished the math batch fastest, but chat requests had to queue again. What mattered under load was who could claim the last few slots.

We tried another set of 20 math problems and 24 chat requests, submitting the math problems in four waves. P95 time to first token was 43.5 ms with vote-based pausing and 49.1 ms with slots reserved directly for chat. In every run of both policies, all 24 chat requests met their targets and 11 math problems received correct answers on time. Under this objective, lower first-token latency didn't buy us a single additional success.

## Half a millisecond reversed the ranking

Finally, we returned to the full batch that included the opening algebra problem. On the PRO, we allowed up to 32 concurrent math branches and 40 active slots in total. Both launch policies, fill all eight ASAP and five first, could cancel branches once the vote was decided. Switching to five first brought the token count for the 20 problems down from 26,854 to 23,599, a 12.1% reduction. The whole run, including chat, went from 7.98 seconds to 7.33 seconds, about 8.2% less time.

Taking five first as the baseline, we kept the concurrency limits and added one rule. **While any chat request is waiting or generating tokens, start prefill for at most one distinct math problem per scheduling step.** New branches of the same problem can still share that prefill.

With the cap in place, we found the longest gap between consecutive tokens for each chat request, then took the P95 across requests. It fell from 50.4 to 18.2 ms. But when we took each request's mean gap first and then computed the P95, it rose from 9.43 to 9.97 ms. The two statistics lead you to ask very different questions.

We went back to the baseline's token-by-token logs. Chat requests 10, 12, 13, and 14 all stalled after token 41. Their stalls started and ended at exactly the same times.

| Chat requests 10, 12, 13, 14 | Consecutive tokens | Start (s) | End (s) | Gap (ms) |
|:---|---:|---:|---:|---:|
| First run | 41 → 42 | 2.326759 | 2.377083 | 50.325 |
| Reverse-order repeat | 42 → 43 | 2.331848 | 2.382281 | 50.433 |

At that step, 12 branches across 6 math problems began prefill together. No new chat request began prefill. When we reversed the order of the policies, the same 4 chat requests waited together for 50.433 ms after token 42. A single scheduling stall was enough to produce four deadline misses in the per-request report.

How would that affect goodput? We counted one unit for each chat request that met its latency targets and one for each math problem answered correctly by its deadline. We divided the sum by the duration of the entire run in seconds. Both policies answered 12 problems correctly on time. Look closely at the two rows below that differ by half a millisecond.

**Goodput**　The first-token budget was fixed at 100 ms and the math deadline at 6.703 seconds. Values are in tasks per second.

| Maximum gap | Baseline | Prefill cap |
|:---|---:|---:|
| 20 ms | 4.64 | 7.01 |
| 40 ms | 6.55 | 7.01 |
| 50 ms | 6.55 | 7.01 |
| 50.5 ms | 7.10 | 7.01 |
| 55 ms | 7.10 | 7.01 |
| 100 ms | 7.10 | 7.01 |

At 50 ms, the prefill cap delivered 7.01 qualifying tasks per second, compared with 6.55 for the baseline. Allow another half a millisecond and all 4 of those baseline chat requests qualify. The baseline's shorter total runtime then puts it ahead at 7.10 tasks per second. **We changed the deadline. We didn't rerun anything on the GPU, and the stalls users experienced stayed exactly the same.**

That reversal convinced us to keep both results. Capping prefill did shorten the longest stalls in this batch. How many additional tasks qualify depends on how quickly users actually need a response.

## Put branches, scheduling steps, and requests in the same log

If I were adding instrumentation to an inference engine tomorrow, I'd link these three kinds of records.

1. **For each branch**, log starts, finishes, pauses, and resumes. At cancellation, record the number of tokens already generated in a separate field. Estimating savings from branches that never started requires a complete reference run on the same candidate set.
2. **For each scheduling step**, log the number of distinct prompts starting prefill, the token count, the cancellation count, and elapsed time. Keep the step ID so you can see which requests stalled together.
3. **For each user request**, record time to first token, the mean inter-token gap, and the longest gap. Check a few points around the agreed latency budget to see whether the conclusion hinges on a single slow step.

In this experiment, how much we could save on branch 6 depended on when it got a slot. How long those four chat requests waited depended on what other work entered the same step. Distinguishing the two tells us whether to change the branch launch order next or first investigate how the batch came together.

### Experimental scope and data

We ran the experiments on a synchronous continuous-batching engine we built in PyTorch, using [Qwen3-0.6B](https://modelscope.cn/models/Qwen/Qwen3-0.6B) in BF16 with thinking mode off. The devices were an RTX PRO 5000 Blackwell 72 GB and a 2g.10gb partition on an A100-SXM4. At each step, we ran prefill serially for distinct prompts, delivered the entire batch's outputs synchronously, and sent the top 20 candidates back to the CPU for sampling. This implementation may amplify shared stalls. The logs can't establish that cancellations caused new prefills or predict how vLLM or SGLang would perform.

For fixed-trajectory runs, we first generated candidates on the device under test. At every step we performed a real forward pass and sampled a token, then continued with the previously recorded token. The scheduler saw only completed votes. This let us isolate scheduling costs. With free sampling, batch shape can influence the outputs. On another set of 24 difficult problems with a 256-token cap, the five-first policy produced different final labels from the full run on 5 problems, even with the same seeds. The guarantee that a decided vote won't change with fixed candidates doesn't extend to free sampling.

The math problems came from [MATH-500](https://huggingface.co/datasets/ChrisMcCormick/math-rollouts). We selected the single-branch prompts from [Dolly 15k](https://huggingface.co/datasets/databricks/databricks-dolly-15k), written by Databricks employees. We filtered and reordered the prompts, removed the answers, and retained the [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) license. In the main PRO group, 37 of 40 chat requests hit the 64-token output cap. We evaluated chat latency only and did not assess answer quality.

The mixed-workload experiments comprised 110 runs, including isolated reference runs, with 40 distinct math problems and 64 distinct chat requests. The earlier 24-problem burst test was separate. Each mixed configuration ran only once in forward order and once in reverse. For the tables, we computed metrics separately for each run and then took the median. The math time budget was the time the corresponding process took to finish the entire batch on its first isolated run. We measured that budget from each problem's arrival. We chose the goodput scoring rule after seeing preliminary results from the main experiment. The half-millisecond comparison was a post hoc sensitivity check.

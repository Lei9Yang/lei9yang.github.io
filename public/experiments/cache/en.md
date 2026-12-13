# How hard is it to beat LRU in the KV cache?

Inference Systems Lab Notes · 01　｜　December 13, 2026

After replaying 777,000 requests, we found something odd. Even if a replay reproduces LRU’s hit count on every single request, testing LFU on the same data can make 10.18 million tokens of extra computation look like a saving of 320,000.

## A decision to make before rollout

Suppose you run an LLM inference service. Before changing the KV cache eviction policy, you take a few windows of real traffic and replay them. To avoid starting with an empty cache, you warm up each window with the preceding 500 requests. You even run a stringent check. For every request, you verify that the default policy, LRU, hits on exactly as many tokens as it did in a continuous replay from the start of the file.

Now the new policy, LFU, appears to spare you the work of processing 320,000 input tokens. Would you trust even the direction of that result?

We ran into exactly this situation on Mooncake’s Conversation trace. When we also ran LFU continuously from the start of the file, it recorded **10,185,728 more missed tokens than LRU**. Across 12,000 scored requests, the two replay methods agreed on every request for LRU. For LFU, the results changed on 1,734 requests.

| Eviction policy | 500-request warm-up per window | Continuous replay from the start | Relative to LRU in each replay |
|:---|---:|---:|---:|
| LRU | 116,646,564 | 116,646,564 | Baseline |
| LFU | 116,326,564 | 126,832,292 | −0.27% → +8.73% |
| SLRU | 116,524,708 | 121,068,708 | −0.10% → +3.79% |

> Table 1　Total input tokens missed by the cache. Lower is better. Each page holds 512 tokens and each pool holds 4,096 Ki tokens. We scored 8 non-overlapping windows of 1,500 requests each, excluding warm-up requests. 1 Ki denotes 1,024.

A 0.27% lead is small enough that a cautious engineer might never switch policies. The more interesting question is how a replay that passed a request-by-request check could get the sign of the benefit wrong.

## A cache page nobody reads again

As a model processes an input, it stores the keys and values it needs for attention, collectively known as KV. Later requests that start the same way can reuse that prefix. Space is finite, so when a new page arrives at a full cache, another page has to go.

LRU evicts the least recently used page first. Our implementation of LFU evicts the page with the fewest hits since it entered the cache, breaking ties by evicting the least recently used page. SLRU moves a page into a protected segment once it has received two hits. All three policies can see exactly the same requests and still carry different histories into the next window.

Imagine a cache with just two slots. A received many hits a long time ago. B has just been inserted. The next three requests read C, D, then C again. Each letter occupies a page of its own, and no two share a prefix.

| Initial state and policy | After reading C | After reading D | Reading C again |
|:---|---:|---:|---:|
| State retained · LRU | B, C | C, D | Hit |
| State retained · LFU | A, C | A, D | Miss |
| Empty cache · LRU | C | C, D | Hit |
| Empty cache · LFU | C | C, D | Hit |

On the first read of C, LRU evicts A, which has sat idle for a long time. LFU evicts B, which has appeared only once. When D arrives, LFU still keeps A, displacing the newly inserted C. On the final read of C, LRU gets a hit and LFU gets a miss.

Empty the cache and replay those three requests, and both policies hit on C at the end. LRU still sees “miss, miss, hit,” but the replay now overstates LFU’s performance. **Nobody reads A even once during the scored window. Simply occupying a slot is enough to change the result.**

We went back to Table 1 and ran an intervention. We started each window from LFU’s own full history, retaining the pages, tree structure and last-access times. We reset only the historical hit counters. Each intervention ended with that window. LFU’s excess missed tokens relative to LRU fell **from 8.73% to 0.18%**.

This experiment shows that the frequency state at the start of a window can change the conclusion. To find out whether periodic resets would help in production, we would have to carry the post-reset state forward through subsequent requests.

## How strong is LRU across workloads?

We used the same page-level simulator on three public datasets. We took nine weeks of FreeInference, the Conversation and ToolAgent traces from Mooncake, and one chat trace from Chutes. For each trace, we processed requests in their original order or by arrival time and tested six capacities. The main experiment covered 518 complete windows and 777,000 scored requests.

We made one policy choice per trace and capacity. First we summed the missed tokens across all complete windows, then compared the three policies. That gives us a straightforward test. If we stick with LRU in every cell, how much extra do we pay compared with picking the best of the tested policies for each cell in hindsight?

**Excess tokens missed by LRU relative to the best policy tested** (columns give per-pool capacity in Ki tokens, and 0 includes ties)

| Trace | 128 | 256 | 512 | 1024 | 2048 | 4096 |
|:---|---:|---:|---:|---:|---:|---:|
| FI · W01 | 0 | 0 | 0 | 0 | 0 | 0 |
| FI · W02 | 0 | 0 | 0 | 0 | 0 | 0 |
| FI · W03 | 0.760% | 0 | 0 | 0 | 0 | 0 |
| FI · W04 | 0 | 0 | 0 | 0 | 0 | 0 |
| FI · W05 | 0 | 0 | 0 | 0 | 0 | 0 |
| FI · W06 | 0 | 0 | 0 | 0 | 0 | 0 |
| FI · W07 | 0 | 0 | 0 | 0 | 0 | 0 |
| FI · W08 | 0 | 0 | 0 | 0 | 0 | 0 |
| FI · W09 | 0 | 0 | 0 | 0 | 0 | 0 |
| MC · Conversation | 0.146% | 0.357% | 0.324% | 0.678% | 0 | 0 |
| MC · ToolAgent | 0.926% | 0.515% | 0.354% | 0.711% | 0 | 0 |
| Chutes | 0 | 0 | 0 | 0 | 0 | 0 |

FI stands for FreeInference and MC for Mooncake.

LRU won outright in 61 of the 72 configurations and tied for first in 2. Of the remaining 9, the largest gap came on Mooncake ToolAgent with a 128 Ki-token pool. LRU missed 127,471,780 tokens and LFU missed 126,301,860, a difference of **0.9263%**. The denominator is the lowest missed-token count in that cell.

That helps explain why this simple baseline is hard to beat. It offers no such guarantee for individual short windows. Consider Chutes alone. We excluded the first window and kept only window–capacity pairs for which a 500-request warm-up reproduced LRU’s results exactly on every request. In 176 of the 1,729 pairs, picking a policy by its short-replay ranking would have cost at least 1% more missed tokens than the best policy for that window with full history. We even gave ties in the short replay the benefit of the doubt, choosing the tied policy that performed best with full history.

It is easy to conflate two decisions here. One is choosing a default configuration for an entire service. The other is trusting the ranking from a short traffic sample. The first choice can be quite stable while the second remains error-prone. The same window appears repeatedly at different capacities, so 176/1,729 cannot be interpreted as the probability that a random rollout will fail.

## The computation we thought we could save

We started with a more specific question. An agent sometimes rewrites its context and later returns to an older version. How much recomputation could we save by deliberately keeping old prefixes in the cache a little longer?

Suppose inputs A and C share their first 60 Ki tokens, while B, which comes between them, shares only 4 Ki tokens with C. Comparing C only with the previous turn, B, overlooks a chance to match another 56 Ki tokens. If the pages left by A are still resident, ordinary LRU can already reuse those 56 Ki tokens.

To investigate, we ran a separate replay on the last two weeks of FreeInference. This time we used 16-token blocks and retained 96,900 requests no longer than 128 Ki tokens each. Each pool held 256 Ki tokens. After a substantial rewrite, the experimental policy devoted up to one quarter of the pool to protecting the still-resident suffix of the old version for up to 60 seconds.

**Revisit opportunities**　2,531,008 = 2,335,200 (already retained) + 195,808 (still recoverable), in tokens.

We identified 2,531,008 tokens that could yield extra matches against earlier versions. LRU had already retained 2,335,200 of them, or **92.26%**. Even if we could recover all 195,808 remaining tokens for free, that would amount to only 0.087% of all tokens missed by LRU.

Protecting old pages takes space. Five requests saved 59,248 tokens of computation, while another 35 incurred 896,416 extra tokens. Across the pool, that left us with **837,168 additional missed tokens**, an increase of about 0.37%.

This gives us a useful check to run before training a predictor. Identify the tokens that could be revisited, then subtract those the default cache already retains naturally. Only the remainder warrants looking for more space. This estimate covers direct revisits within three consecutive turns. It cannot bound the gains available from a longer history or a multi-level cache.

## What if we knew the future?

One possibility remains. LRU, LFU and SLRU all look only at the past. Perhaps their results are so close because they share a blind spot.

We returned to the main experiment with 512-token pages, keeping capacity and request order fixed. We gave an offline policy access to future requests. At each eviction, it chose the eligible leaf page whose next use lay farthest in the future. We also tried a version that looked ahead only 8 requests in the same pool. It preferentially evicted pages that would go untouched in that interval, breaking ties with LRU.

**Reduction in missed tokens relative to LRU at a fixed pool size of 512 Ki tokens**

| Source | 8 requests ahead | 128 requests ahead | Full future |
|:---|---:|---:|---:|
| FreeInference | 0.29% | 1.31% | 2.71% |
| MC · Conversation | 0.10% | 4.10% | 14.59% |
| MC · ToolAgent | 0.04% | 1.72% | 15.15% |
| Chutes | 1.72% | 9.40% | 14.46% |

Across all nine weeks of FreeInference, the policy with full knowledge of the future missed 2.71% fewer tokens than LRU with a 512 Ki-token pool. There is a more intuitive way to express that number. LRU missed only 4.42% of all input tokens to begin with, so the overall token hit rate rose by just **0.12 percentage points**.

ToolAgent looked quite different at the same capacity. Seeing the entire future reduced missed tokens by 15.15%, while the 8-request rule saved just 0.04%. On Chutes with a smaller 128 Ki-token pool, that same short-horizon rule saved 17.37%.

So I would start with two questions. **How many of the misses in this workload could we recover? How much useful information can the system see at the moment it has to decide?** The full-future comparison helps answer only the first question. The 8-request heuristic is also just one way to make short-term predictions.

## Three things to do before the next evaluation

1. **Let each policy enter the window with its own history.** Start with a continuous replay whenever possible. If you have to truncate the history, check each policy’s resident pages, occupancy, last-access times, frequencies and protected segment individually. Comparing LRU hit rates alone is insufficient.
2. **Record both the requests that benefit and those that lose out.** For a policy that protects old pages, first subtract what LRU already retains naturally, then account for the cost of displacing other pages.
3. **Put the denominator next to the number.** The reduction in missed tokens, the share of all input tokens and actual prefill time each answer a different question. Claims about GPU speedups still require a controlled comparison on real hardware.

What really changed my mind was page A, the page nobody ever read again. The next time someone tells me the warm-up was long enough, I will have one more question. Long enough to restore which policy’s state?

### Data and reproducibility

The main experiment used serial CPU replay. We protected the current request’s matched path, evicted only leaf pages and recomputed at least the final token on every request. For pool capacities, 1 Ki denotes 1,024 tokens. We partitioned FreeInference into pools by week, model and provider. For the other two datasets, we simulated one pool per file. The simulation omitted real routing, KV generated by concurrent requests and dynamic batching. The revisit study on the final two weeks and the three-source main experiment used different filters, page sizes and denominators, so we report them separately.

The data come from the [public FreeInference traces](https://github.com/HarvardMadSys/freeinference_agentic_trace), [Mooncake FAST’25](https://github.com/kvcache-ai/Mooncake/blob/main/FAST25-release/README.md) and the [Chutes prefix dataset](https://huggingface.co/datasets/harvardMadsys/2026_prefixcache) by Liu, Yu and Yang. We filtered the raw data, replayed requests in order, merged pages and aggregated the results. The Chutes data are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We reconstructed FreeInference conversations from message histories. A revisit describes an observable prefix relationship. It cannot establish the user’s intent.

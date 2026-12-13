---
title: "Does GPU image normalization change perplexity?"
summary: "Checking pixel types, prompt IDs and perplexity on two Skywork-R1V paths with a single 72 GB GPU."
date: "2026-12-12"
category: "Multimodal"
project: "vLLM"
pr: 73852
order: 2
illustration: pixels
demo: normalization
---

When adding device-side normalization for Skywork-R1V-38B in vLLM, I wanted to answer two questions. Did the pixels reaching the GPU actually change format? How much would perplexity change on identical prompts?

## Verify that the flag works

With `mm_device_do_normalize` off, the CPU normalizes the image and the processor emits BF16 tiles. With the flag on, raw `uint8` tiles travel to the GPU for normalization just before the vision encoder. I checked both the effective flag and the tile dtype in each run.

For a fixed number of pixel elements, that takes the payload from two bytes per element to one. Measuring any end-to-end speedup would require a separate benchmark.

## Establish a reference on one GPU

The weights alone occupy about 71.5 GiB, well above the 35 GB slice available to the regular perplexity job. I used a single 72 GB RTX PRO 5000 and offloaded 18 GiB of MLP projection weights to the CPU for the local vLLM runs.

I ran the Hugging Face model implementation independently to obtain a reference. For each example, I compared the prompt token IDs after image placeholder expansion in both vLLM runs against the saved Hugging Face inputs. They matched throughout.

## What the comparison tells us

The 60 examples from LLaVA-Bench-in-the-Wild yielded 8,580 scored tokens.

| Run | Perplexity |
| --- | ---: |
| Hugging Face reference | 9.61501694 |
| vLLM · CPU normalization | 9.58545399 |
| vLLM · GPU normalization | 9.58545399 |

On these samples, the two paths produced identical perplexity at the reported precision. Both came in about 0.31% below the reference, within the existing 1% tolerance. Matching aggregate perplexity still leaves room for differences at individual tokens.

Related patches add support for the same flag in [ERNIE-4.5-VL](https://github.com/vllm-project/vllm/pull/73308) and [Step-VL](https://github.com/vllm-project/vllm/pull/73383).

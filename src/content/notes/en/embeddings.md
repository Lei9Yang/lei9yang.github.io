---
title: "Why did one conversation trigger HTTP 400?"
summary: "How vLLM counted three messages as three prompts, and what a regression test needed to verify."
date: "2026-12-08"
category: "Serving"
project: "vLLM"
pr: 72674
order: 3
illustration: messages
---

A user asks a question, the assistant replies, and the user follows up. I wanted one embedding for that conversation. With the batch limit set to two, `/v1/embeddings` rejected the request because the input list had three items.

## One list, two ways to count

In vLLM, the `input` field can hold a batch of independent prompts or the messages in a single conversation. For independent prompts, the list length gives the batch size. For a conversation, the messages belong together. A word like “it” in the follow-up might refer to something in the previous reply.

Validation order made the difference. The completion request validator saw the outer list first and counted three prompts. The request hit `VLLM_MAX_COMPLETION_PROMPTS` before the chat parser could group the messages into one conversation.

## Recognize a single chat first

I added a check at the request boundary. When `input` has the shape of a single conversation, `EmbeddingChatInputRequest` gets the first chance to validate it. Other inputs still go through the existing union of request types. This keeps the batch limit in place and preserves the mapping from one conversation to one embedding.

## Check what comes back

I ran `vllm/multilingual-e5-small` in FP32 on an Apple Silicon CPU, fixed the limit at two, and ran the same HTTP regression test against upstream and the initial patch.

| Version | HTTP status | Response |
| --- | --- | --- |
| Upstream | 400 | List length 3 exceeded the limit of 2 |
| Initial patch | 200 | 1 embedding |

The embedding count is the key assertion. A successful response with three separate vectors would still leave the caller without a representation of the whole conversation. Checking the count makes that regression visible even if the HTTP status looks fine.

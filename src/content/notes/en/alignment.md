---
title: "Can a contiguous tensor be misaligned?"
summary: "A two-byte offset explains why SGLang’s CUDA kernels need to check the address of a tensor view."
date: "2026-12-10"
category: "CUDA"
project: "SGLang"
pr: 57040
order: 1
illustration: memory
demo: alignment
---

By the time a CUDA call reports a misaligned address, the offending memory access may be one operator behind it. One input worth examining in SGLang’s activation kernels is a contiguous slice that starts just past the beginning of its storage.

## Skip one element

Suppose an FP16 buffer starts on a 16-byte boundary. Take two views of the same length.

```python
buf = torch.empty(17, device="cuda", dtype=torch.float16)
a = buf[:16]
b = buf[1:]
```

Both views have a stride of one. Both pass `is_contiguous()`. Each FP16 element takes two bytes, so the first address in `b` is two bytes past the first address in `a`. That makes `b.data_ptr() % 16` equal to two. The fact that the view contains exactly 16 elements has no bearing on that remainder.

## Catch the error before launch

Kernels such as `silu_and_mul` use 128-bit vector loads and stores to move 16 bytes at a time. Knowing how adjacent elements are laid out tells us little about the alignment of that first vector access.

In the patch I check both input and output pointers before launching the activation kernel. Even when only the output view is offset, the caller gets an immediate error and can trace it back to the code that constructed the slice.

## What if the batch is empty?

In data-parallel inference, a rank can receive zero tokens. Launching a grid of size zero would trigger a CUDA configuration error. In `topk_sigmoid`, a null pointer from a zero-length workspace can also look like a missing workspace.

The order of checks matters. Return early for an empty batch, validate the relevant preconditions for nonempty inputs, then check for launch errors at the call site.

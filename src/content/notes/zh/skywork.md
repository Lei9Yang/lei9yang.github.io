---
title: "把图像归一化移到 GPU，结果会变吗？"
summary: "在单张 72 GB 显卡上对照两条图像处理路径，检查像素类型、输入序列与困惑度。"
date: "2026-12-12"
category: "Multimodal"
project: "vLLM"
pr: 73852
order: 2
illustration: pixels
demo: normalization
---

给 Skywork-R1V-38B 接入 vLLM 的设备端归一化时，我想先弄清两个问题。传到 GPU 的图像数据真的变了吗？在相同的输入上，模型给出的困惑度会差多少？

## 先确认开关确实生效

关闭 `mm_device_do_normalize` 时，CPU 负责归一化，图像处理器输出 BF16 图块。打开后，图块以原始的 `uint8` 格式传到 GPU，进入视觉编码器前再归一化。我在两次运行中分别检查了开关的实际值和图块的数据类型。

同样数量的像素元素，传输时每个元素从 2 字节变为 1 字节。要知道这样能节省多少端到端时间，还需要单独测量。

## 在一张卡上建立参照

模型权重就占了约 71.5 GiB，超过了常规困惑度测试分到的 35 GB 显存。我用一张 72 GB 的 RTX PRO 5000，在本地运行 vLLM 时将 18 GiB 的 MLP 投影权重卸载到 CPU。

我用 Hugging Face 的模型实现独立跑了一遍参照结果。对每个样本，两次 vLLM 运行都核对了图像占位符展开后的提示词 token ID，确保它们与参照输入一致。

## 这次实验能说明什么

在 LLaVA-Bench-in-the-Wild 的 60 个样本上，共有 8,580 个 token 参与计分。

| 运行方式 | 困惑度 |
| --- | ---: |
| Hugging Face 参照 | 9.61501694 |
| vLLM · CPU 归一化 | 9.58545399 |
| vLLM · GPU 归一化 | 9.58545399 |

这批样本上，两条路径的困惑度在记录精度内相同，相对参照值均低约 0.31%，落在已有测试的 1% 容差内。这个汇总指标无法证明每个 token 的输出都完全一致。

同一开关在 [ERNIE-4.5-VL](https://github.com/vllm-project/vllm/pull/73308) 和 [Step-VL](https://github.com/vllm-project/vllm/pull/73383) 上也有相应的适配。

# KV 前缀缓存实验数据

这里的五张表适合直接用电子表格复算文章中的数字。保留了输入和未命中 token 的整数总量。百分数列以 1 表示 1%，百分点列以 1 表示 1 个百分点。所有模拟均在 CPU 上按请求顺序进行，不估算 GPU 时间、功耗或在线吞吐。

`pool_ki` 表示每个逻辑池的容量，单位是 1,024 个 token。主实验使用 512 token 页，单条原始输入上限为 128 Ki token。命中路径受保护，只能淘汰叶页，末尾至少重算一个 token。以下只在各自的实验内求和。同一流量在不同容量和模拟方法下重复使用。

## 1　先看默认策略的代价

`rank.csv` 共 72 行。9 个 FreeInference 周、2 份 Mooncake 轨迹、1 份 Chutes 轨迹，各有 6 档池容量。每条轨迹从头连续回放，按每 1,500 条请求划分计分窗口，舍弃不足一窗的尾部。任取一个容量，合计 518 窗、777,000 条请求。FreeInference 按周、模型、服务商分池，Mooncake 与 Chutes 各文件单池。

每行的 `lru_miss`、`lfu_miss`、`slru_miss` 是对应策略的未命中输入总量。`best` 列出最少者，并列用加号连接。`best_miss` 是三者的最小值。

`lru_excess_pct = 100 × (lru_miss − best_miss) / best_miss`

筛选 `best` 恰好为 LRU 得到 61 行。另有 2 行并列首位。最大相对损失是 0.9263%，出现在 Mooncake ToolAgent、128 Ki token。这里的基准只包括三种参测策略。

## 2　逐窗核对两个回放起点

`conversation.csv` 共 48 行。Mooncake Conversation 取 4,096 Ki token 容量，8 窗、3 种策略、2 种起点各一行。`window` 从 1 编号，`first_request_0` 从 0 计数。`full_miss` 来自每种策略自身的连续历史，`test_miss` 来自以下任一干预。

- `warm500` 在空缓存中先回放此前最多 500 条请求，预热部分不计分。
- `reset_hits` 保留该策略连续运行时的驻留页、树结构与最近访问时间，只清历史命中次数。每个窗口独立干预，结果不传递给下一窗。

先选定一个 `history` 和一个 `policy` 再加总。两种起点共享同一份连续参照。逐请求命中量与连续参照不同的条数为 `differing_requests`。在 warm500 下，LRU 的差异请求数为 0，LFU 为 1,734。LFU 的连续、预热、清计数未命中量依次为 126,832,292、116,326,564 和 116,852,388。各自除以同口径 LRU 的 116,646,564 再减 1，可复算文章里的三种相对变化。

## 3　用筛选器复算 176 / 1,729

`chutes_windows.csv` 共 2,052 行。排除首窗后，Chutes 有 342 个窗口，每窗各测 6 档容量。窗口编号与上一张表相同。每行的 `full_*` 是连续历史下的值，`warm_*` 是回看最多 500 条的值，三个策略对应的数值均为未命中量。

1. 筛选 `lru_exact = 1`，剩下 1,729 行。它要求 `lru_differing_requests = 0`，即每条请求的 LRU 命中量都与连续历史相同。
2. 在这些行中再筛选 `loss_ge_1pct = 1`，得到 176 行。
3. 如要核查分子，先取 `warm_best` 中各策略对应的连续未命中量。若并列，按其中最小的值计入 `selected_full_miss`。与所有策略中的最小值 `min_full_miss` 比较。

`loss_pct = 100 × (selected_full_miss − min_full_miss) / min_full_miss`

这是已通过 LRU 逐请求校验的一组窗口与容量组合。各容量复用相同请求，176 / 1,729 仅描述这个条件子集。

## 4　不同预知范围的离线对照

`future.csv` 共 24 行。每种负载各有 6 档容量。FreeInference 九周先分别运行，再按整数加总。与主实验采用相同的计分请求和页长。

- `look8_miss` 与 `look128_miss` 分别看同池后续 8 条、128 条请求。优先驱逐在该范围内不会使用的叶页，并列用 LRU 决定。若所有候选都会命中，就驱逐下次访问最远的叶页。
- `far_miss` 允许查看完整后续访问，优先驱逐下次访问最远的叶页。它与短期预知均用于离线诊断。
- `lru_miss_pct` 为 LRU 未命中量占全部输入的百分比。`*_reduction_pct` 为相对 LRU 未命中量的减少百分比。`far_hit_gain_pp` 为命中比例提高的百分点，计算方式为 `100 × (lru_miss − far_miss) / input_tokens`。

## 5　保护旧后缀的收支

`protection.csv` 共 6 行。独立实验使用 FreeInference 第 8、9 周，即 2026 年 7 月 5 日至 18 日。筛选后有 96,900 条请求，页长改为 16 token。三轮相邻输入 A、B、C 中，只统计 C 与 A 共享且超出 C 与 B 共有部分的连续前缀。`triples` 是合格的相邻三轮数量，`return_triples` 是有额外匹配机会的数量。三轮窗口可重叠。

保护规则要求 A 的旧后缀至少有 4,096 个 token，A 与 B 的相同前缀不超过 A 的一半，B 不比 A 短，前一次没有同类大幅改写。只保护还在池内的连续部分，额度为总容量 25%，上限 60 秒。下次会话请求进入同一池时解除保护。两种策略使用相同总容量。

- `potential` 为可多匹配的 token 数，`lru_covered` 表示 LRU 已命中其中多少。`uncovered` 为两者之差。这些命中也可能来自其他请求的补写。
- `uncovered_pct_of_lru_miss` 是把剩余量除以整池 LRU 未命中量后换算的百分比。它只反映指定三轮里的直接机会。
- `better_requests` 与 `worse_requests` 分别是获益和受损请求数。`saved` 和 `added` 是这些请求相对 LRU 少算与多算的 token 总量。
- `net_added = added − saved = protected_miss − lru_miss`。正数表示保护后增加了未命中量。`miss_change_pct` 为该净增量占 LRU 未命中量的百分比。

## 来源与许可

- [FreeInference 公开轨迹](https://github.com/HarvardMadSys/freeinference_agentic_trace) 提供 2026 年 5 月 17 日至 7 月 18 日九周记录。会话来自历史消息重建，前缀回访无法证明用户的操作意图。
- [Mooncake FAST’25 公开轨迹](https://github.com/kvcache-ai/Mooncake/blob/main/FAST25-release/README.md) 提供 Conversation 与 ToolAgent 两份记录。
- Yiyu Liu、Minlan Yu、Juncheng Yang 提供 [LLM Prefix-Cache Block Traces](https://huggingface.co/datasets/harvardMadsys/2026_prefixcache)，Chutes 数据按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。

这些表由公开输入经筛选、顺序整理、块合并、回放和汇总生成。未附原始请求或会话标识。复用原始数据时请遵循各来源的许可、引用和署名要求。

# 多路推理的计算浪费 · 数据说明

本目录提供博客图表的核算数据。CSV 使用 UTF-8，首行为列名，空白表示该项不适用。不含提示原文、模型回复、权重或完整运行日志。

## 怎样核算

| 文件 | 内容与核对方式 |
|---|---|
| `branches_7620.csv` | MATH-500 的 algebra/7620，取自混合实验 frontier。branch 为 1 起算的分支编号，顺序与完成先后无关。full 和 reference_vote 是完整参考的长度和整数票。各策略的 used 为实际已生成量，saved 为 full 减 used。done、cut、unstarted 分别表示完成、途中取消、未启动。两轮逐路相同，两种策略的 used 列各自合计为 478 和 320。 |
| `math24.csv` | 单独的 24 题测试，每行一轮。用 panel=short 和 load=burst 复算表 1，按 run 与 policy 分组，分别对 tokens 和 elapsed 取中位数。相对变化先在同轮配对求百分比，再取中位数。 |
| `pause.csv` | 两卡主实验，2 种到达方式、2 轮、2 种暂停策略。按 policy 汇总 16 行中的事件数。paused 等于 resumed 加 dropped。dropped 只计恢复前已取消的事件。copyMB 为暂停与恢复的逻辑 KV 复制量，除以 1,000 得 GB。 |
| `mixed_runs.csv` | 110 轮，包括 92 轮混合实验和 18 轮独占参照。用 run=elastic 复算表 2，按 policy 对 tt95、pass100 和 endR 取中位数。换题组为 held，限流组为 frontier。 |
| `stalls.csv` | frontier 组 elastic 策略的 4 条聊天，两轮各 4 行。chat_id 从 0 起算，输出序号从 1 起算。start_s、end_s 是相对本轮开始的秒数，gap_ms 是两次可见输出间的毫秒数。new_chat、math_prompts、math_branches 为该步新预填充的聊天数、数学题数和数学分支数。 |
| `chat_limits.csv` | frontier 的 6 种混合策略各 2 轮，每轮 40 条聊天。first_ms 为首 token 时延，max_gap_ms 为最慢相邻输出间隔。保留这两列即可重算任意时限下的达标数。 |
| `sensitivity.csv` | 18 档 gap_ms 与 6 种策略的交叉表。首 token 时限固定为 100 毫秒，s_pass 取两轮达标条数的中位数。rate0、rate1 是各轮有效任务数每秒，rate_median 为两轮中位数。 |

例如，筛选 `chat_limits.csv` 中 policy=elastic、rep=0 的 40 行。把 first_ms ≤ 100 且 max_gap_ms ≤ 50 的行数相加，得到 36。再取 `mixed_runs.csv` 中 run=frontier、policy=elastic、rep=0 的 r_correct_ontime 和 elapsed，算出 `(36 + r_correct_ontime) / elapsed`。把 50 改成 50.5，达标聊天升至 40，其他条件不变。逐轮重算后可核对 `sensitivity.csv`。

## 读懂实验组与列名

- 单独的数学测试由多路实验的 measurements.csv 筛选而来。fixedp 与 fixeda 分别为 PRO 5000 和 A100 MIG 的固定轨迹，live1 是 PRO 自由采样。short 与 hard 各 24 题，输出上限为每路 256 token。load=0.8 表示等间隔到达，实际间隔见 mean_gap，单位秒。full 是完整八路参照，all 尽早发满，wave6 先六后二，lendcount5、lendcount6 优先分配五或六路，lendneed1 按票差估算后多留一路。
- math24 的 elapsed、p95 为整批秒数和逐题延迟 P95 秒数。submitted、completed、cancelled、unissued 统计分支数。tokens 含已取消分支生成的 partial_tokens。固定轨迹中，tokens 加 never_launched_tokens 与 cancelled_suffix_tokens 等于完整参考生成量。correct 和 mismatch 分别为答对题数、相对全跑胜者发生变化的题数。
- 混合测试从五份 JSONL 的计时和分支记录、runs.csv、goodput.csv 及 sensitivity.csv 整理。run=pro、a100 是两卡主实验，elastic、held、frontier 是 PRO 补测。主组每轮 20 道数学题、40 条聊天，held 换成 20 道新题与 24 条新聊天。cluster 为聊天成簇到达，uniform 为均匀到达，staged 为数学分波且聊天成簇。rep=0、1 对应混合策略顺序轮和逆序轮。重复相同的题和轨迹不增加独立样本。
- priority 优先接纳聊天。keep4、keep8 在 32 个活跃槽中给聊天留位。cheap 按最短 KV 暂停，votes 先按票数找富余分支。elastic 允许总活跃 40 路，数学最多 32 路，wide 则允许数学占满。all8、gate、slack 沿用 elastic 的槽位限制，分别尽早发满八路、聊天在场时每步至多预填充一道数学题、按剩余时限分配预填充预算。
- ns、nr 为聊天与数学请求数，stok、rtok 为各自的生成量。数学分支的 cut_used 已计入 rtok，skipped 与 remaining 分别是未启动整路和已取消后缀省下的量。tt95、q95、tpot95、maxgap95 是聊天首 token、排队、每请求平均间隔、每请求最慢间隔的跨请求 P95，单位毫秒。pass100、pass250 分别为满足首 token 和全部输出间隔 100/50、250/100 毫秒的百分比。chat_cap64 只计触及 64 token 截断上限的聊天。
- 数学逐题 P95 为 r95，最后一题完成时刻为 endR，整轮秒数为 elapsed。r_deadline_s 取本进程首次 20 题同时到达且独占的整批用时，按各题到达时刻起算。默认 goodput_correct 等于严格档达标聊天数 s_pass 加按时答对数学题数 r_correct_ontime 再除以 elapsed。聊天不评价答案质量。

## 来源与边界

模型为 [Qwen3-0.6B](https://modelscope.cn/models/Qwen/Qwen3-0.6B)，自建 PyTorch 同步连续合批后端。固定轨迹仍实际计算每步前向和采样。模型权重、原始数据各自适用原许可。数学题源为 [MATH-500 题表](https://huggingface.co/datasets/ChrisMcCormick/math-rollouts)。聊天来自 Databricks 员工编写的 [Dolly 15k](https://huggingface.co/datasets/databricks/databricks-dolly-15k)，筛选重排并移除回答，提示子集沿用 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。本附件仅汇总实验测量及整数票，不分发题库。

export const papers = [
  {
    id: 'after-key-up',
    title: 'After Key-Up: How State Inertia and Scheduling Shape Control in Interactive World Models',
    venue: 'ACM SIGMETRICS 2027',
    status: { en: 'Under submission', zh: '在投' },
    summary: {
      en: 'A virtual camera can keep moving after you release a key. In our shared-GPU experiments, the same change in release timing improved task completion under one scheduler and reduced it under another, even at similar frame rates.',
      zh: '松开按键后，虚拟镜头还会继续移动。在共享 GPU 的实验中，两种调度策略的帧率几乎相同。我们调整了控制器的松键时机，结果一种策略下的任务完成率上升，另一种却下降了。'
    }
  }
];

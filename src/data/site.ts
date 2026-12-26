export const languages = ['en', 'zh'] as const;
export type Lang = typeof languages[number];

export const profile = {
  name: 'LeiYang',
  email: 'semilist15@gmail.com',
  github: 'https://github.com/Lei9Yang',
  zhihu: 'https://www.zhihu.com/people/ig-leiyang',
  photo: '/images/portrait-library.jpg',
  masthead: 'Inference Notes',
  field: 'AI Infrastructure',
  about: {
    en: {
      greeting: 'Hey, I’m Yang!',
      role: 'CS grad student at South China Normal University & AI infra intern at NIO.',
      beforeProjects: 'I contribute to ',
      afterProjects: ', helping LLMs run faster and GPUs work smarter.',
      performance: 'A slowdown gets my attention. A speedup I can’t explain gets my whole afternoon.',
      curiosity: 'Naturally curious, occasionally obsessed, always learning.',
      coffee: 'I like my inference fast and my conversations long.'
    },
    zh: {
      greeting: '嗨，我是 Yang！',
      role: '华南师范大学计算机专业研究生，目前在蔚来 AI Infra 团队实习。',
      beforeProjects: '活跃于 ',
      afterProjects: ' 开源社区，让大模型跑得更快，让 GPU 干得更聪明。',
      performance: '性能变慢了，我会去查。莫名其妙变快了，那我这一下午大概就搭进去了。',
      curiosity: '天生好奇，偶尔上头，始终在学习。',
      coffee: '推理要快，聊天可以慢慢来。'
    }
  },
  focus: {
    zh: '我在这里记录大模型推理实验，也研究交互式世界模型中的 GPU 调度。',
    en: 'I write about LLM inference and study GPU scheduling for interactive world models.'
  },
  roles: [
    {name: {zh:'蔚来 NIO', en:'NIO'}, role: {zh:'Infra 部门 · 实习生', en:'Infrastructure intern'}},
    {name: {zh:'华南师范大学', en:'South China Normal University'}, role: {zh:'研究生', en:'Graduate student'}}
  ],
};

export const nav = [
  {id:'home', zh:'首页', en:'Home'},
  {id:'research', zh:'研究', en:'Research'},
  {id:'notes', zh:'手记', en:'Notes'},
  {id:'open-source', zh:'开源', en:'Open source'},
  {id:'about', zh:'关于我', en:'About me'}
];

export const base = (lang: Lang) => lang === 'en' ? '/' : '/zh/';
export const pathOf = (lang:Lang, slug?:string) => base(lang) + 'notes/' + (slug ? slug+'/' : '');
export const slugOf = (id:string) => id.slice(id.indexOf('/') + 1);
export const formatDate = (date:string) => date.replaceAll('-', '.');
export const projects:Record<string,string> = {
  'vllm-project/vllm':'vLLM', 'sgl-project/sglang':'SGLang', 'verl-project/verl':'verl'
};
export const projectName = (repo:string) => projects[repo] ?? repo.split('/')[1];

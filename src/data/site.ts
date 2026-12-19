export const languages = ['en', 'zh'] as const;
export type Lang = typeof languages[number];

export const profile = {
  name: 'LeiYang',
  email: 'semilist15@gmail.com',
  github: 'https://github.com/Lei9Yang',
  photo: '/images/portrait-library.jpg',
  masthead: 'Inference Notes',
  field: 'AI Infrastructure',
  bio: {
    zh:'华南师范大学计算机科学与技术专业研究生，目前在蔚来 Infra 团队实习。',
    en:'a computer science graduate student at South China Normal University and an infrastructure intern at NIO.'
  },
  intro: {
    zh: '我是华南师范大学的研究生，目前在 NIO Infra 团队实习。',
    en: 'I’m a graduate student at South China Normal University and an infrastructure intern at NIO.'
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

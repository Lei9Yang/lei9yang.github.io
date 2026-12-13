export const languages = ['en', 'zh'] as const;
export type Lang = typeof languages[number];

export const profile = {
  name: 'LeiYang',
  email: 'semilist15@gmail.com',
  github: 'https://github.com/Lei9Yang',
  photo: '/images/portrait.png',
  masthead: 'Inference Notes',
  field: 'AI Infrastructure',
  intro: {
    zh: '我是华南师范大学的研究生，目前在 NIO Infra 团队实习。',
    en: 'I’m a graduate student at South China Normal University and an infrastructure intern at NIO.'
  },
  focus: {
    zh: '最近在为 vLLM 适配多模态模型，也在调试 SGLang 的 CUDA 算子。',
    en: 'I work on LLM inference. I add support for multimodal models in vLLM and debug CUDA kernels in SGLang.'
  },
  roles: [
    {name: {zh:'蔚来 NIO', en:'NIO'}, role: {zh:'Infra 部门 · 实习生', en:'Infrastructure intern'}},
    {name: {zh:'华南师范大学', en:'South China Normal University'}, role: {zh:'研究生', en:'Graduate student'}}
  ],
};

export const nav = [
  {id:'home', zh:'首页', en:'Home'},
  {id:'notes', zh:'手记', en:'Notes'},
  {id:'open-source', zh:'开源', en:'Open source'},
  {id:'about', zh:'经历', en:'Experience'}
];

export const base = (lang: Lang) => lang === 'en' ? '/' : '/zh/';
export const pathOf = (lang:Lang, slug?:string) => base(lang) + 'notes/' + (slug ? slug+'/' : '');
export const slugOf = (id:string) => id.slice(id.indexOf('/') + 1);
export const formatDate = (date:string) => date.replaceAll('-', '.');
export const projectName = (repo:string) => ({'vllm-project/vllm':'vLLM','sgl-project/sglang':'SGLang'} as Record<string,string>)[repo] ?? repo.split('/')[1];

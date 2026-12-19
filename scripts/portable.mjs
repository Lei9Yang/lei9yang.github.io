// Keep file previews, GitHub Pages subpaths and root hosting on one build.
import {readFile,writeFile,readdir,stat} from 'node:fs/promises';
import {join,relative,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const dir=fileURLToPath(new URL('../dist/',import.meta.url));
const files=await readdir(dir,{recursive:true});
const pages=files.filter(f=>f.endsWith('.html'));
if (pages.length===0) throw new Error('No pages generated');
for(const page of pages){
  const path=join(dir,page), folder=dirname(path);
  const html=await readFile(path,'utf8');
  const dependencies=new Set();
  function rewrite(_,before,route,after){
    const hashIndex=route.search(/[?#]/);
    let file=hashIndex===-1?route:route.slice(0,hashIndex);
    const suffix=route.slice(file.length);
    if(file.endsWith('/'))file+='index.html';
    const dest=join(dir,decodeURIComponent(file));
    dependencies.add(dest);
    return before+relative(folder,dest).replaceAll('\\','/')+suffix+after;
  }
  // Each picture source uses a single URL selected by a media query.
  const output=html.replace(/((?:href|src|srcset|poster)=")(\/(?!\/)[^"]*)(")/g,rewrite)
    .replace(/(url\(["']?)(\/(?!\/)[^'")]+)(['"]?\))/g,rewrite);
  for (const dep of dependencies) if(!(await stat(dep)).isFile())throw new Error('Missing asset '+dep+' from '+page);
  await writeFile(path,output);
}
console.log('Verified local references on '+pages.length+' pages.');

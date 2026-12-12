import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const js=execFileSync(process.env.MODEL_ESBUILD || './node_modules/.bin/esbuild',['app.js','--bundle','--loader:.jpg=dataurl','--minify','--format=iife','--legal-comments=inline'],{encoding:'utf8',maxBuffer:32*1024*1024});
const html=read('template.html','utf8').replace('/*STYLE*/',()=>read('style.css','utf8')).replace('/*APP*/',()=>js.replace(/<\/script/gi,'<\\/script'));
mkdirSync('docs',{recursive:true});write('docs/index.html',html);

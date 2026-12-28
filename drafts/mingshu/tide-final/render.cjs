'use strict';
const fs = require('node:fs');
const path = require('node:path');
function validate(data) {
  const check=(v,max=30000)=>{
    if(typeof v!=='string'||!v.trim()||v.length>max) throw Error('缺少文字或超過長度上限 '+max);
  };
  check(data.name,16); check(data.lunar,22); check(data.date,10);
  if(!/^\d{4}\.\d{1,2}\.\d{1,2}$/.test(data.date))throw Error('日期請用 YYYY.MM.DD');
  check(data.intro); check(data.closing,90); check(data.motto,42);
  if(!Array.isArray(data.sections)||!data.sections.length)throw Error('缺少章節');
  for(const section of data.sections){
    check(section.title,24);
    if(!Array.isArray(section.blocks)||!section.blocks.length)throw Error('章節缺內容');
    for(const b of section.blocks){
      if(!['item','paragraph','question','year'].includes(b.type))throw Error('未知的段落類型');
      check(b.text,b.type==='paragraph'?30000:90);
    }
  }
}
function render(data){
  validate(data);
  const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  const start=html.indexOf('/*BEGIN_LETTER*/'), end=html.indexOf('/*END_LETTER*/');
  if(start<0||end<start)throw Error('找不到定稿資料區');
  const json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
  return html.slice(0,start+'/*BEGIN_LETTER*/'.length)+json+html.slice(end);
}
module.exports={render};
if(require.main===module){
  const [input,output]=process.argv.slice(2);
  if(!input||!output)throw Error('node render.cjs input.json output.html');
  const data=JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,''));
  fs.writeFileSync(output,render(data),{flag:'wx',mode:0o600});
}

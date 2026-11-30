const {execFileSync}=require('node:child_process');
const cases=require('../e2e-tests/data/cases.json');
function matrix(){
  const report=JSON.parse(execFileSync(process.execPath,[require.resolve('@playwright/test/cli'),'test','--list','--reporter=json'],{encoding:'utf8',maxBuffer:12*1024*1024}));
  const rows=new Map(cases.map(c=>[c.id,{...c,specs:[]}]));
  if(rows.size!==72||cases.some((c,i)=>c.id!=='QV2-'+String(i+1).padStart(3,'0')||!c.steps||!c.expected)) throw Error('Katalog Excel tidak lengkap');
  function walk(suite){
    for(const spec of suite.specs||[]){
      for(const id of spec.title.match(/QV2-\d{3}/g)||[]){
        if(!rows.has(id))throw Error('ID asing '+id);
        rows.get(id).specs.push(spec.file);
      }
    }
    for(const nested of suite.suites||[])walk(nested);
  }
  for(const suite of report.suites)walk(suite);
  return [...rows.values()];
}
module.exports={matrix};


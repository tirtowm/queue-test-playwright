const {createInterface}=require('node:readline/promises');
const {stdin,stdout}=require('node:process');
const fs=require('node:fs/promises');
const path=require('node:path');
const cases=require('../e2e-tests/data/cases.json');
async function main(){
  const id=process.argv[2]?.toUpperCase();
  if(!id){for(const c of cases)console.log(c.id,c.area,'·',c.title);return;}
  const item=cases.find(c=>c.id===id);if(!item)throw Error('ID kasus tidak dikenal: '+id);
  for(const [label,key] of [['Kasus','title'],['PBI','pbi'],['Peran','role'],['Prasyarat','setup'],['Langkah','steps'],['Harapan','expected'],['Bukti','evidence']])console.log(label+' — '+item[key]);
  const rl=createInterface({input:stdin,output:stdout});
  const ask=async(label)=>{let val='';while(!val)val=(await rl.question(label+' > ')).trim();return val;};
  try{
    const build=await ask('Build dan environment'),tester=await ask('Nama penguji');
    let status='';while(!['Lulus','Gagal','Terblokir'].includes(status))status=await ask('Setelah diperiksa, pilih Lulus / Gagal / Terblokir');
    const actual=await ask('Hasil aktual atau alasan terblokir'), evidence=await ask('Lokasi bukti atau referensi blocker');
    const dir=path.join('test-results','guided');await fs.mkdir(dir,{recursive:true});
    const file=path.join(dir,'results.jsonl');
    await fs.appendFile(file,JSON.stringify({time:new Date().toISOString(),id,build,tester,status,actual,evidence})+'\n');console.log('Tersimpan:',path.resolve(file));
  }finally{rl.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});


const fs = require('node:fs');
const path = require('node:path');
const {stripVTControlCharacters} = require('node:util');
const cases = require('../e2e-tests/data/cases.json');
const root = path.join('qa-output', 'collected');
const file = path.join(root, 'ringkasan.md');
const read = filename => JSON.parse(fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''));
function specsOf(suite) {
  return [...(suite.specs || []), ...(suite.suites || []).flatMap(specsOf)];
}
function runUrl(context) {
  return process.env.GITHUB_SERVER_URL + '/' + process.env.GITHUB_REPOSITORY + '/actions/runs/' + context.runId;
}
async function summarize({github,context,core}) {
  const run = runUrl(context);
  const artifacts = await github.paginate(github.rest.actions.listWorkflowRunArtifacts,
    {...context.repo, run_id:context.runId, per_page:100});
  const counts = {Lulus:0,Gagal:0,Skip:0,Flaky:0};
  const details = [], failures = [], groupErrors = [];
  fs.mkdirSync(root,{recursive:true});
  const folders = fs.readdirSync(root);
  for (const spec of JSON.parse(process.env.SPECS)) {
    const prefix = 'queue-group-' + context.runId + '-';
    // Rerun failed jobs dapat menggunakan hasil grup sukses dari attempt sebelumnya.
    const candidates = folders.filter(f=>f.startsWith(prefix) && f.endsWith('-'+spec))
      .map(name=>({name,attempt:Number(name.slice(prefix.length).split('-')[0])}))
      .filter(f=>Number.isInteger(f.attempt) && f.attempt<=Number(process.env.GITHUB_RUN_ATTEMPT))
      .sort((a,b)=>b.attempt-a.attempt);
    const chosen = candidates[0];
    if (!chosen) { groupErrors.push(spec+' — artifact grup tidak tersedia.'); continue; }
    const dir = path.join(root,chosen.name);
    const artifact = artifacts.find(a=>a.name===chosen.name && !a.expired);
    const link = artifact ? '[Unduh laporan dan evidence]('+run+'/artifacts/'+artifact.id+')' : '[Buka run]('+run+')';
    details.push('### '+spec+' · attempt '+chosen.attempt,link,'');
    const reportPath = path.join(dir,'results.json');
    if (!fs.existsSync(reportPath)) {
      const job = fs.existsSync(path.join(dir,'job.json')) ? read(path.join(dir,'job.json')) : {};
      groupErrors.push(spec+' — laporan tes tidak tersedia. Install '+(job.install||'?')+', TypeScript '+(job.check||'?')+', tes '+(job.tests||'?')+'.');
      continue;
    }
    const report = read(reportPath);
    for(const error of report.errors || []) groupErrors.push(spec+' — '+stripVTControlCharacters(error.message||'Error runner').split('\n')[0]);
    for (const item of specsOf(report)) for(const test of item.tests) {
      const result = test.results.at(-1);
      const status = ({expected:'Lulus',unexpected:'Gagal',skipped:'Skip',flaky:'Flaky'})[test.status] || 'Gagal';
      counts[status]++;
      const annotations = [...(test.annotations||[]),...(result?.annotations||[])];
      const reason = annotations.find(a=>a.type==='skip')?.description;
      const seconds = ((result?.duration || 0)/1000).toFixed(1);
      const attachments = [...new Set((result?.attachments||[]).map(a=>a.name))];
      details.push('- **'+status+'** · '+item.title+' ('+seconds+' dtk)'+(reason?' — '+reason:'')+
        (attachments.length?' · Bukti: '+attachments.join(', '):''));
      if(status!=='Gagal' && status!=='Flaky') continue;
      const ids = item.title.match(/QV2-\d{3}/g)||[];
      failures.push('### '+item.title,'',
        'Lokasi: `'+item.file+':'+item.line+'`. Status akhir: `'+(result?.status||test.status)+'`. '+link,'',
        'Reproduksi: jalankan workflow **Satu skenario**, pilih tes ini pada '+spec+' dengan fixture QA yang sama.','');
      if(ids.length===1) {
        const row=cases.find(c=>c.id===ids[0]);
        if(row) failures.push('Langkah: '+row.steps,'','Harapan: '+row.expected,'');
      } else if(ids.length) failures.push('Kasus dalam batch: '+ids.join(', ')+'. Periksa langkah yang berhenti di laporan HTML.','');
      // Cantumkan diagnostik singkat; snapshot halaman lengkap tersedia di artifact.
      for(const error of (result?.errors||[])) {
        const msg=stripVTControlCharacters(error.message||error.value||'Error Playwright').split('Call log:')[0]
          .split('\n').filter(line=>/^(Error:|Locator:|Expected|Timeout:|Received: (true|false|\d+)$)/.test(line.trim()))
          .slice(0,7).join('\n');
        if(msg) failures.push('    '+msg.replaceAll('\n','\n    '),'');
      }
      if(attachments.length) failures.push('Lampiran Playwright: '+attachments.join(', ')+'.','');
    }
    details.push('');
  }
  const heading = process.env.MODE+' '+(process.env.SELECTION||'');
  const summary=['## '+heading.trim(),'','Commit `'+context.sha+'` · [Run #'+context.runId+']('+run+')','',
    Object.entries(counts).map(([k,v])=>'**'+k+' '+v+'**').join(' · '),''];
  if(groupErrors.length) summary.push('### Kendala runner','',...groupErrors.map(x=>'- '+x),'');
  if(failures.length) summary.push('## Detail kegagalan','',...failures);
  const body=[...summary,'## Hasil per grup','',...details].join('\n');
  fs.writeFileSync(file,body);
  await core.summary.addRaw(body).write();
}
async function publish({github,context,core}) {
  const marker='<!-- queue-qa-run:'+context.runId+' -->';
  const run=runUrl(context);
  const full=process.env.FULL_URL?'[Unduh artifact seluruh grup]('+process.env.FULL_URL+')\n\n':'';
  const summary=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'Ringkasan tidak berhasil dibuat. Periksa log job report.';
  const body=[marker,full+summary.slice(0,59000),'[Log eksekusi]('+run+')'].join('\n\n');
  const title=('[Queue QA] '+process.env.MODE+' '+(process.env.SELECTION||'')+' · run '+context.runNumber).slice(0,240);
  const issues=await github.paginate(github.rest.issues.listForRepo,{...context.repo,state:'all',per_page:100});
  const existing=issues.find(x=>!x.pull_request && x.body?.includes(marker));
  const {data}=existing
    ? await github.rest.issues.update({...context.repo,issue_number:existing.number,title,body})
    : await github.rest.issues.create({...context.repo,title,body});
  core.info('Issue hasil QA: '+data.html_url);
}
module.exports={summarize,publish};

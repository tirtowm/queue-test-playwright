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
  const failedScenarios = [];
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
      if (test.status === 'unexpected') failedScenarios.push({spec, title:item.title, id:item.id});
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
  core.setOutput('failures', JSON.stringify(failedScenarios));
  fs.writeFileSync(file,body);
  await core.summary.addRaw(body).write();
  if (process.env.MODE === 'full-per-group' && groupErrors.length) core.setFailed('Laporan grup tidak lengkap atau mengandung error runner.');
}
function diagnostics(result) {
  if (!result) return 'Laporan eksekusi skenario tidak tersedia.';
  const errors = (result.errors || []).map(error =>
    stripVTControlCharacters(error.message || error.value || 'Error Playwright')
      .split('Call log:')[0].trim().slice(0, 2000));
  const attachments = (result.attachments || []).map(a => a.name);
  return [
    'Status Playwright: ' + result.status,
    ...errors.map(message => '    ' + message.replaceAll('\n', '\n    ')),
    attachments.length ? 'Lampiran dalam artifact: ' + attachments.join(', ') : ''
  ].filter(Boolean).join('\n\n');
}

function evidenceLink(context) {
  return process.env.EVIDENCE_URL ? '[Unduh laporan dan lampiran](' + process.env.EVIDENCE_URL + ')' :
    '[Lihat log job](' + runUrl(context) + ')';
}

async function recordResults({github, context, core}) {
  const {QA_SPEC: spec, TEST_ID: retryId, TEST_OUTCOME: outcome} = process.env;
  const report = read(path.join('qa-output', spec, 'results.json'));
  const items = specsOf(report);
  if (retryId && (items.length !== 1 || items[0].id !== retryId || items[0].tests.length !== 1)) {
    throw Error('Laporan uji ulang tidak sesuai dengan skenario yang diminta.');
  }
  const tests = items.flatMap(item => item.tests);
  const interrupted = tests.some(test => test.results.some(result => result.status === 'interrupted'));
  if (report.errors?.length || interrupted ||
      (outcome === 'failure' && !tests.some(test => test.status === 'unexpected'))) {
    core.setFailed('Eksekusi tidak lengkap atau mengalami error di luar skenario.');
  }

  const open = await github.paginate(github.rest.issues.listForRepo,
    {...context.repo, state:'open', per_page:100});
  for (const item of items) {
    const test = item.tests[0];
    const result = test?.results.at(-1);
    const passed = test?.status === 'expected' && result?.status === 'passed';
    const failed = test?.status === 'unexpected' && ['failed', 'timedOut'].includes(result?.status);
    if (retryId && !passed) core.setFailed('Uji ulang belum lulus.');
    if (!failed && (!passed || report.errors?.length || (retryId && outcome !== 'success'))) continue;

    const key = '<!-- queue-scenario:' + item.id + ' -->';
    const issue = open.find(entry => !entry.pull_request && entry.body?.includes(key)) ||
      open.find(entry => !entry.pull_request && !entry.body?.includes('<!-- queue-scenario:') &&
        [item.title, '[Queue QA] ' + item.title].includes(entry.title));
    if (passed && !issue) continue;

    const event = '<!-- queue-result:' + [context.runId, process.env.GITHUB_RUN_ATTEMPT,
      retryId ? 'retry' : 'initial', item.id].join(':') + ' -->';
    const stage = retryId ? 'Uji ulang' : 'Tes';
    const row = cases.find(c => item.title.includes(c.id) && item.title.match(/QV2-\d{3}/g)?.length === 1);
    const body = [event, '**' + stage + (passed ? ' lulus.**' : ' gagal.**'), item.title,
      'Lokasi: `' + spec + ':' + item.line + '`',
      failed && 'Reproduksi: jalankan workflow Satu skenario pada commit `' + context.sha + '`.',
      failed && row && 'Langkah: ' + row.steps, failed && row && 'Expected: ' + row.expected,
      diagnostics(result), evidenceLink(context), '[Run QA](' + runUrl(context) + ')'
    ].filter(Boolean).join('\n\n');
    if (!issue) {
      await github.rest.issues.create({...context.repo, title:item.title.slice(0, 240), body:key + '\n\n' + body});
      continue;
    }
    const target = {...context.repo, issue_number:issue.number};
    if (!issue.body?.includes(event)) {
      const comments = await github.paginate(github.rest.issues.listComments, {...target, per_page:100});
      if (!comments.some(comment => comment.body?.includes(event))) {
        await github.rest.issues.createComment({...target, body});
      }
    }
    if (passed) await github.rest.issues.update({...target, state:'closed', state_reason:'completed'});
  }
}
module.exports = {summarize, recordResults};

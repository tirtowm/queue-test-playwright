const rows=require('./coverage.cjs').matrix();
for(const row of rows)console.log(row.id, row.specs.length?'Playwright + cek AC':'Terpandu',row.title);
console.log(rows.length+' kasus Excel; '+rows.filter(r=>r.specs.length).length+' memiliki pemeriksaan Playwright bertanda ID. Sisanya melalui npm run guided. Pemetaan bukan hasil lulus.');


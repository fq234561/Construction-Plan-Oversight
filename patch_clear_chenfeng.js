const fs = require('fs');
const base = 'C:/Users/Administrator/.openclaw/workspace/db';
const supPath = `${base}/监理数据库.json`;
const peoplePath = `${base}/人员数据库.json`;
const supCsvPath = `${base}/监理数据库.csv`;
const peopleCsvPath = `${base}/人员数据库.csv`;

const sup = JSON.parse(fs.readFileSync(supPath, 'utf8').replace(/^\uFEFF/, ''));
for (const r of sup) {
  if (r.area === '江北' && r.constructionCompany === '武汉虹信技术服务有限责任公司' && r.supervisorName === '陈锋') {
    r.supervisorEmail = '';
  }
}
fs.writeFileSync(supPath, JSON.stringify(sup, null, 2), 'utf8');

const peopleDb = JSON.parse(fs.readFileSync(peoplePath, 'utf8').replace(/^\uFEFF/, ''));
for (const p of peopleDb.people) {
  if (p.personKey === '陈锋__江北__武汉虹信技术服务有限责任公司') {
    p.emails = [];
  }
}
fs.writeFileSync(peoplePath, JSON.stringify(peopleDb, null, 2), 'utf8');

function toCsv(rows, headers) {
  return [headers.join(',')]
    .concat(rows.map(row => headers.map(h => '"' + String(row[h] ?? '').replace(/"/g, '""') + '"').join(',')))
    .join('\n');
}

const supHeaders = ['id','area','constructionCompany','supervisionCompany','supervisorName','supervisorRole','supervisorPhone','supervisorDingTalkName','supervisorDingTalkId','projectManager','projectManagerEmail','admin','adminEmail','linkedTeamLeaders','supervisorEmail','status','notes'];
fs.writeFileSync(supCsvPath, toCsv(sup, supHeaders), 'utf8');

const peopleHeaders = ['personKey','name','roles','areas','companies','teamLeaders','linkedTeamLeaders','projectManagerOf','adminOf','supervisionCompanies','supervisorRole','supervisorPhone','supervisorDingTalkName','supervisorDingTalkId','emails','notes','status','sources'];
const peopleRows = peopleDb.people.map(row => ({
  ...row,
  roles: (row.roles || []).join('；'),
  areas: (row.areas || []).join('；'),
  companies: (row.companies || []).join('；'),
  teamLeaders: (row.teamLeaders || []).join('；'),
  linkedTeamLeaders: (row.linkedTeamLeaders || []).join('；'),
  projectManagerOf: (row.projectManagerOf || []).join('；'),
  adminOf: (row.adminOf || []).join('；'),
  supervisionCompanies: (row.supervisionCompanies || []).join('；'),
  emails: (row.emails || []).join('；'),
  notes: (row.notes || []).join('；'),
  sources: (row.sources || []).join('；'),
}));
fs.writeFileSync(peopleCsvPath, toCsv(peopleRows, peopleHeaders), 'utf8');

console.log('patched');

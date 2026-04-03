const fs = require('fs');
const base = 'C:/Users/Administrator/.openclaw/workspace/db';
const peoplePath = `${base}/人员数据库.json`;
const peopleCsvPath = `${base}/人员数据库.csv`;

const db = JSON.parse(fs.readFileSync(peoplePath, 'utf8').replace(/^\uFEFF/, ''));
for (const p of db.people) {
  if (p.name === '方祺') {
    if (!Array.isArray(p.groupIds)) p.groupIds = [];
    if (!Array.isArray(p.dingtalkNames)) p.dingtalkNames = [];
    if (!p.groupIds.includes('0146025635081631705846')) p.groupIds.push('0146025635081631705846');
    if (!p.dingtalkNames.includes('方祺')) p.dingtalkNames.push('方祺');
  }
}
fs.writeFileSync(peoplePath, JSON.stringify(db, null, 2), 'utf8');

const headers = ['personKey','name','roles','areas','companies','teamLeaders','linkedTeamLeaders','projectManagerOf','adminOf','supervisionCompanies','supervisorRole','supervisorPhone','supervisorDingTalkName','supervisorDingTalkId','groupIds','dingtalkNames','emails','notes','status','sources'];
const rows = db.people.map(row => ({
  ...row,
  roles: (row.roles || []).join('；'),
  areas: (row.areas || []).join('；'),
  companies: (row.companies || []).join('；'),
  teamLeaders: (row.teamLeaders || []).join('；'),
  linkedTeamLeaders: (row.linkedTeamLeaders || []).join('；'),
  projectManagerOf: (row.projectManagerOf || []).join('；'),
  adminOf: (row.adminOf || []).join('；'),
  supervisionCompanies: (row.supervisionCompanies || []).join('；'),
  groupIds: (row.groupIds || []).join('；'),
  dingtalkNames: (row.dingtalkNames || []).join('；'),
  emails: (row.emails || []).join('；'),
  notes: (row.notes || []).join('；'),
  sources: (row.sources || []).join('；'),
}));
const csv = [headers.join(',')].concat(rows.map(r => headers.map(h => '"' + String(r[h] ?? '').replace(/"/g, '""') + '"').join(','))).join('\n');
fs.writeFileSync(peopleCsvPath, csv, 'utf8');

const result = db.people.filter(x => x.name === '方祺');
console.log(JSON.stringify(result, null, 2));

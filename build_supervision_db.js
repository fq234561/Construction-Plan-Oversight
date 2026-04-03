const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const workspace = 'C:/Users/Administrator/.openclaw/workspace';
const dbDir = path.join(workspace, 'db');
const sourceFile = '人员映射关系.xlsx';
const sourcePath = path.join(workspace, sourceFile);

if (!fs.existsSync(sourcePath)) throw new Error(`未找到源文件: ${sourcePath}`);

function readJsonIfExists(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
}
function normalize(value) { return String(value ?? '').replace(/\r/g, '').trim(); }
function splitMulti(value) { return normalize(value).split(/[；;、,，\n]+/).map(v => v.trim()).filter(Boolean); }
function unique(arr) { return Array.from(new Set((arr || []).filter(Boolean))); }
function addUnique(arr, value) { if (value && !arr.includes(value)) arr.push(value); }
function addMany(arr, values) { for (const v of values) addUnique(arr, v); }
function toCsv(rows, headers) {
  return [headers.join(',')].concat(rows.map(row => headers.map(h => '"' + String(row[h] ?? '').replace(/"/g, '""') + '"').join(','))).join('\n');
}
function contextKey(name, area, company) { return `${normalize(name)}__${normalize(area)}__${normalize(company)}`; }

const wb = XLSX.readFile(sourcePath);
const ws2 = wb.Sheets['Sheet2'];
const ws3 = wb.Sheets['Sheet3'];
const merges2 = ws2['!merges'] || [];

function mergedValue(ws, merges, r, c) {
  const hit = merges.find(m => r >= m.s.r && r <= m.e.r && c >= m.s.c && c <= m.e.c);
  const rr = hit ? hit.s.r : r;
  const cc = hit ? hit.s.c : c;
  const cell = ws[XLSX.utils.encode_cell({ r: rr, c: cc })];
  return normalize(cell ? cell.v : '');
}

const range2 = XLSX.utils.decode_range(ws2['!ref']);
const teams = [];
for (let r = 1; r <= range2.e.r; r++) {
  const area = mergedValue(ws2, merges2, r, 0);
  const company = mergedValue(ws2, merges2, r, 1);
  const teamLeader = mergedValue(ws2, merges2, r, 2);
  const projectManager = mergedValue(ws2, merges2, r, 3);
  const projectManagerEmail = mergedValue(ws2, merges2, r, 4);
  const admin = mergedValue(ws2, merges2, r, 5);
  const adminEmail = mergedValue(ws2, merges2, r, 6);
  const supervisorName = mergedValue(ws2, merges2, r, 7);
  const supervisorEmail = mergedValue(ws2, merges2, r, 8);
  if (!teamLeader || teamLeader === '施工队长') continue;
  teams.push({
    sourceSheet: 'Sheet2',
    area,
    company,
    teamLeader,
    projectManager,
    projectManagerEmail,
    admin,
    adminEmail,
    supervisorName,
    supervisorEmail,
  });
}

const sheet3 = XLSX.utils.sheet_to_json(ws3, { defval: '' });
const reportingTeams = [];
let reportArea = '', reportCompany = '';
for (const row of sheet3) {
  const area = normalize(row['__EMPTY']);
  const company = normalize(row['__EMPTY_1']);
  const reportedName = normalize(row['__EMPTY_2']);
  if (area) reportArea = area;
  if (company) reportCompany = company;
  if (!reportedName || reportedName === '报备名称') continue;
  reportingTeams.push({ sourceSheet: 'Sheet3', area: reportArea, company: reportCompany, reportedName });
}

const existingSupervisionRows = readJsonIfExists(path.join(dbDir, '监理数据库.json'), []);
const existingSupervisionMap = new Map(existingSupervisionRows.map(row => [`${normalize(row.area)}__${normalize(row.constructionCompany)}`, row]));
const supervisionMap = new Map();
for (const team of teams) {
  const key = `${team.area}__${team.company}`;
  const existing = existingSupervisionMap.get(key) || {};
  if (!supervisionMap.has(key)) {
    supervisionMap.set(key, {
      id: 0,
      area: team.area,
      constructionCompany: team.company,
      supervisionCompany: normalize(existing.supervisionCompany),
      supervisorName: team.supervisorName || normalize(existing.supervisorName),
      supervisorRole: normalize(existing.supervisorRole),
      supervisorPhone: normalize(existing.supervisorPhone),
      supervisorDingTalkName: normalize(existing.supervisorDingTalkName),
      supervisorDingTalkId: normalize(existing.supervisorDingTalkId),
      projectManager: team.projectManager,
      admin: team.admin,
      linkedTeamLeaders: [],
      status: normalize(existing.status),
      notes: normalize(existing.notes),
      projectManagerEmail: team.projectManagerEmail,
      adminEmail: team.adminEmail,
      supervisorEmail: team.supervisorEmail,
    });
  }
  const row = supervisionMap.get(key);
  addUnique(row.linkedTeamLeaders, team.teamLeader);
  if (!row.projectManager && team.projectManager) row.projectManager = team.projectManager;
  if (!row.admin && team.admin) row.admin = team.admin;
  if (!row.projectManagerEmail && team.projectManagerEmail) row.projectManagerEmail = team.projectManagerEmail;
  if (!row.adminEmail && team.adminEmail) row.adminEmail = team.adminEmail;
  if (!row.supervisorName && team.supervisorName) row.supervisorName = team.supervisorName;
  if (!row.supervisorEmail && team.supervisorEmail) row.supervisorEmail = team.supervisorEmail;
}

const supervisionRows = Array.from(supervisionMap.values())
  .sort((a, b) => `${a.area}_${a.constructionCompany}`.localeCompare(`${b.area}_${b.constructionCompany}`, 'zh-CN'))
  .map((row, index) => ({
    ...row,
    id: index + 1,
    linkedTeamLeaders: unique(row.linkedTeamLeaders).join('；'),
    status: row.status || (row.supervisorName ? '已补充监理姓名' : '待补充'),
  }));

function blankPerson(name, area, company) {
  return {
    personKey: contextKey(name, area, company),
    name: normalize(name),
    areas: unique([area]),
    companies: unique([company]),
    roles: [],
    teamLeaders: [],
    linkedTeamLeaders: [],
    projectManagerOf: [],
    adminOf: [],
    supervisionCompanies: [],
    supervisorRole: '',
    supervisorPhone: '',
    supervisorDingTalkName: '',
    supervisorDingTalkId: '',
    emails: [],
    notes: [],
    status: '待补充',
    sources: [],
  };
}

const peopleMap = new Map();
function ensurePerson(name, area, company) {
  const n = normalize(name);
  if (!n) return null;
  const key = contextKey(n, area, company);
  if (!peopleMap.has(key)) peopleMap.set(key, blankPerson(n, area, company));
  return peopleMap.get(key);
}

for (const team of teams) {
  const leader = ensurePerson(team.teamLeader, team.area, team.company);
  addUnique(leader.roles, '施工队长');
  addUnique(leader.teamLeaders, team.teamLeader);
  if (team.projectManager) addUnique(leader.projectManagerOf, `${team.area}|${team.company}|${team.projectManager}`);
  if (team.admin) addUnique(leader.adminOf, `${team.area}|${team.company}|${team.admin}`);
  addUnique(leader.sources, '施工队伍映射关系.json');

  const pm = ensurePerson(team.projectManager, team.area, team.company);
  if (pm) {
    addUnique(pm.roles, '项目经理');
    addUnique(pm.linkedTeamLeaders, team.teamLeader);
    addUnique(pm.emails, team.projectManagerEmail);
    addUnique(pm.sources, '施工队伍映射关系.json');
    if (team.projectManagerEmail) pm.status = '部分补充';
  }

  const admin = ensurePerson(team.admin, team.area, team.company);
  if (admin) {
    addUnique(admin.roles, '管理员');
    addUnique(admin.linkedTeamLeaders, team.teamLeader);
    addUnique(admin.emails, team.adminEmail);
    addUnique(admin.sources, '施工队伍映射关系.json');
    if (team.adminEmail) admin.status = '部分补充';
  }

  const supervisor = ensurePerson(team.supervisorName, team.area, team.company);
  if (supervisor) {
    addUnique(supervisor.roles, '监理人员');
    addUnique(supervisor.linkedTeamLeaders, team.teamLeader);
    addUnique(supervisor.emails, team.supervisorEmail);
    addUnique(supervisor.sources, '监理数据库.json');
    supervisor.status = team.supervisorName ? '已补充监理姓名' : supervisor.status;
    if (team.supervisorEmail) supervisor.status = '部分补充';
  }
}

for (const row of supervisionRows) {
  const supervisor = ensurePerson(row.supervisorName, row.area, row.constructionCompany);
  if (!supervisor) continue;
  addUnique(supervisor.roles, '监理人员');
  addMany(supervisor.linkedTeamLeaders, splitMulti(row.linkedTeamLeaders));
  addUnique(supervisor.supervisionCompanies, row.supervisionCompany);
  addUnique(supervisor.emails, row.supervisorEmail);
  if (!supervisor.supervisorRole && row.supervisorRole) supervisor.supervisorRole = row.supervisorRole;
  if (!supervisor.supervisorPhone && row.supervisorPhone) supervisor.supervisorPhone = row.supervisorPhone;
  if (!supervisor.supervisorDingTalkName && row.supervisorDingTalkName) supervisor.supervisorDingTalkName = row.supervisorDingTalkName;
  if (!supervisor.supervisorDingTalkId && row.supervisorDingTalkId) supervisor.supervisorDingTalkId = row.supervisorDingTalkId;
  addUnique(supervisor.sources, '监理数据库.json');
}

const people = Array.from(peopleMap.values()).map(person => ({
  ...person,
  roles: unique(person.roles),
  areas: unique(person.areas),
  companies: unique(person.companies),
  teamLeaders: unique(person.teamLeaders),
  linkedTeamLeaders: unique(person.linkedTeamLeaders),
  projectManagerOf: unique(person.projectManagerOf),
  adminOf: unique(person.adminOf),
  supervisionCompanies: unique(person.supervisionCompanies),
  emails: unique(person.emails),
  notes: unique(person.notes),
  sources: unique(person.sources),
})).sort((a,b) => a.personKey.localeCompare(b.personKey,'zh-CN'));

fs.mkdirSync(dbDir, { recursive: true });
fs.writeFileSync(path.join(dbDir, '施工队伍映射关系.json'), JSON.stringify({ sourceFile, teams, reportingTeams }, null, 2), 'utf8');
const supervisionHeaders = ['id','area','constructionCompany','supervisionCompany','supervisorName','supervisorRole','supervisorPhone','supervisorDingTalkName','supervisorDingTalkId','projectManager','projectManagerEmail','admin','adminEmail','linkedTeamLeaders','supervisorEmail','status','notes'];
fs.writeFileSync(path.join(dbDir, '监理数据库.json'), JSON.stringify(supervisionRows, null, 2), 'utf8');
fs.writeFileSync(path.join(dbDir, '监理数据库.csv'), toCsv(supervisionRows, supervisionHeaders), 'utf8');
const peopleDb = {
  generatedAt: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' }) + ' +08:00',
  sourceFiles: ['db/施工队伍映射关系.json','db/监理数据库.json'],
  personCount: people.length,
  schemaVersion: 'v5',
  mergeRule: '按单元格合并范围精确取值 + 按 姓名+区域+单位 归并',
  people,
};
fs.writeFileSync(path.join(dbDir, '人员数据库.json'), JSON.stringify(peopleDb, null, 2), 'utf8');
const peopleHeaders = ['personKey','name','roles','areas','companies','teamLeaders','linkedTeamLeaders','projectManagerOf','adminOf','supervisionCompanies','supervisorRole','supervisorPhone','supervisorDingTalkName','supervisorDingTalkId','emails','notes','status','sources'];
const peopleCsvRows = people.map(row => ({ ...row,
  roles: row.roles.join('；'), areas: row.areas.join('；'), companies: row.companies.join('；'), teamLeaders: row.teamLeaders.join('；'), linkedTeamLeaders: row.linkedTeamLeaders.join('；'), projectManagerOf: row.projectManagerOf.join('；'), adminOf: row.adminOf.join('；'), supervisionCompanies: row.supervisionCompanies.join('；'), emails: row.emails.join('；'), notes: row.notes.join('；'), sources: row.sources.join('；')
}));
fs.writeFileSync(path.join(dbDir, '人员数据库.csv'), toCsv(peopleCsvRows, peopleHeaders), 'utf8');
fs.writeFileSync(path.join(dbDir, '人员数据库说明.md'), ['# 人员数据库说明','','## 本次修正','- 修复了监理邮箱列错误续传问题','- 现改为按 Excel 合并单元格范围精确读取每一行的值','- 不再使用 supervisorEmail 的全局续传逻辑','- 继续按 姓名 + 区域 + 单位 严格归并，避免串数据'].join('\n'),'utf8');
console.log(JSON.stringify({ sourceFile, teamCount: teams.length, reportingCount: reportingTeams.length, supervisionCount: supervisionRows.length, personCount: people.length, mergeRule: 'merged-cell precise + 姓名区域单位' }, null, 2));

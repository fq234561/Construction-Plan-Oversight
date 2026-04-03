const fs = require('fs');
const XLSX = require('xlsx');

const workspace = 'C:/Users/Administrator/.openclaw/workspace';
const dbDir = `${workspace}/db`;
const xlsxPath = `${workspace}/施工计划.xlsx`;
const planDbPath = `${dbDir}/施工计划数据库.json`;
const planCsvPath = `${dbDir}/施工计划数据库.csv`;

function readJson(path) {
  return JSON.parse(fs.readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
}
function normalize(v) { return String(v ?? '').replace(/\r/g, '').trim(); }
function excelDateToYmd(v) {
  if (typeof v === 'number' && Number.isFinite(v)) {
    const d = XLSX.SSF.parse_date_code(v);
    if (d) return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;
  }
  const s = normalize(v);
  return s;
}
function companyAlias(s) {
  s = normalize(s);
  const map = {
    '广脉': '广脉科技股份有限公司',
    '嘉环': '嘉环科技股份有限公司',
    '纵横': '杭州纵横通信股份有限公司',
    '虹信': '武汉虹信技术服务有限责任公司',
    '浙天': '浙江浙天通信工程有限公司',
    '润建': '润建股份有限公司',
    '铁马': '南京铁马信息技术有限公司',
    '八方': '浙江八方电信有限公司',
  };
  return map[s] || s;
}
function buildWorkSite(am, pm) {
  const a = normalize(am), b = normalize(pm);
  if (a && b && a !== b) return `${a}；${b}`;
  return a || b;
}
function csv(rows, headers) {
  return [headers.join(',')]
    .concat(rows.map(row => headers.map(h => '"' + String(row[h] ?? '').replace(/"/g, '""') + '"').join(',')))
    .join('\n');
}

const planDb = readJson(planDbPath);
const wb = XLSX.readFile(xlsxPath);
const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });

const teams = planDb.teams || [];
function matchTeam(area, companyFull, leaderName) {
  const leader = normalize(leaderName);
  const exact = teams.find(t => t.area === area && t.company === companyFull && normalize(t.teamLeader).endsWith(leader));
  if (exact) return exact;
  const fuzzy = teams.find(t => t.area === area && normalize(t.teamLeader).endsWith(leader));
  return fuzzy || null;
}

const importedPlans = rows.map((row, idx) => {
  const area = normalize(row['区域']);
  const company = companyAlias(row['施工单位']);
  const leader = normalize(row['施工现场负责人']);
  const matched = matchTeam(area, company, leader);
  const planDate = excelDateToYmd(row['日期']);
  return {
    planId: `PLAN-${planDate}-${String(idx + 1).padStart(3, '0')}`,
    planDate,
    area,
    company: matched?.company || company,
    teamLeader: matched?.teamLeader || leader,
    projectManager: matched?.projectManager || '',
    admin: matched?.admin || '',
    supervisorName: normalize(row['现场监理员']),
    workSite: buildWorkSite(row['施工地点上午'], row['施工地点下午']),
    workContent: [normalize(row['项目名称']), normalize(row['属性'])].filter(Boolean).join('｜'),
    plannedHeadcount: normalize(row['施工数']),
    keyTrades: normalize(row['关键环节']),
    startTime: '',
    endTime: '',
    reporter: '',
    reportedAt: '',
    status: '已提交',
    actualHeadcount: '',
    checkResult: '',
    checker: '',
    checkedAt: '',
    notes: [normalize(row['异常情况']), normalize(row['备注']), normalize(row['车辆信息']) ? `车辆:${normalize(row['车辆信息'])}` : '', normalize(row['联系方式']) ? `联系方式:${normalize(row['联系方式'])}` : '', normalize(row['监理明日巡检计划']) ? `监理巡检计划:${normalize(row['监理明日巡检计划'])}` : '', normalize(row['施工单位是否执行']) ? `施工单位是否执行:${normalize(row['施工单位是否执行'])}` : '', normalize(row['监理是否执行']) ? `监理是否执行:${normalize(row['监理是否执行'])}` : ''].filter(Boolean).join('；'),
  };
});

planDb.generatedAt = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' }) + ' +08:00';
planDb.planCount = importedPlans.length;
planDb.plans = importedPlans;
planDb.lastImport = {
  sourceFile: '施工计划.xlsx',
  importedSheet: wb.SheetNames[0],
  importedCount: importedPlans.length,
};

fs.writeFileSync(planDbPath, JSON.stringify(planDb, null, 2), 'utf8');
const headers = ['planId','planDate','area','company','teamLeader','projectManager','admin','supervisorName','workSite','workContent','plannedHeadcount','keyTrades','startTime','endTime','reporter','reportedAt','status','actualHeadcount','checkResult','checker','checkedAt','notes'];
fs.writeFileSync(planCsvPath, csv(importedPlans, headers), 'utf8');
console.log(JSON.stringify({ importedCount: importedPlans.length, firstPlans: importedPlans.slice(0, 2) }, null, 2));

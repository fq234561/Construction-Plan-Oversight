const fs = require('fs');

const workspace = 'C:/Users/Administrator/.openclaw/workspace';
const dbDir = `${workspace}/db`;

const src = JSON.parse(
  fs.readFileSync(`${dbDir}/施工队伍映射关系.json`, 'utf8').replace(/^\uFEFF/, '')
);

const teamMap = new Map();
for (const t of src.teams) {
  const key = [t.area, t.company, t.teamLeader].join('__');
  if (!teamMap.has(key)) {
    teamMap.set(key, {
      area: t.area,
      company: t.company,
      teamLeader: t.teamLeader,
      projectManager: t.projectManager || '',
      projectManagerEmail: t.projectManagerEmail || '',
      admin: t.admin || '',
      adminEmail: t.adminEmail || '',
    });
  }
}

const teams = [...teamMap.values()].sort((a, b) =>
  `${a.area}${a.company}${a.teamLeader}`.localeCompare(`${b.area}${b.company}${b.teamLeader}`, 'zh-CN')
);

const db = {
  generatedAt: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' }) + ' +08:00',
  schemaVersion: 'v1',
  description: '施工计划数据库（最小可用版）',
  sourceFiles: ['db/施工队伍映射关系.json', 'db/人员数据库.json'],
  teamCount: teams.length,
  planCount: 0,
  planStatusEnum: ['待确认', '已提交', '已核验', '已完工', '已取消'],
  teams,
  plans: [],
};

function toCsv(rows, headers) {
  return [headers.join(',')]
    .concat(rows.map(row => headers.map(h => '"' + String(row[h] ?? '').replace(/"/g, '""') + '"').join(',')))
    .join('\n');
}

const teamHeaders = ['area', 'company', 'teamLeader', 'projectManager', 'projectManagerEmail', 'admin', 'adminEmail'];
const planHeaders = [
  'planId', 'planDate', 'area', 'company', 'teamLeader', 'projectManager', 'admin', 'supervisorName',
  'workSite', 'workContent', 'plannedHeadcount', 'keyTrades', 'startTime', 'endTime',
  'reporter', 'reportedAt', 'status', 'actualHeadcount', 'checkResult', 'checker', 'checkedAt', 'notes'
];

fs.writeFileSync(`${dbDir}/施工计划数据库.json`, JSON.stringify(db, null, 2), 'utf8');
fs.writeFileSync(`${dbDir}/施工计划队伍清单.csv`, toCsv(teams, teamHeaders), 'utf8');
fs.writeFileSync(`${dbDir}/施工计划数据库.csv`, toCsv([], planHeaders), 'utf8');

const md = [
  '# 施工计划数据库说明',
  '',
  '## 目标',
  '建立可持续维护的施工计划主库，用于记录每日施工计划、次日核查、异常比对与通报。',
  '',
  '## 当前文件',
  '- db/施工计划数据库.json：主库（含队伍清单 + 计划记录）',
  '- db/施工计划数据库.csv：计划记录表（当前空表，待录入）',
  '- db/施工计划队伍清单.csv：从施工队伍映射关系提取的队伍基础清单',
  '',
  '## 当前结构',
  '### plans 计划记录字段',
  '- planId：计划ID',
  '- planDate：施工日期',
  '- area：区域',
  '- company：施工单位',
  '- teamLeader：施工队长',
  '- projectManager：项目经理',
  '- admin：管理员',
  '- supervisorName：监理姓名',
  '- workSite：施工地点/站点',
  '- workContent：施工内容',
  '- plannedHeadcount：计划人数',
  '- keyTrades：关键工种',
  '- startTime / endTime：计划起止时间',
  '- reporter：提报人',
  '- reportedAt：提报时间',
  '- status：待确认 / 已提交 / 已核验 / 已完工 / 已取消',
  '- actualHeadcount：实际出工人数',
  '- checkResult：核查结果',
  '- checker：核查人',
  '- checkedAt：核查时间',
  '- notes：备注',
  '',
  '## 当前初始化结果',
  `- 队伍数：${teams.length}`,
  '- 计划记录数：0',
  '',
  '## 下一步建议',
  '1. 先约定群内施工计划提报格式',
  '2. 按天录入 plans',
  '3. 次日补 actualHeadcount / checkResult',
  '4. 再做异常通报逻辑',
].join('\n');

fs.writeFileSync(`${dbDir}/施工计划数据库说明.md`, md, 'utf8');

console.log(JSON.stringify({
  teamCount: teams.length,
  files: ['施工计划数据库.json', '施工计划数据库.csv', '施工计划队伍清单.csv', '施工计划数据库说明.md']
}, null, 2));

const fs = require('fs');
const base = 'C:/Users/Administrator/.openclaw/workspace/package/dist';
const outDir = 'C:/Users/Administrator/.openclaw/workspace/db';

function read(name) {
  return JSON.parse(fs.readFileSync(`${base}/${name}`, 'utf8').replace(/^\uFEFF/, ''));
}
function csv(rows, headers) {
  return [headers.join(',')]
    .concat(rows.map(r => headers.map(h => '"' + String(r[h] ?? '').replace(/"/g, '""') + '"').join(',')))
    .join('\n');
}

const cities = read('cities.json');
const areas = read('areas.json');
const streets = read('streets.json');
const villages = read('villages.json');

const ningboCity = cities.find(x => String(x.code) === '330200' || x.name === '宁波市');
if (!ningboCity) throw new Error('未找到宁波市');

const ningboAreas = areas.filter(x => String(x.cityCode || x.parentCode || '').startsWith('3302') || String(x.code).startsWith('3302'));
const areaCodes = new Set(ningboAreas.map(x => String(x.code)));
const ningboStreets = streets.filter(x => areaCodes.has(String(x.areaCode || x.parentCode || '').slice(0,6)) || areaCodes.has(String(x.areaCode || x.parentCode || '')) || String(x.code).startsWith('3302'));
const streetCodes = new Set(ningboStreets.map(x => String(x.code)));
const ningboVillages = villages.filter(x => streetCodes.has(String(x.streetCode || x.parentCode || '').slice(0,9)) || streetCodes.has(String(x.streetCode || x.parentCode || '')) || String(x.code).startsWith('3302'));

const areaByCode = new Map(ningboAreas.map(x => [String(x.code), x]));
const streetByCode = new Map(ningboStreets.map(x => [String(x.code), x]));

const flat = [];
for (const v of ningboVillages) {
  const streetCode = String(v.streetCode || v.parentCode || '').slice(0,9) || String(v.parentCode || '');
  const street = streetByCode.get(streetCode) || ningboStreets.find(s => String(v.code).startsWith(String(s.code)));
  const areaCode = street ? String(street.areaCode || street.parentCode || '').slice(0,6) : String(v.code).slice(0,6);
  const area = areaByCode.get(areaCode) || ningboAreas.find(a => String(v.code).startsWith(String(a.code)));
  flat.push({
    province: '浙江省',
    city: '宁波市',
    district: area?.name || '',
    districtCode: area?.code || '',
    township: street?.name || '',
    townshipCode: street?.code || '',
    village: v.name || '',
    villageCode: v.code || '',
  });
}

const db = {
  generatedAt: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' }) + ' +08:00',
  schemaVersion: 'v1',
  source: 'china-division@2.7.0',
  scope: '浙江省宁波市',
  city: ningboCity,
  districtCount: ningboAreas.length,
  townshipCount: ningboStreets.length,
  villageCount: ningboVillages.length,
  districts: ningboAreas,
  townships: ningboStreets,
  villages: ningboVillages,
  flat,
};

fs.writeFileSync(`${outDir}/宁波行政区划映射.json`, JSON.stringify(db, null, 2), 'utf8');
fs.writeFileSync(`${outDir}/宁波行政区划映射.csv`, csv(flat, ['province','city','district','districtCode','township','townshipCode','village','villageCode']), 'utf8');
fs.writeFileSync(`${outDir}/宁波行政区划映射说明.md`, [
  '# 宁波行政区划映射说明',
  '',
  '- 数据来源：china-division@2.7.0',
  '- 范围：浙江省宁波市',
  `- 区县数量：${ningboAreas.length}`,
  `- 乡镇/街道数量：${ningboStreets.length}`,
  `- 村/社区/居委会数量：${ningboVillages.length}`,
  '',
  '## 文件',
  '- db/宁波行政区划映射.json',
  '- db/宁波行政区划映射.csv',
].join('\n'), 'utf8');

console.log(JSON.stringify({districtCount: ningboAreas.length, townshipCount: ningboStreets.length, villageCount: ningboVillages.length}, null, 2));

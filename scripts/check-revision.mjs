import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {legacyCourse, legacyStatus, reconciliationStatus, retainLegacyUrl} from './materials-policy.mjs';
const revision=JSON.parse(fs.readFileSync('provenance/approved-revision.json'));
const records=JSON.parse(fs.readFileSync('provenance/materials-reconciliation.json'));
const baseline=JSON.parse(fs.readFileSync('provenance/pages.json'));
const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);
const links=s=>{const $=load(s);return $('a[href]').toArray().map(a=>({name:$(a).text().trim(),url:$(a).attr('href')}));};
const originalMaterials=baseline.find(p=>p.id==='course-materials').links;
assert.deepEqual(revision.materialsNotTransferredCourses,[legacyCourse]);
for(const course of revision.excludedCourses){
 const source=fs.readFileSync(`src/content/pages/${course}.md`,'utf8');
 const actual=links(source.split('---').slice(2).join('---'));
 const inventory=records.filter(r=>r.course===course);
 assert.deepEqual(inventory.map(({name,url})=>({name,url})),actual,course+' complete source link inventory');
 for(const r of inventory){
  const expected=reconciliationStatus(r,revision,originalMaterials);
  assert.equal(r.status,expected,r.url+' reconciliation state');
 }
}
for(const dir of ['dist-github','dist-cloudflare']){
 const materialHtml=fs.readFileSync(dir+'/course-materials/index.html','utf8');
 const materials=links(materialHtml), materialPage=load(materialHtml);
 assert.deepEqual(materialPage('.entry-content h2').toArray().map(h=>materialPage(h).text()),['読み物 / Readings','講義資料 / Course Materials']);
 assert.deepEqual(materialPage('.entry-content h3').toArray().map(h=>materialPage(h).text()),['ミクロ経済学(学部中級レベル）','Microeconomics (Intermediate Level)','Advanced Microeconomics']);
 for(const course of revision.excludedCourses){
  const title=records.find(r=>r.course===course).courseTitle;
  assert(!materialPage('body').text().replace(/\s+/gu,' ').includes(title.replace(/\s+/gu,' ')),course+': retired title absent');
 }
 for(const course of revision.excludedCourses) assert(!materialPage('.course-directory').text().replace(/\s+/gu,' ').includes(records.find(r=>r.course===course).courseTitle.replace(/\s+/gu,' ')),course+': retired title absent from directory');
 assert(!materialHtml.includes('EXAM DATE:')&&!materialHtml.includes('日時：'),'Exam administration remains in source and REPORT');
 assert(!materialHtml.includes('advanced-ja'));
 for(const link of originalMaterials.filter(l=>l.href!=='#advanced-ja'))assert(materials.some(l=>l.name===link.text&&l.url===link.href.replace('https://sisogai.github.io/teaching/index.html','/materials/interactive/')),'original Course Materials link preserved: '+link.href);
 for(const course of revision.excludedCourses)assert(!fs.existsSync(`${dir}/${course}`),'Excluded course generated: '+course);
 for(const file of walk(dir)){
  const data=fs.readFileSync(file,'utf8');
  for(const r of records.filter(r=>r.status===legacyStatus&&!retainLegacyUrl(r.url,records,originalMaterials)))assert(!data.includes(r.url),file+': legacy-only URL');
  if(file.endsWith('.xml'))for(const course of revision.excludedCourses)assert(!data.includes('/'+course+'/'),file+': excluded course sitemap entry');
  for(const id of revision.excludedDriveIds)assert(!data.includes(id),file+': excluded Drive');
  if(file.endsWith('.html'))for(const l of links(data)){
   const pathname=decodeURIComponent(new URL(l.url,'https://shigekiisogai.github.io/').pathname);
   assert(!revision.excludedCourses.some(id=>pathname===`/${id}/`),file+': excluded course link');
   assert(!pathname.includes('ゲーム理論（2025年度前期）'),file+': legacy excluded course link');
  }
 }
 const teaching=load(fs.readFileSync(dir+'/courses/index.html','utf8'));
 assert.deepEqual(teaching('.entry-content a').toArray().map(a=>teaching(a).attr('href')),['/course-materials/']);
 assert.equal(teaching('.resource-links,.course-directory').length,0,'Teaching resource links');
 const old=baseline.find(p=>p.id==='teaching').text.replace('過去に担当した授業','2024年以前に担当した授業').replace('(2019-2023,2026)','(2019-2023)');
 assert.equal(teaching('.entry-content').text().replace(/\s+/gu,''),('Course titles are given in English for courses taught in English and in Japanese for courses taught in Japanese, unless otherwise noted. 授業名は、原則として英語で行う講義は英語で、日本語で行う講義は日本語で表記しています。').replace(/\s+/gu,'')+'2026FallMicroeconomics(GraduateSchool)ResearchSeminarIThesisSeminarII（甲南大学）現代アメリカ経済2026Summer（東京都立大学）経済経営特別講義（Microeconomics）（英語講義）'+old+'Resources/資料','Teaching course names and history preserved');
 const japanese=load(fs.readFileSync(dir+'/ja/index.html','utf8'));
 assert(!japanese('a').toArray().some(a=>revision.excludedCourses.some(id=>japanese(a).attr('href')?.includes(id))));
}
console.log(`PASS: six course pages excluded; two Drive IDs absent from every build artifact; ${records.length} source links inventoried; retired sections absent; Teaching list preserved`);

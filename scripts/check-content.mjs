import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const revision=JSON.parse(fs.readFileSync('provenance/approved-revision.json'));
const baseline=JSON.parse(fs.readFileSync('provenance/body-sha256.json'));
for(const [name,hash] of Object.entries(baseline)){
 const body=fs.readFileSync(`src/content/pages/${name}.md`,'utf8').split('---').slice(2).join('---');
 let original=body;
 if(name==='home')original=original.replace('>Resources / 資料</a>','>Course Materials</a>');
 if(name===revision.blogRemoval.pageId)original=body+revision.blogRemoval.removedSuffix;
 if(name==='japanese')original=original.replace('副教授をしておりました．','副教授（名目上はAssociate Professor相当でしたが，実際にはテニュアトラックのAssistant Professor相当）をしておりました．');
 if(name==='course-materials'){
  const mock='<strong>Mock exam and solutions (English):</strong>  \nMicroeconomics (2026 Fall)  \n<a href="/materials/advanced-micro/2026F_GradMicro_MockExam.pdf" target="_blank" rel="noopener">Mock Exam</a>  \n<a href="/materials/advanced-micro/2026F_GradMicro_MockExam_with_solutions.pdf" target="_blank" rel="noopener">Solutions</a>\n\n';
  assert.equal(body.split('Problem Sets\n\n'+mock).length,2,'Approved 2026 Fall mock exam block');
  const ja='経済学の学習に役立つ読み物と、ミクロ経済学の講義資料を掲載しています。';
  const en='This page offers readings on studying economics and course materials for microeconomics courses.';
  const [,,directory,...sections]=revision.originalMaterialsBody
   .replace(' ｜ <a href="#advanced-ja">上級ミクロ経済学（準備中）</a>','')
   .replace(/<h2 id="advanced-ja".*?(?=<h2 id="advanced-en")/s,'').trimStart().split('\n\n');
  const guide='<p class="essay-guide"><a lang="ja" href="/studying-economics/#ja">経済学を学びたい方へ：経済理論の特徴と学び方のポイント</a><br><a lang="en" href="/studying-economics/#en">For those who want to study economics: what economic theory is and how to study it</a></p>';
  assert.equal(body.replace(mock,''),'\n\n'+[directory,ja,en,'## 読み物 / Readings',guide,'## 講義資料 / Course Materials',...sections].join('\n\n').replaceAll('<h2','<h3').replaceAll('</h2','</h3').replace('特に、<strong>学部生だから理解できないということは決してありません</strong>。','').replace('Problem Sets  \n<em>Link not listed / リンク未掲載</em>','Problem Sets'),'Approved course materials without retired course sections');
  original=revision.originalMaterialsBody;
 }
 if(name==='teaching'){
  const addition='## 2026 Fall\n\nMicroeconomics (Graduate School)  \nResearch Seminar I  \nThesis Seminar II  \n（甲南大学）現代アメリカ経済\n\n## 2026 Summer\n\n（東京都立大学）経済経営特別講義（Microeconomics）（英語講義）\n\n';
  const note='<small>Course titles are given in English for courses taught in English and in Japanese for courses taught in Japanese, unless otherwise noted.<br>授業名は、原則として英語で行う講義は英語で、日本語で行う講義は日本語で表記しています。</small>\n\n';
  assert.ok(body.startsWith('\n\n'+note+addition));
  original=body.replace('\n\n'+note+addition,'\n\n');
  assert.ok(original.includes('## 2024年以前に担当した授業'));
  assert.ok(original.includes('(2019-2023)'));
  original=original.replace('## 2024年以前に担当した授業','## 過去に担当した授業').replace('(2019-2023)','(2019-2023, 2026)');
  const suffix='\n<a href="/course-materials/">Resources / 資料</a>\n';
  assert.ok(original.endsWith(suffix));original=original.slice(0,-suffix.length);
 }
 assert.equal(createHash('sha256').update(original).digest('hex'),hash,name+' original provenance changed');
}
console.log('PASS: 14/14 original body hashes verified; approved blog removal, trimmed materials and Teaching guide checked separately; baseline unchanged');
execFileSync(process.execPath,['scripts/check-original.mjs'],{stdio:'inherit'});

execFileSync(process.execPath,['scripts/check-revision.mjs'],{stdio:'inherit'});

import { pathToFileURL } from 'node:url';
import { mkdir, readFile } from 'node:fs/promises';
const output = process.env.ZHIYI_SCREENSHOTS ?? 'docs/screenshots/phase-5';
await mkdir(output, { recursive: true });
const { chromium } = await import(pathToFileURL('C:/Users/123/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs').href);
const browser = await chromium.launch({headless:true, executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const page = await browser.newPage({viewport:{width:1440,height:1100}, deviceScaleFactor:1});
const errors=[]; page.on('pageerror', e=>errors.push(String(e))); page.on('console', m=>{if(m.type()==='error') errors.push(m.text())});
await page.goto('http://localhost:5173/#/generate'); await page.waitForLoadState('networkidle');
const cases=[
 ['theory','细胞理论总结\n细胞是生物体结构和功能的基本单位。\n细胞具有细胞膜、细胞质和遗传物质等基本结构。\n新的细胞由已有细胞分裂产生。\n总结：细胞具有共同的基本结构与连续性。\n记忆提示：用显微镜观察并复述三个要点。','手账知识海报'],
 ['classification','生态系统组成分类\n生产者：通过光合作用制造有机物。\n消费者：通过摄食获取有机物。\n分解者：分解遗体和排遗物。\n非生物环境：提供水、空气和矿物质。','分区知识图解'],
 ['process','光合作用过程\n第一步：叶绿体吸收光能。\n第二步：利用光能将水分解并释放氧气。\n第三步：二氧化碳参与反应生成有机物。\n最后：光能转化为储存在有机物中的化学能。','流程图解卡'],
 ['compare','有丝分裂与减数分裂对比\n有丝分裂：产生两个遗传信息基本相同的子细胞。\n减数分裂：产生染色体数目减半的生殖细胞。\n共同点：分裂前都进行遗传物质复制。','对比总结卡']
];
for (const [name, text, expected] of cases) {
 await page.goto('http://localhost:5173/#/generate');
 await page.locator('textarea').first().waitFor();
 await page.locator('textarea').first().fill(text);
 await page.locator('.studio-source button.ai').click();
 await page.waitForFunction((id) => document.querySelector('.studio-preview select')?.value === id, {'手账知识海报':'journal','分区知识图解':'grid','流程图解卡':'flow','对比总结卡':'compare'}[expected]);
 const value=await page.locator('.studio-preview select').first().inputValue();
 const expectedId={'手账知识海报':'journal','分区知识图解':'grid','流程图解卡':'flow','对比总结卡':'compare'}[expected];
 if(value!==expectedId) throw new Error(`${name}: expected ${expectedId}, got ${value}`);
 await page.locator('.poster-frame').screenshot({path:`${output}/${name}.png`});
 const overflow=await page.locator('.poster-overflow').count();
 if(overflow) throw new Error(`${name}: unexpected poster overflow`);
 const templateSelect=page.locator('.studio-preview select').nth(0);
 const ratioSelect=page.locator('.studio-preview select').nth(1);
 const alternate=expectedId==='compare'?'grid':'compare';
 await templateSelect.selectOption(alternate);
 if(await templateSelect.inputValue()!==alternate) throw new Error(`${name}: manual template switching failed`);
 await templateSelect.selectOption(expectedId);
 await ratioSelect.selectOption('9:16');
 if(!(await page.locator('.poster-frame svg[data-poster]').getAttribute('viewBox')).endsWith('720 1280')) throw new Error('9:16 ratio did not change the canvas');
 await ratioSelect.selectOption('1:1');
 if(!(await page.locator('.poster-frame svg[data-poster]').getAttribute('viewBox')).endsWith('720 720')) throw new Error('1:1 ratio did not change the canvas');
 await ratioSelect.selectOption('3:4');
 if(name==='theory') {
   const dl=page.waitForEvent('download');
   await page.getByRole('button',{name:'导出 PNG'}).click();
   const d=await dl; if(!d.suggestedFilename().endsWith('.png')) throw new Error('PNG download did not use .png');
   await d.saveAs(output+'/exported-theory.png');
   const png=await readFile(output+'/exported-theory.png');
   const pngSize=[png.readUInt32BE(16),png.readUInt32BE(20)];
   if(pngSize[0]!==1440||pngSize[1]!==1920) throw new Error('PNG dimensions were '+pngSize.join('x'));
   await page.getByRole('button',{name:/确认并保存知识库/}).click();
   await page.getByText(/已保存 1 张知识卡、PNG 和来源记录/).waitFor();
   await page.getByRole('link',{name:'知识库'}).click();
   await page.getByRole('button',{name:'查看图卡'}).waitFor();
   await page.getByRole('button',{name:'查看图卡'}).click();
   await page.getByRole('button',{name:'再次导出 PNG'}).waitFor();
   if(await page.locator('.saved-poster img').count()!==1) throw new Error('saved PNG was not loaded from IndexedDB');
   const again=page.waitForEvent('download');
   await page.getByRole('button',{name:'再次导出 PNG'}).click();
   if(!(await again).suggestedFilename().endsWith('.png')) throw new Error('re-export did not download PNG');
   await page.getByRole('button',{name:'重新编辑版式'}).click();
   await page.locator('.studio-edit select').first().waitFor();
   if(!(await page.locator('.studio-edit select option').first().textContent()).includes('细胞理论总结')) throw new Error('saved visual card did not reopen for editing');
   await page.getByRole('link',{name:'知识库'}).click();
   await page.getByRole('button',{name:'查看图卡'}).click();
   await page.getByRole('button',{name:'关闭详情'}).click();
   await page.getByRole('link',{name:'复习'}).click();
   await page.getByRole('button',{name:/开始复习/}).click();
   await page.locator('textarea').last().fill('本机测试答案');
   await page.getByRole('button',{name:/提交并查看答案/}).click();
   if(!(await page.getByText('细胞是生物体结构和功能的基本单位。').count())) throw new Error('review page could not read structured card answer');
   await page.screenshot({path:output+'/knowledge-and-review.png',fullPage:true});
   await page.goto('http://localhost:5173/#/generate');
 }
}
await page.setViewportSize({width:390,height:844});
await page.goto('http://localhost:5173/#/generate');
await page.waitForLoadState('networkidle');
await page.getByRole('button',{name:/导入/}).last().click();
await page.locator('.studio-source textarea').fill(cases[2][1]);
await page.locator('.studio-source button.ai').click();
await page.getByRole('button',{name:'查看卡片预览'}).click();
await page.locator('.poster-frame').waitFor();
const dims=await page.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:innerWidth}));
if(dims.sw>dims.iw) throw new Error(`mobile horizontal overflow ${JSON.stringify(dims)}`);
await page.screenshot({path:output+'/mobile-flow.png',fullPage:true});
await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement) document.activeElement.blur()});
await page.screenshot({path:output+'/mobile-flow.png',fullPage:true});
await page.setViewportSize({width:1440,height:1100});
await page.goto('http://localhost:5173/#/generate');
await page.getByRole('button',{name:/导入/}).last().click();
await page.locator('.studio-source textarea').waitFor();
await page.locator('.studio-source textarea').fill('長文本測試\n重要原理：'+('细胞膜控制物质进出，保持细胞内部环境稳定；细胞核储存遗传信息并调控细胞活动。'.repeat(36)));
await page.locator('.studio-source button.ai').click();
await page.waitForTimeout(700); console.log('overflow-test-state', await page.locator('.studio-feedback').allTextContents(), await page.locator('.studio-edit select option').allTextContents());
const count=(await page.locator('.studio-edit select option').allTextContents()).filter(text=>/^\d+ \/ \d+/.test(text)).length;
if(count<2) throw new Error('long content was not split across visual cards');
for(let i=0;i<count;i++){
 await page.locator('.studio-edit select').first().selectOption(String(i));
 if(await page.locator('.poster-overflow').count()) throw new Error('overflow remains on split card '+(i+1));
}
if(errors.length) throw new Error('browser errors: '+errors.join(' | '));
console.log(JSON.stringify({templates:cases.map(x=>x[2]),screenshots:output, mobile:dims, png:'1440x1920', splitCards:count, consoleErrors:errors.length, persistence:'saved PNG loaded from IndexedDB; structured answer available in review'},null,2));
await browser.close();















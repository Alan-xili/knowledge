import { pathToFileURL } from 'node:url';
const {chromium}=await import(pathToFileURL('C:/Users/123/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs').href);
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
await page.goto('http://localhost:5173/#/generate');await page.waitForLoadState('networkidle');
await page.getByRole('button',{name:'图片'}).click();
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=','base64');
await page.locator('input[type=file]').first().setInputFiles({name:'test-upload.png',mimeType:'image/png',buffer:png});
await page.getByRole('checkbox').check();
if(!(await page.getByRole('button',{name:/开始图片转写/}).isDisabled()))throw new Error('Image transcription must stay disabled until a model key is configured');
if(await page.locator('.image-proof img').count()!==1)throw new Error('Selected image was not preserved after failure');
if(await page.getByRole('button',{name:/重试图片转写/}).count())throw new Error('An unsubmitted image must not be recorded as a failed transcription');
await page.screenshot({path:'docs/screenshots/phase-6/missing-key-safe-failure.png',fullPage:true});
await page.goto('http://localhost:5173/#/generate');await page.waitForLoadState('networkidle');
await page.getByRole('button',{name:'文本'}).click();
await page.locator('.studio-source textarea').fill('边际效用测试笔记\n边际效用是消费者增加一单位商品消费时所获得的额外满足程度。\n它可用总效用变化除以消费数量变化来表示。');
await page.getByRole('button',{name:/本地规则生成草稿/}).click();
await page.waitForTimeout(500);
if(await page.locator('.studio-edit select option').count()<1)throw new Error('Legacy local text generator no longer creates a card');
await page.getByRole('button',{name:/确认并保存知识库/}).click();await page.locator('.studio-feedback').waitFor();await page.getByRole('link',{name:'知识库'}).click();
await page.getByRole('button',{name:'查看图卡'}).first().waitFor();
await page.screenshot({path:'docs/screenshots/phase-6/legacy-knowledge-library.png',fullPage:true});
if(errors.length)throw new Error(errors.join('|'));
console.log(JSON.stringify({health:await (await page.request.get('http://localhost:5173/api/health')).json(),simulatedImageUpload:'preserved file, consent checked, failed safely because no key, retry available',legacyTextGenerator:'created cards and library lists visual cards',pageErrors:errors.length},null,2));await browser.close();





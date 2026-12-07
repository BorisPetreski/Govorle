import { expect, test } from '@playwright/test';
import { dateKey } from '../../src/game';
import { answerForDate } from '../../src/schedule';

test.beforeEach(async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Внеси збор',exact:true})).toBeEnabled();
});

test('board and keyboard fit without horizontal overflow, and Enter is large',async ({page},info) => {
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1)).toBe(true);
  const keyboard=page.locator('.keyboard');
  const box=await keyboard.boundingBox();
  const viewport=page.viewportSize()!;
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x+box!.width).toBeLessThanOrEqual(viewport.width+1);
  if(viewport.height>=640 && viewport.width<=640) expect(box!.y+box!.height).toBeLessThanOrEqual(viewport.height);
  if(info.project.use.hasTouch) {
    const key=await page.getByRole('button',{name:'Ѓ',exact:true}).boundingBox();
    expect(key!.height).toBeGreaterThanOrEqual(44);
    expect(key!.width).toBeGreaterThanOrEqual(24);
  }
  await expect(page.getByRole('button',{name:'Внеси збор',exact:true})).toHaveCSS('font-size','30px');
  await page.screenshot({path:info.outputPath('layout.png')});
});

test('Cyrillic touch input, delete, submit, and mode switching preserve daily progress',async ({page},info) => {
  async function press(name:string) {
    const button=page.getByRole('button',{name,exact:true});
    if(info.project.use.hasTouch) await button.tap(); else await button.click();
  }
  for(const letter of ['К','Н','И','Г','А']) await press(letter);
  await press('Избриши'); await press('А'); await press('Внеси збор');
  await expect(page.locator('.board-row').first()).toHaveText('КНИГА');
  await expect(page.locator('.board-row').first().locator('.tile.correct,.tile.present,.tile.absent')).toHaveCount(5);
  await press('Вежба');
  await expect(page.locator('.board-row').first()).toHaveText('');
  await press('Ѓ'); await press('Ќ'); await press('Љ'); await press('Њ'); await press('Џ');
  await expect(page.locator('.board-row').first()).toHaveText('ЃЌЉЊЏ');
  await press('Дневен збор');
  await expect(page.locator('.board-row').first()).toHaveText('КНИГА');
  await page.reload();
  await expect(page.locator('.board-row').first()).toHaveText('КНИГА');
});

test('dialogs stay inside the viewport and return scrolling after close',async ({page}) => {
  for(const name of ['Како се игра','Статистика','Поставки','Достигнувања']) {
    await page.getByRole('button',{name,exact:true}).click();
    const dialog=page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const box=await dialog.boundingBox(); const viewport=page.viewportSize()!;
    expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x+box!.width).toBeLessThanOrEqual(viewport.width+1);
    expect(box!.y+box!.height).toBeLessThanOrEqual(viewport.height+1);
    await page.getByRole('button',{name:'Затвори',exact:true}).click();
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.style.overflow)).not.toBe('hidden');
  }
});

test('sharing works through selectable text when mobile sharing and clipboard are unavailable',async ({page}) => {
  const day=dateKey(); const wrong=answerForDate(day)==='книга' ? 'мајка' : 'книга';
  await page.addInitScript(({day,wrong}) => {
    localStorage.setItem('govorle-history-v1',JSON.stringify({[day]:Array(6).fill(wrong)}));
    Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Unavailable');}}});
  },{day,wrong});
  await page.reload();
  await page.getByRole('button',{name:'Сподели',exact:true}).click();
  const result=page.getByRole('textbox',{name:'Резултат за споделување'});
  await expect(result).toHaveValue(/^Говорле #[\s\S]*X\/6/);
  await expect(result).toHaveAttribute('readonly','');
  await page.getByRole('button',{name:'Избери текст'}).click();
  expect(await result.evaluate((node:HTMLTextAreaElement)=>node.selectionEnd-node.selectionStart)).toBeGreaterThan(10);
  await page.setViewportSize({width:375,height:390});
  await expect.poll(async()=>{
    const box=await page.getByRole('dialog').boundingBox();
    return box!.y+box!.height;
  }).toBeLessThanOrEqual(391);
});

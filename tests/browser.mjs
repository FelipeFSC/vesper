import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { verifyNetwork } from './network.mjs';

const params = process.argv.slice(2);
const legacy = params.filter((arg) => arg.startsWith('--legacy=')).map((arg) => arg.slice(9));
const root = params.find((arg) => arg.startsWith('--root='))?.slice(7) || 'dist';
const legacyRoot = params.find((arg) => arg.startsWith('--legacy-root='))?.slice(14);
const channel = process.env.VESPER_BROWSER || 'chrome';
const server = await serve(root, '/vesper/');
let browser;
let legacyServer;

async function checkPage(url, test, init, imageFixtures = false, hasTouch = false) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 3, hasTouch });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    if (imageFixtures) {
      await page.route('https://**/*', async (route) => {
        const url = route.request().url();
        if (!url.startsWith('https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/')) return route.abort();
        await new Promise((resolve) => setTimeout(resolve, 180));
        if (url.endsWith('/classes/EFA/Artificer.webp') || url.endsWith('/backgrounds/XPHB/Acolyte.webp')) return route.abort();
        return route.fulfill({ path: 'imagens/molduras/branco.png', contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } });
      });
    } else await cdp.send('Network.setBlockedURLs', { urls: ['https://*'] });
    if (init) await init(page);
    await page.goto(server.url + url);
    await test(page);
    assert.deepEqual(errors, [], url);
    console.log('OK', url);
  } finally {
    await context.close();
  }
}

try {
  browser = await chromium.launch({ channel, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  if (params.includes('--network')) {
    if (legacyRoot) legacyServer = await serve(legacyRoot, '/vesper/');
    const repetitions = params.includes('--repeat') ? 3 : 1;
    for (let i = 0; i < repetitions; i++) console.log(await verifyNetwork(browser, server.url, legacyServer?.url));
  }
  if (legacy.length) {
    for (const name of legacy) {
      assert.match(name, /^[a-z0-9_]+$/i);
      const standalone = /^(dialogo|assist5e|atrib5e|ficha5e|criatura5e|ficha|multi5e|imagens_pagina|pagina_arte|ficha_acoes|bloco_criatura)$/.test(name);
      const finish = {
        lightdrag: 'cancelou o arraste:', bestiario: 'fim do bestiário', ficha: 'largura: página ', ficha5e: 'largura ', assist5e: 'Torvin: ',
        assist5e_mesa: 'Kael nível 3:', stories: 'importou como nova:',
        criatura5e: 'Dragão: ', multi5e: 'Cleric 3 / Wizard 3:', animsom: 'cartão: opções ',
        ficha5e_mesa: 'Rajada CD 40 Con: ',
        nofile: 'jogador tentando remover outro:', atrib5e: 'atributos confirmados na ficha',
        walk: 'chance 1d20+3', cadastros: 'largura sem rolagem horizontal: ', paredes57: 'fim das paredes 57', somobjeto: 'fim do som em objeto', dados3d: 'fim dos dados 3D', formas: 'fim das formas', foco: 'fim do foco', imagens: 'fim das imagens', imagens_pagina: 'fim das imagens da página', token3d: 'fim do token 3D', token3d_relogio: 'fim do relógio', janela_arte: 'fim da janela com arte', dados_chat: 'fim dos dados no chat', pagina_arte: 'fim da arte na página', ficha_acoes: 'fim das ações da ficha', bloco_criatura: 'fim do bloco da criatura', bloco_criatura_mesa: 'fim do bloco da criatura na mesa', chat_cores: 'fim das cores no chat', dialogo: 'fim da modal', portal3: 'erros: ', ficha_acoes_mesa: 'fim das ações da ficha na mesa',
      }[name];
      await checkPage(standalone ? 'ficha.html' : name === 'cadastros' ? 'cadastros.html' : name === 'stories' ? 'index.html' : 'index.html?tutorial',
        async (page) => {
          const log = page.locator('body[data-log]');
          await log.waitFor({ timeout: 240000 });
          if (finish) await page.waitForFunction((text) => {
            const rows = JSON.parse(document.body.getAttribute('data-log') || '[]');
            return rows.some((row) => row.startsWith(text) || /^EXC|^erros: (?!\[\])/.test(row));
          }, finish, { timeout: 180000 });
          const rows = JSON.parse(await log.getAttribute('data-log'));
          console.log(rows.join('\n'));
          assert.ok(rows.length);
          assert.ok(!rows.some((line) => /^(EXC|FALHOU|falha\b)|^erros: (?!\[\])/i.test(line)));
          if (name === 'walk') {
            assert.ok(rows.some((line) => line.startsWith('final: Pronto')));
            assert.ok(rows.every((line) => !line.includes('NÃO CONCLUIU')));
          }
        }, (page) => page.addInitScript({ path: '.claude/testes/' + name + '.js' }), ['assist5e', 'assist5e_mesa', 'walk'].includes(name));
    }
  } else if (params.includes('--descriptions')) {
    await checkPage('ficha.html', async (page) => {
      await page.setViewportSize({ width: 390, height: 667 });
      await page.waitForFunction(() => window.App?.Ficha?.ready);
      await page.evaluate(() => {
        const { Ficha5e, Units } = window.App;
        Units.setMine({ dist: 'metric', weight: 'imperial', speed: 'metric', liquid: 'metric' });
        const button = Ficha5e.spellBookButton({ name: 'Descrição de teste', description: 'Duration: 1 hour.\n\nThe effect lasts. Duration: 1 hour.\n\n• Alcance: 20/60 feet\n• Peso: 10 pounds\n\nAntes da tabela.\nDistances:\n| d100 | Distance (feet) | ' + 'd100 | '.repeat(10) + '\n| 01-25 | 30 | ' + '01-25 | '.repeat(10) + '\nDepois da tabela.\n\nLiteral: <img src=x onerror=alert(1)>.' });
        button.id = 'description-fixture';
        Object.assign(button.style, { position: 'fixed', top: '20px', left: '20px', zIndex: 400 });
        document.body.append(button);
      });
      await page.locator('#description-fixture').click();
      const panel = page.locator('#f5-spell-book');
      const description = panel.locator('.description-text');
      assert.deepEqual(await description.locator('strong').allTextContents(), ['Duration:', 'Alcance:', 'Peso:', 'Literal:']);
      assert.deepEqual(await description.locator('.description-measurement').allTextContents(), ['6/18 m (4/12)', '10 lb', '9 m (6)']);
      assert.equal(await description.locator('th[scope="col"]').nth(1).textContent(), 'Distance (m)');
      assert.equal(await description.locator('img').count(), 0);
      assert.match(await description.textContent(), /Antes da tabela.*Depois da tabela/s);
      const table = description.locator('.description-table');
      assert.equal(await table.evaluate((el) => el.scrollWidth > el.clientWidth && el.getBoundingClientRect().right <= innerWidth), true);
      const measure = description.locator('.description-measurement').first();
      assert.deepEqual(await measure.evaluate((el) => { const style = getComputedStyle(el); return [style.color, style.textDecorationLine]; }), ['rgb(255, 255, 255)', 'underline']);
      await measure.scrollIntoViewIfNeeded();
      await measure.hover();
      const tooltip = page.locator('#description-measurement-tooltip');
      await tooltip.waitFor();
      assert.match(await tooltip.textContent(), /Imperial: 20\/60 pés.*Métrico: 6\/18 m.*Quadrados do Grid: \(4\/12\)/s);
      assert.equal(await tooltip.evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }), true);
      await measure.focus();
      await page.keyboard.press('Escape');
      assert.equal(await tooltip.count(), 0);
      assert.equal(await panel.isVisible(), true);
      await measure.tap();
      await tooltip.waitFor();
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      assert.equal(await panel.count(), 0);
      await page.evaluate(() => { window.App.Units.setMine({ dist: 'imperial', weight: 'metric', speed: 'metric', liquid: 'metric' }); });
      await page.locator('#description-fixture').click();
      assert.deepEqual(await description.locator('.description-measurement').allTextContents(), ['20/60 pés (4/12)', '5 kg', '30 pés (6)']);
      await page.evaluate(() => window.App.Units.setMine(null));
    }, undefined, false, true);
    await checkPage('cadastros.html', async (page) => {
      await page.waitForFunction(() => window.App?.Cadastros?.loaded);
      const select = (id, tab) => page.evaluate(([id, tab]) => window.App.Cadastros.select(id, tab), [id, tab]);
      await select('alchemist-s-supplies-xphb', 'items');
      const desc = page.locator('.cd-desc-view');
      assert.deepEqual((await desc.locator('li strong').allTextContents()).slice(0, 3), ['Ability:', 'Utilize:', 'Craft:']);
      await select('aerenal-trinket-erlw', 'items');
      assert.equal(await desc.locator('caption').textContent(), 'Trinkets from Aerenal');
      assert.equal(await desc.locator('tbody tr').count(), 8);
      await select('reality-break-egw', 'spells');
      assert.equal(await desc.locator('caption').textContent(), 'Reality Break Effects');
      assert.ok(await desc.locator('tbody tr').count() >= 3);
      assert.match(await desc.locator('tbody').textContent(), /6d12 psychic damage/);
    });
  } else if (params.includes('--casting-labels')) {
    const halfUp = 'Meio conjurador, arredondado para cima';
    await checkPage('ficha.html', async (page) => {
      await page.waitForFunction(() => window.App?.Ficha?.ready);
      await page.evaluate(async () => {
        App.Fontes.setSelection(['PHB', 'XPHB', 'TCE', 'EFA', 'AU']);
        await App.Assist5e.open({});
      });
      const chooseClass = async (id, edition) => {
        await page.evaluate(([id, edition]) => App.Assist5e.set((s) => {
          s.edicao = edition; s.level = 3; s.tab = 'classe'; s.classId = id; s.subId = null;
        }), [id, edition]);
      };
      const classBanner = page.locator('[data-hero="classes"]');
      const subBanner = page.locator('[data-hero="subclasses"]');
      for (const [id, edition, label] of [
        ['wizard-phb', '2014', 'Conjurador completo'], ['paladin-phb', '2014', 'Meio conjurador'],
        ['ranger-phb', '2014', 'Meio conjurador'], ['paladin-xphb', '2024', halfUp],
        ['ranger-xphb', '2024', halfUp], ['artificer-tce', '2014', halfUp], ['warlock-xphb', '2024', 'Magia de pacto'],
      ]) {
        await chooseClass(id, edition);
        assert.ok((await classBanner.locator('.f5-kv').textContent()).endsWith(label), id);
      }
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 800 });
        for (const [id, edition, sub] of [
          ['fighter-phb', '2014', 'fighter-phb--eldritch-knight-phb'],
          ['fighter-xphb', '2024', 'fighter-xphb--eldritch-knight-xphb'],
          ['rogue-phb', '2014', 'rogue-phb--arcane-trickster-phb'],
          ['rogue-xphb', '2024', 'rogue-xphb--arcane-trickster-xphb'],
          ['monk-xphb', '2024', 'monk-xphb--mystic-arts-au'],
        ]) {
          await chooseClass(id, edition);
          await page.locator(`[data-sub="${sub}"]`).click();
          assert.match(await subBanner.locator('.f5-kv').textContent(), /Um terço conjurador$/);
          assert.equal(await subBanner.evaluate((el) => el.scrollWidth <= el.clientWidth), true);
        }
        await chooseClass('paladin-xphb', '2024');
        assert.equal(await classBanner.evaluate((el) => el.scrollWidth <= el.clientWidth), true);
      }
      await chooseClass('fighter-xphb', '2024');
      await page.locator('[data-sub="fighter-xphb--champion-xphb"]').click();
      assert.equal(await subBanner.locator('.f5-kv').count(), 0);
    }, undefined, true);
    await checkPage('cadastros.html', async (page) => {
      await page.waitForFunction(() => window.App?.Cadastros?.loaded);
      await page.evaluate(() => App.Cadastros.select('paladin-xphb', 'classes'));
      assert.ok((await page.locator('body').textContent()).includes(halfUp));
      await page.evaluate(() => App.Cadastros.select('fighter-xphb--eldritch-knight-xphb', 'subclasses'));
      assert.ok((await page.locator('body').textContent()).includes('Um terço conjurador'));
    });
  } else if (params.includes('--origin-grid')) {
    await checkPage('ficha.html', async (page) => {
      await page.waitForFunction(() => window.App?.Ficha?.ready);
      await page.evaluate(() => App.Assist5e.open({}));
      const grid = page.locator('.a5-v-grid');
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate(() => App.Assist5e.set((s) => { s.speciesId = s.bgId = null; s.tab = 'especie'; }));
        for (const [tab, id] of [['especie', 'elf-xphb'], ['antecedente', 'sage-xphb']]) {
          await page.locator(`[data-step="${tab}"]`).click();
          await grid.waitFor();
          assert.equal(await page.locator('.a5-split').count(), 0);
          assert.ok(await grid.locator('.a5-item').count() > 5);
          assert.ok(await grid.evaluate((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth));
          await grid.locator(`[data-id="${id}"]`).click();
          assert.equal(await page.locator('.a5-v-banners .a5-item.on').getAttribute('data-id'), id);
          assert.equal(await page.locator('.a5-detail').count(), 1);
          assert.equal(await grid.count(), 0);
        }
      }
      await page.evaluate(() => App.Fontes.setSelection(App.Fontes.selection().filter((source) => source !== 'XPHB')));
      await grid.waitFor();
      assert.equal(await page.evaluate(() => App.Assist5e.st.bgId), null);
      await page.locator('[data-step="especie"]').click();
      await grid.waitFor();
      assert.equal(await page.evaluate(() => App.Assist5e.st.speciesId), null);
      await page.evaluate(() => App.Assist5e.close());
    });
  } else if (params.includes('--starting-equipment')) {
    await checkPage('ficha.html', async (page) => {
      await page.waitForFunction(() => window.App?.Ficha?.ready);
      await page.evaluate(() => App.Assist5e.open({ onDone: (result) => { window.createdCharacter = result; } }));
      const trinkets = page.locator('[data-f="a5-initial-trinkets"]');
      const magic = page.locator('[data-f="a5-initial-magic"]');
      const scenario = page.locator('[data-magic-scenario]');
      const edition = page.locator('[data-f="a5-ed"]');
      const level = page.locator('[data-f="a5-level"]');
      const step = (id) => page.locator(`[data-step="${id}"]`).click();
      const slots = page.locator('[data-magic-slot]');
      const table = page.locator('[data-f="a5-trinket-table"]');
      const preview = () => page.evaluate(() => App.Assist5e.preview().d);
      const ruleSections = () => page.locator('.a5-pane > .f5-sec .f5-sec-head h3').allTextContents();
      assert.equal(await trinkets.isChecked(), true);
      assert.equal(await magic.isChecked(), true);
      assert.deepEqual(await ruleSections(), ['Regras', 'Equipamento inicial', 'Regras da Casa']);
      assert.equal(await scenario.count(), 0);
      await level.selectOption('5');
      await step('equip');
      await table.waitFor();
      assert.equal(await table.inputValue(), 'all');
      assert.equal(await page.locator('[data-f="a5-magic-edition-only"]').isChecked(), true);
      assert.equal(await slots.count(), 2);
      await table.selectOption('all');
      const rollButton = page.locator('[data-act="a5-trinket-roll"]');
      const total = Number((await rollButton.textContent()).match(/d(\d+)/)[1]);
      assert.ok(total > 100);
      await page.evaluate(() => { const random = Math.random; try { Math.random = () => 0.999999; document.querySelector('[data-act="a5-trinket-roll"]').click(); } finally { Math.random = random; } });
      assert.equal(await table.inputValue(), 'all');
      const rolled = page.locator('.a5-trinket-roll-result');
      assert.equal(await rolled.locator('span').textContent(), 'd' + total);
      assert.equal(await rolled.locator('b').textContent(), String(total));
      assert.equal(await rolled.locator('b').evaluate((el) => getComputedStyle(el).fontWeight), '700');
      assert.equal(await rolled.locator('b').evaluate((el) => getComputedStyle(el).fontSize), '18px');
      await page.locator('[data-act="a5-trinket-pick"]').click();
      await page.locator('.f5-pick input[data-f="f5-pick-q"]').fill('goblin hand');
      await page.locator('.f5-pick-item[data-id="trinket-xphb:1"]').click();
      assert.equal(await table.inputValue(), 'all');
      const before = await preview();
      assert.equal(before.itens.filter((item) => item.category === 'Bugiganga').length, 1);
      assert.equal(before.itens.find((item) => item.category === 'Bugiganga').source, 'XPHB');
      await page.locator('[data-magic-slot="Uncommon:0"] [data-act="a5-magic-pick"]').click();
      await page.locator('.f5-item-category-filter summary').click();
      await page.locator('[data-item-category="Weapon"]').check();
      await page.locator('.f5-item-category-filter summary').click();
      await page.locator('.f5-pick input[data-f="f5-pick-q"]').fill('+1 Longsword');
      assert.equal(await page.locator('.f5-pick-item[data-id="f-1-weapon-xdmg::longsword-xphb"]').count(), 0);
      await page.locator('.f5-pick-item[data-id="f-1-weapon-xdmg"]').click();
      const configuration = page.locator('.f5-item-configuration');
      assert.equal(await configuration.locator('[data-act="f5-item-confirm"]').isDisabled(), true);
      await configuration.locator('[data-f="f5-item-base"]').selectOption('f-1-weapon-xdmg::longsword-xphb');
      await configuration.locator('[data-act="f5-item-confirm"]').click();
      await page.locator('[data-magic-slot="Uncommon:0"] .f5-item-book-btn').click();
      const book = page.locator('#f5-item-book');
      assert.match(await book.textContent(), /\+1 Longsword.*Bônus de ataque\+1.*Bônus de dano\+1/s);
      await page.keyboard.press('Escape');
      assert.equal(await book.count(), 0);
      await page.locator('[data-magic-slot="Common:0"] [data-act="a5-magic-roll"]').click();
      const first = await preview();
      const variant = first.itens.find((item) => item.baseRef === 'longsword-xphb');
      assert.equal(variant.name, '+1 Longsword');
      assert.equal(variant.source, 'XDMG');
      assert.equal(first.attacks.find((attack) => attack.itemRow === variant.id).attack.bonus, 1);
      assert.deepEqual(first.moedas, before.moedas);
      await step('resumo');
      await step('equip');
      assert.deepEqual((await preview()).itens.map((item) => item.name), first.itens.map((item) => item.name));
      await step('regras');
      await level.selectOption('11');
      await step('equip');
      assert.equal(await slots.count(), 6);
      assert.ok((await preview()).itens.some((item) => item.baseRef === 'longsword-xphb'));
      await page.locator('[data-magic-slot="Uncommon:1"] [data-act="a5-magic-pick"]').click();
      await page.locator('.f5-pick input[data-f="f5-pick-q"]').fill('+1 Longsword');
      await page.locator('.f5-pick-item[data-id="f-1-weapon-xdmg"]').click();
      await configuration.locator('[data-f="f5-item-base"]').selectOption('f-1-weapon-xdmg::longsword-xphb');
      await configuration.locator('[data-act="f5-item-confirm"]').click();
      assert.equal((await preview()).itens.filter((item) => item.baseRef === 'longsword-xphb').length, 2);
      await page.locator('[data-magic-slot="Rare:0"] [data-act="a5-magic-pick"]').click();
      await page.locator('.f5-pick input[data-f="f5-pick-q"]').fill('armor of resistance');
      await page.locator('.f5-pick-item[data-id="g-armor-of-resistance-xdmg"]').click();
      assert.equal(await configuration.locator('[data-act="f5-item-confirm"]').isDisabled(), true);
      await configuration.locator('[data-f="f5-item-version"]').selectOption('f-armor-of-fire-resistance-xdmg');
      await configuration.locator('[data-f="f5-item-base"]').selectOption('f-armor-of-fire-resistance-xdmg::chain-mail-xphb');
      await configuration.locator('[data-act="f5-item-confirm"]').click();
      assert.ok((await preview()).itens.some((item) => item.name === 'Chain Mail of Fire Resistance'));
      await step('regras');
      await level.selectOption('5');
      await step('equip');
      assert.equal((await preview()).itens.filter((item) => item.baseRef === 'longsword-xphb').length, 1);
      const sources = await page.evaluate(() => App.Fontes.selection());
      await page.evaluate(() => App.Fontes.setSelection(App.Fontes.selection().filter((source) => source !== 'XDMG')));
      assert.equal((await preview()).itens.some((item) => item.baseRef === 'longsword-xphb'), false);
      await page.evaluate((enabled) => App.Fontes.setSelection(enabled), sources);
      await step('regras');
      await edition.selectOption('2014');
      assert.deepEqual(await ruleSections(), ['Regras', 'Equipamento inicial', 'Regras da Casa']);
      assert.equal(await scenario.count(), 3);
      assert.equal(await page.locator('[data-magic-scenario="standard"]').isChecked(), true);
      await page.locator('[data-magic-scenario="high"]').check();
      assert.equal(await scenario.locator('xpath=..').locator('input:checked').count(), 1);
      await step('equip');
      assert.equal(await slots.count(), 1);
      assert.equal(await table.inputValue(), 'all');
      assert.equal(await page.locator('[data-f="a5-magic-edition-only"]').isChecked(), true);
      await table.selectOption('trinket-cos');
      await page.locator('[data-act="a5-trinket-roll"]').click();
      assert.equal((await preview()).itens.find((item) => item.category === 'Bugiganga').source, 'CoS');
      await page.locator('[data-act="a5-magic-roll"]').click();
      assert.equal((await preview()).itens.filter((item) => item.magic && item.rarity === 'Uncommon').length, 1);
      await page.setViewportSize({ width: 390, height: 667 });
      assert.equal(await page.locator('.a5-pane').evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true);
      await step('regras');
      await magic.uncheck();
      assert.equal(await scenario.count(), 0);
      await trinkets.uncheck();
      await step('equip');
      assert.equal(await slots.count(), 0);
      assert.equal(await table.count(), 0);
      assert.equal((await preview()).itens.length, 0);
      await step('regras');
      await trinkets.check();
      await magic.check();
      await step('equip');
      await page.locator('[data-act="a5-trinket-roll"]').click();
      await page.locator('[data-act="a5-magic-roll"]').click();
      const expected = (await preview()).itens.map((item) => item.name);
      await page.locator('[data-act="finish"]').click();
      await page.locator('[data-dlg="ok"]').click();
      await page.waitForFunction(() => window.createdCharacter);
      assert.deepEqual(await page.evaluate(() => window.createdCharacter.d.itens.map((item) => item.name)), expected);
    });
  } else if (params.includes('--house-rules')) {
    await checkPage('ficha.html', async (page) => {
      await page.waitForFunction(() => window.App?.Ficha?.ready);
      await page.evaluate(() => App.Assist5e.open({}));
      const rules = page.locator('.a5-house-rules');
      await rules.waitFor();
      const group = rules.locator('fieldset');
      const columns = () => group.locator('.a5-house-rule-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      assert.deepEqual(await group.locator('legend').allTextContents(), ['Antecedente']);
      assert.deepEqual(await group.locator('label').allTextContents(), [
        'Escolha livre de distribuição de pontos de atributo bônus',
        'Escolha livre para talento de origem',
      ]);
      assert.equal(await columns(), 3);
      const firstOption = await group.locator('label').first().boundingBox();
      const secondOption = await group.locator('label').nth(1).boundingBox();
      assert.equal(firstOption.y, secondOption.y);
      assert.ok(secondOption.x >= firstOption.x + firstOption.width);
      await rules.locator('[data-f="a5-bg-free-ability"]').check();
      await rules.locator('[data-f="a5-bg-free-feat"]').check();
      const edition = page.locator('[data-f="a5-ed"]');
      await edition.selectOption('2014');
      assert.deepEqual(await group.locator('legend').allTextContents(), ['Espécie']);
      assert.deepEqual(await group.locator('label').allTextContents(), ['Escolha livre de distribuição de pontos de atributo bônus']);
      assert.equal(await columns(), 3);
      const free = rules.locator('[data-f="a5-sp-free-ability"]');
      assert.equal(await free.isChecked(), false);
      await free.check();
      const step = (name) => page.locator(`[data-step="${name}"]`).click();
      const species = async (id, option) => {
        await step('especie');
        await page.locator(`.a5-item[data-id="${id}"]`).click();
        if (option) await page.locator('[data-f="a5-spopt"]').selectOption(option);
        await step('atributos');
      };
      const distribution = (index) => page.locator(`[data-f="a5-w-sp:ab${index}"]`);
      const bonuses = () => page.evaluate(() => {
        const { Assist5e } = App;
        const { d } = Assist5e.preview();
        return Object.fromEntries(Object.entries(d.abil).map(([key, value]) => [key, value - Assist5e.st.base[key]]));
      });
      const expected = (bonus) => ({ str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0, ...bonus });
      await species('dwarf-phb', 'Mountain');
      assert.equal(await distribution(0).count(), 1);
      assert.equal(await distribution(1).count(), 1);
      await distribution(0).selectOption('int');
      assert.equal(await distribution(1).locator('option[value="int"]').count(), 0);
      await distribution(1).selectOption('cha');
      assert.deepEqual(await bonuses(), expected({ int: 2, cha: 2 }));
      await step('especie');
      await page.locator('[data-f="a5-spopt"]').selectOption('Hill');
      await step('atributos');
      assert.equal(await distribution(0).inputValue(), '');
      assert.deepEqual(await bonuses(), expected({}));
      await distribution(0).selectOption('dex');
      await distribution(1).selectOption('str');
      assert.deepEqual(await bonuses(), expected({ dex: 2, str: 1 }));
      await step('regras'); await free.uncheck(); await step('atributos');
      assert.equal(await distribution(0).count(), 0);
      assert.deepEqual(await bonuses(), expected({ con: 2, wis: 1 }));
      await step('regras'); await free.check();
      await step('atributos');
      assert.equal(await distribution(0).inputValue(), '');
      assert.deepEqual(await bonuses(), expected({}));
      await species('half-elf-base-phb');
      assert.equal(await distribution(2).count(), 1);
      await distribution(0).selectOption('str');
      await distribution(1).selectOption('con');
      await distribution(2).selectOption('int');
      assert.deepEqual(await bonuses(), expected({ str: 2, con: 1, int: 1 }));
      await species('kobold-dmg');
      assert.deepEqual(await bonuses(), expected({ str: -4 }));
      await distribution(0).selectOption('wis');
      assert.deepEqual(await bonuses(), expected({ str: -4, wis: 2 }));
      await distribution(0).selectOption('str');
      assert.deepEqual(await bonuses(), expected({ str: -2 }));
      await species('human-ixalan-psx');
      assert.equal(await distribution(0).count(), 0);
      assert.deepEqual(await bonuses(), { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 });
      await species('custom-lineage-tce');
      await distribution(0).selectOption('wis');
      assert.deepEqual(await bonuses(), expected({ wis: 2 }));
      await species('aasimar-mpmm');
      await page.locator('[data-alt="sp:ab=1"]').click();
      await distribution(0).selectOption('str');
      await distribution(1).selectOption('con');
      await distribution(2).selectOption('cha');
      assert.deepEqual(await bonuses(), expected({ str: 1, con: 1, cha: 1 }));
      await page.locator('[data-alt="sp:ab=0"]').click();
      assert.deepEqual(await bonuses(), expected({}));
      await step('regras');
      assert.equal(await free.isChecked(), true);
      await page.setViewportSize({ width: 390, height: 667 });
      assert.equal(await columns(), 1);
      assert.equal(await rules.evaluate((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth), true);
      await edition.selectOption('2024');
      assert.equal(await columns(), 1);
      assert.equal(await free.count(), 0);
      assert.equal(await rules.locator('[data-f="a5-bg-free-ability"]').isChecked(), false);
      assert.equal(await rules.locator('[data-f="a5-bg-free-feat"]').isChecked(), false);
      assert.equal(await rules.evaluate((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth), true);
      await page.evaluate(() => App.Assist5e.close());
    });
  } else if (params.includes('--source-edition')) {
    await checkPage('ficha.html', async (page) => {
      await page.waitForFunction(() => window.App?.Ficha?.ready);
      const legacy = ['EEPC', 'PSZ', 'PSI', 'PSK', 'PSA', 'PSX', 'PSD'];
      await page.evaluate((codes) => App.Fontes.setSelection(['XPHB', ...codes]), legacy);
      const editions = await page.evaluate(async () => {
        const D = App.Dados5e;
        const species = await D.get('species', 'aarakocra-eepc');
        return {
          original: species.edition,
          inferred: D.recordEdition(species),
          alias: D.recordEdition({ source: 'PS-A' }),
          newPublication: D.recordEdition({ source: 'XPHB' }),
          explicit: D.recordEdition({ source: 'PSA', edition: '2024' }),
          neutral: ['2014', '2024'].every((edition) => D.matchesEdition({ source: 'custom' }, edition)),
        };
      });
      assert.deepEqual(editions, { original: '', inferred: '2014', alias: '2014', newPublication: '2024', explicit: '2024', neutral: true });
      const pick = async (tab, edition) => {
        await page.evaluate(([tab, edition]) => App.Ficha5e.pick(tab, { edition }, () => {}), [tab, edition]);
        const modal = page.locator('.f5-pick');
        await modal.locator('.f5-pick-item').first().waitFor();
        await modal.locator('.f5-source-filter > button').click();
        return modal;
      };
      const assertSources = async (modal, codes, visible) => {
        for (const code of codes) {
          assert.equal(await modal.locator(`[data-source-filter="${code}"]`).count(), visible ? 1 : 0, code);
          assert.equal(await modal.locator(`.f5-pick-item [data-source-chip="${code}"]`).count() > 0, visible, code);
        }
      };
      for (const [tab, codes] of [['species', legacy], ['backgrounds', ['PSA', 'PSI']], ['feats', ['PSK', 'PSX']]]) {
        const modal = await pick(tab, '2024');
        await assertSources(modal, codes, false);
        const filter = modal.locator(`[data-edition-filter="${tab}"] input`);
        const toggleMenu = () => modal.locator('.f5-source-filter > button').click();
        if (tab !== 'feats') await toggleMenu();
        else assert.equal(await filter.locator('xpath=ancestor::*[contains(@class,"f5-source-menu")]').count(), 1);
        await filter.uncheck();
        if (tab !== 'feats') await toggleMenu();
        await assertSources(modal, codes, true);
        if (tab !== 'feats') await toggleMenu();
        await filter.check();
        if (tab !== 'feats') await toggleMenu();
        await assertSources(modal, codes, false);
        await modal.locator('.win-head button').click();
        const old = await pick(tab, '2014');
        await assertSources(old, codes, true);
        await assertSources(old, ['XPHB'], false);
        await old.locator('.win-head button').click();
      }
      const feats = await pick('feats', '2014');
      await feats.locator('[data-source-filter="PSK"]').uncheck();
      assert.equal(await feats.locator('.f5-pick-item [data-source-chip="PSK"]').count(), 0);
      await feats.locator('.f5-source-reset').first().click();
      await assertSources(feats, ['PSK'], true);
      await page.evaluate(() => App.Fontes.setSelection(['XPHB', 'PSK']));
      await assertSources(feats, ['PSK'], true);
      await assertSources(feats, ['PSX'], false);
      await feats.locator('.win-head button').click();
    });
  } else if (params.includes('--sources')) {
    await checkPage('index.html', async (page) => {
      await page.locator('[data-sub="mn-settings"]').click();
      await page.locator('#lb-sources').click();
      const modal = page.locator('.source-settings');
      await modal.waitFor();
      assert.deepEqual(await modal.locator('.source-edition-head h3').allTextContents(), ['5.5e (2024)', '5e (2014)']);
      const sourceCheckbox = modal.locator('[data-source-action="XPHB"]');
      const sourceRow = sourceCheckbox.locator('..');
      const sourceChip = sourceRow.locator('.source-chip');
      const tooltip = page.locator('#publication-source-tooltip');
      const colorsOf = (locator) => locator.evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.backgroundColor, style.borderColor, style.color];
      });
      const choiceOrder = (row) => row.evaluate((element) => Array.from(element.children, (child) => child.matches('input[type=checkbox]') ? 'checkbox' : child.className));
      const columns = (grid) => grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
      assert.equal(await sourceCheckbox.isChecked(), true);
      assert.deepEqual(await choiceOrder(sourceRow), ['checkbox', 'source-choice-name', 'source-chip']);
      assert.equal(await sourceRow.locator('.source-choice-name').textContent(), "Player's Handbook (2024)");
      assert.equal(await sourceChip.textContent(), "PHB'24");
      assert.equal(await columns(sourceRow.locator('..')), 3);
      const sourceColors = await colorsOf(sourceChip);
      const unknown = await page.evaluate(() => {
        const chip = App.Fontes.chip('Unlisted');
        return [chip.textContent, chip.dataset.sourceTitle, App.Fontes.chip('') === null, App.Fontes.chip('custom') === null];
      });
      assert.deepEqual(unknown, ['Unlisted', 'Fonte: Unlisted', true, true]);
      await sourceChip.hover();
      await tooltip.waitFor();
      assert.match(await tooltip.textContent(), /Fonte: Player.s Handbook \(2024\)/);
      assert.equal(await sourceChip.getAttribute('aria-describedby'), 'publication-source-tooltip');
      await sourceCheckbox.focus();
      await page.keyboard.press('Escape');
      await tooltip.waitFor({ state: 'hidden' });
      assert.equal(await modal.isVisible(), true);
      await modal.locator('[data-source-action="5.5e-none"]').click();
      await modal.locator('[data-source-action="5e-none"]').click();
      assert.deepEqual(await page.evaluate(() => App.Fontes.selection()), []);
      assert.equal(await sourceCheckbox.isChecked(), false);
      await sourceRow.locator('.source-choice-name').click();
      assert.equal(await sourceCheckbox.isChecked(), true);
      await modal.locator('[data-source-action="MM"]').click();
      assert.deepEqual(await page.evaluate(() => App.Fontes.selection()), ['MM', 'XPHB']);
      await modal.locator('.modal-foot button').click();
      await page.reload();
      await page.waitForFunction(() => window.App?.Fontes?.selection().length === 2);
      await page.goto(server.url + 'cadastros.html');
      await page.waitForFunction(() => window.App?.Cadastros?.loaded);
      const library = await page.evaluate(() => {
        const c = App.Cadastros;
        return { all: c.records('spells').length, visible: c.available('spells').length, sources: [...new Set(c.available('spells').map((r) => r.source))] };
      });
      assert.ok(library.all > library.visible && library.visible > 0);
      assert.deepEqual(library.sources, ['XPHB']);
      await page.locator('[data-tab="spells"]').click();
      await page.locator('.cd-filters .f5-source-filter > button').click();
      assert.equal(await page.locator('.cd-filters [data-source-filter="XPHB"]').count(), 1);
      assert.equal(await page.locator('.cd-filters [data-source-filter="PHB"]').count(), 0);
      const filterChip = page.locator('.cd-filters [data-source-chip="XPHB"]');
      const filterRow = filterChip.locator('..');
      assert.deepEqual(await choiceOrder(filterRow), ['checkbox', 'source-choice-name', 'source-chip']);
      assert.equal(await filterRow.locator('.source-choice-name').textContent(), "Player's Handbook (2024)");
      assert.equal(await columns(filterRow.locator('..')), 1);
      assert.equal(await filterChip.textContent(), "PHB'24");
      assert.deepEqual(await colorsOf(filterChip), sourceColors);
      await page.locator('.cd-filters [data-source-filter="XPHB"]').focus();
      await tooltip.waitFor();
      assert.match(await tooltip.textContent(), /Handbook \(2024\)/);
      await page.keyboard.press('Escape');
      await page.locator('.cd-filters .f5-source-filter > button').click();
      const row = page.locator('.cd-list .cd-item').first();
      const listChip = row.locator('[data-source-chip="XPHB"]');
      await listChip.hover();
      await tooltip.waitFor();
      assert.deepEqual(await colorsOf(listChip), sourceColors);
      await row.click();
      const detail = page.locator('.cd-head .source-chip');
      await detail.waitFor();
      assert.equal(await detail.textContent(), "PHB'24");
      await detail.focus();
      await tooltip.waitFor();
      assert.equal(await detail.getAttribute('tabindex'), '0');
      assert.equal(await detail.getAttribute('aria-describedby'), 'publication-source-tooltip');
      await detail.click();
      await tooltip.waitFor({ state: 'hidden' });
      await page.locator('#cd-list').focus();
      await page.keyboard.press('ArrowDown');
      await tooltip.waitFor();
      assert.match(await tooltip.textContent(), /Handbook \(2024\)/);
      await page.keyboard.press('Escape');
      await tooltip.waitFor({ state: 'hidden' });
      await page.evaluate(() => {
        App.Fontes.setSelection(['XPHB', 'XDMG']);
        const family = App.Cadastros.available('items').find((item) => item.source === 'XDMG' && item.name === 'Flame Tongue');
        App.Cadastros.select(family.id, 'items');
      });
      assert.equal(await page.locator('.cd-fam-res [data-source-chip="XDMG"]').count(), 1);
      assert.equal(await page.locator('.cd-fam-res [data-source-chip="XPHB"]').count(), 1);
      await page.evaluate(() => App.Fontes.setSelection([]));
      assert.equal(await page.evaluate(() => App.Cadastros.available('spells').length), 0);
      assert.equal(await page.evaluate(() => App.Cadastros.records('spells').length), library.all);
      await page.evaluate(() => App.Fontes.setSelection(['PHB']));
      const options = await page.evaluate(() => {
        const elf = App.Cadastros.find('species', 'elf-phb');
        const visible = App.Cadastros.available('species').find((r) => r.id === elf.id);
        return { all: elf.options.length, visible: visible.options.map((option) => option.source) };
      });
      assert.ok(options.all > options.visible.length);
      assert.ok(options.visible.every((source) => source === 'PHB'));
      await page.evaluate(() => App.Fontes.setSelection(['MM', 'XPHB']));
      await page.goto(server.url + 'ficha.html');
      await page.waitForFunction(() => window.App?.Ficha5e && window.App?.Dados5e);
      await page.evaluate(() => App.Assist5e.open({}));
      await page.evaluate(() => App.Assist5e.set((s) => { s.tab = 'classe'; s.edicao = '2024'; }));
      await page.locator('.a5-item[data-id="fighter-xphb"]').waitFor();
      assert.equal(await page.locator('.a5-item[data-id="fighter-phb"]').count(), 0);
      const assistantSearch = page.locator('.a5-search-row').first();
      await assistantSearch.locator('.f5-source-filter > button').click();
      const assistantMenu = assistantSearch.locator('.f5-source-menu');
      const searchBounds = await assistantSearch.boundingBox();
      const menuBounds = await assistantMenu.boundingBox();
      assert.ok(menuBounds.x >= searchBounds.x - 1 && menuBounds.x + menuBounds.width <= searchBounds.x + searchBounds.width + 1);
      const assistantCheckbox = assistantMenu.locator('[data-source-filter="XPHB"]');
      assert.equal(await assistantCheckbox.evaluate((input) => {
        const rect = input.getBoundingClientRect();
        return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === input;
      }), true);
      await assistantSearch.locator('.f5-source-filter > button').click();
      const classChip = page.locator('.a5-item[data-id="fighter-xphb"] [data-source-chip="XPHB"]');
      assert.deepEqual(await colorsOf(classChip), sourceColors);
      await classChip.hover();
      await tooltip.waitFor();
      await page.evaluate(() => App.Assist5e.set((s) => { s.classId = 'fighter-xphb'; s.level = 3; }));
      await tooltip.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('[data-hero="classes"] [data-source-chip="XPHB"]').count(), 1);
      assert.ok(await page.locator('.a5-subcard [data-source-chip]').count());
      await page.evaluate(() => { App.Fontes.setSelection(['PHB', 'DMG', 'MTF']); App.Assist5e.set((s) => { s.tab = 'especie'; s.edicao = '2014'; s.speciesId = 'elf-phb'; }); });
      const lineage = page.locator('[data-f="a5-spopt"]');
      await lineage.selectOption("Eladrin (DMG'14)");
      assert.equal(await page.evaluate(() => App.Fontes.speciesOption(App.Dados5e.byId.species.get('elf-phb'), App.Assist5e.st.speciesOpt).source), 'DMG');
      await page.evaluate(() => App.Fontes.setSelection(['PHB', 'MTF']));
      assert.equal(await lineage.inputValue(), '');
      assert.equal(await lineage.locator('option').filter({ hasText: 'Eladrin (MTF)' }).count(), 1);
      await page.evaluate(() => App.Fontes.setSelection(['MM', 'XPHB']));
      await page.evaluate(() => App.Assist5e.close());
      await page.evaluate(() => App.Ficha5e.pick('spells', {}, () => {}));
      await page.locator('.f5-pick-item').first().waitFor();
      assert.equal(await page.locator('.f5-pick-item').first().locator('[data-source-chip="XPHB"]').count(), 1);
      await page.locator('.f5-pick .f5-spell-book-btn').first().click();
      const bookChip = page.locator('#f5-spell-book [data-source-chip="XPHB"]');
      await bookChip.waitFor();
      await bookChip.hover();
      await tooltip.waitFor();
      await page.keyboard.press('Escape');
      await tooltip.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('#f5-spell-book').isVisible(), true);
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(async () => (await App.Dados5e.get('spells', 'shield-phb')).source), 'PHB');
      assert.equal(await page.evaluate(() => App.Dados5e.visible('spells').every((r) => r.source === 'XPHB')), true);
      await page.locator('.f5-pick .win-head button').click();
      await page.evaluate(() => App.Ficha.fromBestiary());
      await page.locator('.fp-bst-item').first().waitFor();
      assert.equal(await page.evaluate(() => App.Bestiary.available().every((entry) => ['MM', 'XPHB'].includes(entry.s))), true);
      assert.ok(await page.locator('.fp-bst-modal .f5-source-filter').count());
      await page.locator('.fp-bst-item').first().locator('.source-chip').hover();
      await tooltip.waitFor();
      await page.goto(server.url + 'index.html');
      await page.setViewportSize({ width: 390, height: 700 });
      await page.locator('[data-sub="mn-settings"]').click();
      await page.locator('#lb-sources').click();
      assert.equal(await columns(page.locator('.source-settings .source-chips').first()), 1);
      await page.locator('.source-settings [data-source-chip="XPHB"]').hover();
      await tooltip.waitFor();
      const bounds = await tooltip.boundingBox();
      assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 390 && bounds.y + bounds.height <= 700);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      console.log('OK fontes globais, chips, tooltips, biblioteca, assistente, ficha e bestiario');
    });
  } else if (!params.includes('--network')) {
    await checkPage('index.html?tutorial', async (page) => {
      await page.waitForFunction(() => window.App?.Tutorial?.ids?.hero && window.App.Board.dpr === 2);
      await page.evaluate(() => window.App.UI.showTab('table'));
      await page.locator('#board-resolution').selectOption('economy');
      await page.waitForFunction(() => window.App.Board.dpr === 1);
      await page.reload();
      await page.waitForFunction(() => window.App?.Tutorial?.ids?.hero && window.App.Board.canvas.width > 0);
      assert.equal(await page.evaluate(() => window.App.Board.dpr), 1);
      await page.evaluate(() => {
        const { Store, UI } = window.App;
        UI.showTab('chat');
        Store.dispatch({ type: 'chat.add', msg: { id: 'browser-test', text: 'Teste de chat', ts: Date.now(), playerId: Store.me.id, name: Store.me.name } });
      });
      await page.locator('#chat-log .msg').filter({ hasText: 'Teste de chat' }).waitFor();
      const stable = await page.evaluate(async () => {
        const { Store, Tutorial, UI } = window.App;
        const id = Tutorial.ids.heroActor;
        UI.openActor(id, 'config');
        UI.showTab('table');
        await new Promise(requestAnimationFrame);
        const control = document.querySelector('#board-resolution');
        control.focus();
        Store.dispatch({ type: 'bar.change', actorId: id, bar: 0, delta: -1 });
        await new Promise(requestAnimationFrame);
        return control === document.querySelector('#board-resolution') && document.activeElement === control;
      });
      assert.equal(stable, true);
      await page.evaluate(() => window.App.Bestiary.open());
      await page.locator('.bst-win').waitFor();
    });
    await checkPage('index.html', async (page) => {
      const worker = page.waitForEvent('worker', { predicate: (worker) => worker.url().includes('vision.worker') });
      const result = await page.evaluate(async () => {
        const { Store, Light } = window.App;
        const state = Store.newCampaign();
        const scene = state.scenes[state.activeSceneId];
        scene.walls = [{ id: 'door', x1: 100, y1: 10, x2: 100, y2: 300, door: true }];
        for (let i = 0; i < 500; i++) scene.walls.push({ x1: 500 + i, y1: 500, x2: 500 + i, y2: 520 });
        Store.setState(state);
        const position = { x: 50, y: 100 };
        const radius = Math.hypot(scene.cols * scene.grid, scene.rows * scene.grid) * 1.5;
        const before = Light.visibility(scene, position.x, position.y, radius, 1.7);
        Light.prefetch(scene, { x: 60, y: 100 }, 1.7, () => ({ ...position, eye: 1.7 }));
        Store.dispatch({ type: 'wall.door', sceneId: scene.id, id: 'door', open: true });
        const open = Light.visibility(scene, position.x, position.y, radius, 1.7);
        const blocked = Light.blocked(scene, 50, 100, 150, 100, 1.7);
        const replacement = structuredClone(state);
        replacement.scenes[scene.id].walls[0].open = false;
        Store.setState(replacement);
        const closed = Light.visibility(Store.currentScene(), position.x, position.y, radius, 1.7);
        const next = { x: 62, y: 100 };
        Light.prefetch(Store.currentScene(), next, 1.7, () => ({ ...next, eye: 1.7 }));
        return {
          blocked, longer: open.some((value, i) => value !== before[i]),
          restored: JSON.stringify(closed) === JSON.stringify(before),
        };
      });
      await worker;
      await page.waitForFunction(() => [...window.App.Light.cache.keys()].some((key) => key.startsWith('62,100,')));
      assert.equal(await page.evaluate(() => [...window.App.Light.cache.keys()].some((key) => key.startsWith('60,100,'))), false);
      assert.deepEqual(result, { blocked: false, longer: true, restored: true });
    });
    await checkPage('index.html', async (page) => {
      const result = await page.evaluate(async () => {
        const { Images, Storage, Store } = window.App;
        const state = Store.newCampaign();
        const id = 'img_0000000000000345';
        const data = 'data:image/png;base64,AQIDBA==';
        const key = 'story:browser-migration';
        const db = await new Promise((resolve, reject) => {
          const request = indexedDB.open('mesarpg', 1);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        function raw(key, value) {
          return new Promise((resolve, reject) => {
            const tx = db.transaction('kv', value ? 'readwrite' : 'readonly');
            const store = tx.objectStore('kv');
            const request = value ? store.put(value, key) : store.get(key);
            tx.oncomplete = () => resolve(request.result);
            tx.onerror = () => reject(tx.error);
          });
        }
        await raw(key, { state, assets: { [id]: data }, savedAt: 1 });
        const old = await Storage.kv.get(key);
        await Storage.kv.set(key, old);
        const header = await raw(key);
        const media = await raw('story-media:' + key + ':' + id);
        const bundle = await Storage.storyBundle('browser-migration');
        const loaded = await Storage.kv.get(key);
        loaded.state.scenes[loaded.state.activeSceneId].bg = id;
        Store.setState(loaded.state, loaded.assets, true);
        const url = Images.src(id);
        const bytes = await (await fetch(url)).arrayBuffer();
        const runtimeBinary = Store.assets[id].blob instanceof Blob && url.startsWith('blob:') && bytes.byteLength === 4;
        const sameUrl = Images.src(id) === url;
        const scene = await Storage.sceneBundle(loaded.state.activeSceneId);
        const encoded = await Storage.toCode(await Storage.campaignBundle());
        const restored = await Storage.parse(encoded);
        Store.setState(Store.newCampaign(), {}, true);
        let released = false;
        try { await fetch(url); } catch { released = Images.src(id) === null; }
        const put = IDBObjectStore.prototype.put;
        let failed = false;
        try {
          IDBObjectStore.prototype.put = function (value, id) {
            if (id === key) throw new DOMException('Simulação de quota', 'QuotaExceededError');
            return put.call(this, value, id);
          };
          await Storage.kv.set(key, { state, assets: {}, savedAt: 2 });
        } catch (error) { failed = error.name === 'QuotaExceededError'; }
        finally { IDBObjectStore.prototype.put = put; }
        const intact = (await Storage.storyBundle('browser-migration')).assets[id] === data;
        db.close();
        return { schema: header.assetSchema, blob: media.blob instanceof Blob, same: bundle.assets[id] === data, failed, intact,
          runtimeBinary, sameUrl, released, scene: scene.assets[id] === data, code: restored.assets[id] === data };
      });
      assert.deepEqual(result, { schema: 2, blob: true, same: true, failed: true, intact: true,
        runtimeBinary: true, sameUrl: true, released: true, scene: true, code: true });
    });
    await checkPage('ficha.html', async (page) => {
      await page.waitForFunction(() => window.App?.Ficha?.ready);
      await page.locator('#fp-back').waitFor();
      const file = await page.evaluate(async () => {
        const { Ficha } = window.App;
        const data = document.createElement('canvas').toDataURL();
        const imageId = 'img_' + window.App.U.hash(data);
        const actor = Ficha.importObj({ format: 'mesarpg-actor', actor: { name: 'Retrato', img: imageId }, assets: { [imageId]: data } });
        await Ficha.saveNow();
        return { imageId, actorId: actor.id, data };
      });
      await page.reload();
      await page.waitForFunction(() => window.App?.Ficha?.ready);
      const result = await page.evaluate(async ({ imageId, actorId, data }) => {
        const { Ficha } = window.App;
        const a = Ficha.actors[actorId];
        return { blob: Ficha.assets[imageId].blob instanceof Blob, same: (await Ficha.bundle(a)).assets[imageId] === data,
          avatar: document.querySelector('#fp-main .fp-avatar').style.background.includes('blob:') };
      }, file);
      assert.deepEqual(result, { blob: true, same: true, avatar: true });
    });
    await checkPage('cadastros.html', async (page) => {
      const list = page.locator('#cd-list');
      const option = list.getByRole('option');
      await option.first().waitFor();
      const count = Number(await option.first().getAttribute('aria-setsize'));
      assert.ok(count > 300 && await option.count() < 60);
      await list.focus();
      await list.press('End');
      const last = option.locator('xpath=self::*[@aria-posinset="' + count + '"]');
      await last.waitFor();
      await list.press('Enter');
      await page.waitForFunction(() => document.querySelector('#cd-list [aria-selected="true"]'));
      const selected = await last.getAttribute('data-id');
      assert.equal(await page.evaluate(() => window.App.Cadastros.sel[window.App.Cadastros.tab]), selected);
      await list.press('Home');
      await page.waitForFunction(() => document.querySelector('#cd-list [aria-posinset="1"]'));
      assert.equal(await last.count(), 0);
      const name = await list.locator('[aria-posinset="1"] b').textContent();
      await page.locator('.cd-search').fill(name);
      await page.waitForFunction((previous) => Number(document.querySelector('#cd-list [aria-setsize]')?.getAttribute('aria-setsize')) < previous, count);
      assert.equal(await page.locator('.cd-search').evaluate((el) => document.activeElement === el), true);
    });
    await checkPage('wiki/index.html', async (page) => {
      assert.ok(await page.locator('img').first().evaluate((el) => el.complete && el.naturalWidth > 0));
    });
  }
} finally {
  await browser?.close();
  await legacyServer?.close();
  await server.close();
}

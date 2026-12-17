// Plano 85: modal do sistema no lugar de confirm()/prompt() do navegador (página Criar ficha).
// Usa a modal de verdade: confere botões, foco, Esc, Enter, Tab, clique fora (não fecha), prompt, excluir ficha e o aviso do assistente.
// #shot = foto do aviso do assistente; #shotdel = foto de excluir ficha
window.addEventListener('error', (e) => { (window.__err = window.__err || []).push(String(e.message)); });
window.addEventListener('unhandledrejection', (e) => { (window.__err = window.__err || []).push('promise: ' + String(e.reason && e.reason.message || e.reason)); });
window.confirm = window.prompt = window.alert = () => { (window.__err = window.__err || []).push('FALHOU: caixa do navegador foi chamada'); return false; };
window.addEventListener('load', () => setTimeout(async () => {
  const log = [], W = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const ok = (c, m) => { if (!c) (window.__err = window.__err || []).push('FALHOU: ' + m); };
  const flush = () => document.body.setAttribute('data-log', JSON.stringify(log.concat('erros: ' + JSON.stringify(window.__err || []))));
  log.push = (...x) => { Array.prototype.push.apply(log, x); flush(); return log.length; };
  const key = (k, extra) => { const t = document.activeElement || document.body; t.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, extra || {}))); };
  const dlg = () => $('.dlg-back');
  const btn = (w) => $(`.dlg [data-dlg="${w}"]`);
  const shot = location.hash.replace('#', '');
  try {
    const F = App.Ficha, D = App.Dialog, A5 = App.Assist5e;
    for (let i = 0; i < 100 && !F.ready; i++) await W(50);

    // 1) confirm comum: botões, foco no confirmar, Enter confirma
    let p = D.confirm({ title: 'Pergunta', text: 'Linha um.\n\nLinha dois.', ok: 'Seguir' }); await W(30);
    ok(dlg() && btn('ok').textContent === 'Seguir' && btn('cancel').textContent === 'Cancelar', 'confirm: botões');
    ok($$('.dlg-text').length === 2, 'confirm: parágrafos separados');
    ok(document.activeElement === btn('ok'), 'confirm: foco no botão de confirmar');
    ok(btn('ok').classList.contains('primary') && $('.dlg-ico svg'), 'confirm: botão roxo e ícone');
    key('Enter');
    ok(await p === true && !dlg(), 'Enter confirma e fecha');

    // 2) perigo: foco no cancelar, botão vermelho, clique fora não fecha, Tab fica dentro, Esc cancela
    p = D.confirm({ title: 'Apagar?', text: 'x', ok: 'Apagar', danger: true }); await W(30);
    ok(document.activeElement === btn('cancel') && btn('ok').classList.contains('danger') && $('.dlg-danger'), 'perigo: foco no cancelar e botão vermelho');
    dlg().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); dlg().click(); await W(30);
    ok(dlg(), 'clicar fora não fecha');
    key('Tab'); ok(document.activeElement === btn('ok'), 'Tab vai para o confirmar');
    key('Tab'); ok(document.activeElement === btn('cancel'), 'Tab volta ao cancelar (fica dentro da modal)');
    key('Enter');
    ok(await p === false && !dlg(), 'Enter no cancelar cancela');
    p = D.confirm({ title: 'Apagar?', danger: true }); await W(30);
    key('Escape');
    ok(await p === false && !dlg(), 'Esc cancela');
    p = D.confirm({ title: 'Clique' }); await W(30);
    btn('ok').click();
    ok(await p === true, 'clique no confirmar');

    // 3) prompt: valor inicial, foco no campo, texto aparado; cancelar = null
    p = D.prompt({ title: 'Novo grupo', label: 'Nome do grupo', value: 'Grupo 1' }); await W(30);
    const inp = $('.dlg-input');
    ok(inp && document.activeElement === inp && inp.value === 'Grupo 1', 'prompt: campo com valor e foco');
    inp.value = '  Batedores  '; key('Enter');
    ok(await p === 'Batedores', 'prompt: Enter devolve o texto aparado');
    p = D.prompt({ title: 'x' }); await W(30); btn('cancel').click();
    ok(await p === null, 'prompt: cancelar devolve null');
    log.push('modal: confirm, perigo, Esc, Enter, Tab, prompt ok');

    // 4) excluir ficha na página: cancelar mantém, confirmar apaga
    const a = F.newActor('pc', 'generic'); await W(150);
    const n = () => Object.keys(F.actors).length, n0 = n();
    $('.fp-sheetbar [data-fa="del"]').click(); await W(60);
    ok(dlg() && /Excluir a ficha/.test($('.dlg-title').textContent) && btn('ok').textContent === 'Excluir ficha', 'excluir: modal do sistema');
    if (shot === 'shotdel') return;
    btn('cancel').click(); await W(60);
    ok(n() === n0 && F.actors[a.id], 'excluir: cancelar mantém');
    $('.fp-sheetbar [data-fa="del"]').click(); await W(60);
    btn('ok').click(); await W(100);
    ok(n() === n0 - 1 && !F.actors[a.id], 'excluir: confirmar apaga');
    log.push('ficha: cancelar mantém, confirmar exclui');

    // 5) assistente: criar com escolhas faltando mostra a lista por passo; clicar no passo vai até ele
    [...$$('.fp-empty .btn')].find((b) => /personagem/i.test(b.textContent)).click(); await W(30);
    $('[data-sys="5e-assist"]').click();
    for (let i = 0; i < 200 && !$('.a5-steps'); i++) await W(50);
    $('[data-act="finish"]').click(); await W(80);
    const groups = $$('.dlg-group');
    ok(dlg() && groups.length && $$('.dlg-item').length, 'assistente: lista de avisos');
    ok(btn('ok').textContent === 'Criar assim' && btn('cancel').textContent === 'Voltar e escolher', 'assistente: botões');
    log.push('aviso do assistente: "' + $('.dlg-title').textContent + '" · passos: ' + groups.map((g) => g.querySelector('.dlg-group-head').textContent).join(', '));
    if (shot === 'shot') return;
    const head = groups[0].querySelector('.dlg-group-head'), target = head.textContent;
    head.click(); await W(120);
    const cur = $('.a5-steps [aria-current="step"]');
    ok(!dlg() && $('.a5'), 'clicar no passo fecha a modal e fica no assistente');
    log.push('clicou em "' + target + '": passo atual = ' + A5.st.tab + ' ("' + (cur ? cur.textContent.trim().slice(0, 30) : '?') + '")');
    ok(cur && cur.textContent.includes(target.trim()), 'foi para o passo clicado');
    $('[data-act="finish"]').click(); await W(80);
    btn('cancel').click(); await W(60);
    ok(!dlg() && $('.a5'), 'Voltar e escolher: continua no assistente');
    log.push('fim da modal');
  } catch (e) { log.push('EXC ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
  flush();
}, 300));

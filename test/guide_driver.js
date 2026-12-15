/* 따라 하기 시험(브라우저에서 실행): 과제마다 따라 하기를 켜고, 안내가 짚은 곳에 안내한 동작만 해서 끝까지 간 뒤 채점한다.
 * 모델 함수는 부르지 않고, 누르기·두 번 누르기·마우스 오른쪽 버튼·입력만 쓴다.
 * 쓰는 법(로컬 서버에서 연 index.html의 개발자 도구 콘솔 또는 자동화 도구):
 *   eval(await (await fetch('test/guide_driver.js', {cache: 'reload'})).text());
 *   await __GD.runAll();          // {passed, total, rows: [{id, steps, result, pass, err}]}
 *   await __GD.run('net-2');      // 과제 하나
 *   await __GD.detour('net-2');   // 중간에 창을 닫아도 안내가 앞 단계로 되돌아가 끝까지 가는지
 */
(function () {
  'use strict';
  const tick = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const mouse = (el, type, button) => el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button }));
  function setVal(el, value) {
    if (el.classList.contains('ipbox')) {
      el.parts.forEach(p => { p.value = ''; });
      const p = el.parts[0]; p.focus(); p.value = value; p.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (el.tagName === 'SELECT') {
      el.value = value; el.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      el.focus(); el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  function perform(s, el) {
    if (s.ev === 'click') { mouse(el, 'mousedown', 0); mouse(el, 'mouseup', 0); el.click(); }
    else if (s.ev === 'dbl') {
      mouse(el, 'mousedown', 0); mouse(el, 'mouseup', 0); el.click();
      const now = WS.guide.current();                     // 첫 누르기에서 목록을 다시 그리면 두 번째 누르기는 새로 그린 줄에 간다(실제 마우스와 같음)
      ((now && now.el) || el).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    }
    else if (s.ev === 'ctx') {
      const r = el.getBoundingClientRect();
      mouse(el, 'mousedown', 2);
      el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + 8 }));
    }
    else if (s.value !== undefined) setVal(el, s.value);
    else if (el.matches('label.radio, label.check')) el.querySelector('input').click();
    else if (el.classList.contains('trow') && el.getAttribute('aria-expanded') === 'false' && /펼치기$/.test(s.say)) el.querySelector('.tog').click();
    else if (el.classList.contains('trow')) { mouse(el, 'mousedown', 0); mouse(el, 'mouseup', 0); el.click(); }
    else el.click();
  }
  function closeAll() {
    for (let k = 0; k < 20; k++) { const d = [...document.querySelectorAll('.dlg')].pop(); if (!d) break; d.querySelector('.dlg-x').click(); }
    WS.ui.closeMenu();
  }
  async function follow(limit, onStep) {
    for (let guard = 0; guard < limit; guard++) {
      WS.guide.poke();
      const c = WS.guide.current();
      if (!c) return { err: '안내가 꺼짐' };
      if (c.finished) return { steps: c.n };
      if (!c.el) return { err: '안내 위치 없음: ' + (c.i + 1) + '. ' + c.step.say };
      if (onStep && await onStep(c)) continue;
      perform(c.step, c.el); await tick();
      WS.guide.poke();
      const a = WS.guide.current();
      if (!a.finished && a.i === c.i) return { err: '다음 단계로 넘어가지 않음: ' + (c.i + 1) + '. ' + c.step.say };
    }
    return { err: '단계가 끝나지 않음' };
  }
  function result(id, out) {
    const g = WS.app.grade();
    closeAll();
    return { id, steps: out.steps || 0, result: g.passed + '/' + g.total, pass: g.pass && !out.err, err: out.err || '', fails: g.items.filter(i => !i.ok).map(i => i.label + ' = ' + i.actual) };
  }
  async function run(id) {
    WS.app.startTask(WSTasks.byId(id), false, { guide: true }); await tick();
    return result(id, await follow(400));
  }
  async function runAll() {
    const rows = [];
    for (const t of WSTasks.TASKS) rows.push(await run(t.id));
    return { passed: rows.filter(r => r.pass).length, total: rows.length, rows: rows.filter(r => !r.pass).concat([{ okIds: rows.filter(r => r.pass).map(r => r.id + ':' + r.steps).join(' ') }]) };
  }
  /* 첫 대화상자가 열린 뒤 그 창을 닫아 버린다. 안내가 1.5초 안에 화면에 보이는 앞 단계로 되돌아가야 한다. */
  async function detour(id) {
    WS.app.startTask(WSTasks.byId(id), false, { guide: true }); await tick();
    let done = false, back = null;
    const out = await follow(400, async c => {
      const d = document.querySelector('.dlg');
      if (done || !d) return false;
      done = true;
      d.querySelector('.dlg-x').click(); await tick();
      const lost = WS.guide.current().i;
      await sleep(1800); WS.guide.poke();
      back = { lost: lost + 1, now: WS.guide.current().i + 1, say: WS.guide.current().step.say };
      return true;
    });
    const r = result(id, out);
    r.detour = back;
    return r;
  }
  window.__GD = { run, runAll, detour };
})();

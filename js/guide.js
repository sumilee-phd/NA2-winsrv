/* 따라 하기: 과제마다 누를 곳과 입력할 값을 화면에서 짚어 주고, 학생이 그대로 하면 다음 단계로 넘어간다.
 *
 * 단계 판정
 *  - 상태로 판정(done): 창이 열림, 트리 펼침·선택, 입력값이 조건 값과 같음, 라디오 버튼·확인란 상태
 *  - 동작으로 판정(ev): click(누름), dbl(두 번 누름), ctx(마우스 오른쪽 버튼)
 * 안내한 곳이 1.5초 넘게 화면에 없으면(창을 닫았거나 다른 곳을 누름) 화면에 보이는 앞 단계로 되돌아가 다시 안내한다.
 *
 * 과제별 단계는 test/ui_driver.js의 조작 순서와 같다.
 * test/guide_driver.js가 45개 과제를 안내대로 끝까지 따라 하고 채점해 단계가 맞는지 확인한다.
 */
(function (G) {
  'use strict';
  const WS = G.WS;
  const { h } = WS.ui;

  /* ------------------------------------------------------------ 화면에서 찾기 */
  const top = () => [...document.querySelectorAll('.dlg')].pop() || null;
  const win = () => document.querySelector('.win:not([hidden])');
  const scope = () => top() || win();
  const txt = el => el.textContent.trim();
  function row(label) { const w = win(); return (w && [...w.querySelectorAll('.trow')].find(x => x.querySelector('.tl').textContent === label)) || null; }
  function lvRow(text, root) {
    const r = root || win();
    return (r && [...r.querySelectorAll('.lv tbody tr')].find(x => x.cells[0] && [text, text + '사용 안 함'].includes(x.cells[0].textContent.trim()))) || null;
  }
  function button(label, root) { const d = root || top(); return (d && [...d.querySelectorAll('button')].find(x => txt(x) === label)) || null; }
  function field(label) { const d = scope(); return d ? d.querySelector('[aria-label="' + label + '"]') : null; }
  function valueOf(el) {
    if (!el) return null;
    if (el.classList.contains('ipbox')) return el.value;
    if (el.tagName === 'SELECT') return el.value;
    return el.value.trim();
  }
  function shown(el) { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }

  /* ------------------------------------------------------------ 단계 만들기 */
  function open(id) {
    const name = WS.tools[id].title;
    const isOpen = () => document.querySelector('.win[data-tool="' + id + '"]');
    return { say: '바탕 화면의 「' + name + '」 누르기', act: '누르기',
      find: () => isOpen() ? [...document.querySelectorAll('.taskbar .tbtn')].find(b => txt(b) === name) || null : document.querySelector('.lnk[data-tool="' + id + '"]'),
      done: () => !!document.querySelector('.win[data-tool="' + id + '"]:not([hidden])') };
  }
  function expand(label) {
    return { say: '「' + label + '」 펼치기', act: '▸ 누르기 또는 두 번 누르기', find: () => row(label),
      done: () => { const r = row(label); return !!r && r.getAttribute('aria-expanded') === 'true'; } };
  }
  function sel(label, why) {
    return { say: '「' + label + '」 선택', act: '누르기', why, find: () => row(label),
      done: () => { const r = row(label); return !!r && r.classList.contains('sel'); } };
  }
  const ctx = (find, name, why) => ({ ev: 'ctx', say: '「' + name + '」 마우스 오른쪽 버튼으로 누르기', act: '마우스 오른쪽 버튼', why, find });
  const dbl = (find, name, why) => ({ ev: 'dbl', say: '「' + name + '」 두 번 누르기', act: '두 번 누르기', why, find });
  const click = (find, name, why) => ({ ev: 'click', say: '「' + name + '」 누르기', act: '누르기', why, find });
  function pick(label, why) {
    return { ev: 'click', say: '메뉴에서 「' + label + '」 고르기', act: '누르기', why,
      find: () => [...document.querySelectorAll('.menu .mi')].find(x => x.querySelector('.ml') && x.querySelector('.ml').textContent === label) || null };
  }
  const press = (label, why) => ({ ev: 'click', say: '「' + label + '」 버튼 누르기', act: '누르기', why, find: () => button(label) });
  const tab = (label, why) => ({ ev: 'click', say: '「' + label + '」 탭 누르기', act: '누르기', why, find: () => button(label) });
  const yes = why => ({ ev: 'click', say: '확인 창의 「예」 누르기', act: '누르기', why,
    find: () => { const d = top(); return d && d.classList.contains('msgdlg') ? button('예', d) : null; } });
  function act(label, why) {
    return { ev: 'click', say: '오른쪽 작업 창의 「' + label + '」 누르기', act: '누르기', why,
      find: () => { const w = win(); return (w && [...w.querySelectorAll('.iis-actions .act')].find(x => txt(x) === label)) || null; } };
  }
  const feat = (key, label, why) => dbl(() => { const w = win(); return w && w.querySelector('.feat[data-feat="' + key + '"]'); }, label, why);
  function set(label, value, why, o) {
    o = o || {};
    const v = String(value);
    const find = o.find || (() => field(label));
    return { say: v === '' ? '「' + label + '」 칸 비우기' : '「' + label + '」: ' + (o.show || v), act: v === '' ? '칸 비우기' : null,
      value: v, show: o.show, why, find, done: () => { const el = find(); return !!el && valueOf(el) === v; } };
  }
  function radio(label, why) {
    const find = () => { const r = scope(); return (r && [...r.querySelectorAll('label.radio')].find(x => txt(x) === label)) || null; };
    return { say: '「' + label + '」 선택', act: '선택', why, find, done: () => { const l = find(); return !!l && l.querySelector('input').checked; } };
  }
  function tick(label, on, why) {
    const find = () => { const r = scope(); return (r && [...r.querySelectorAll('label.check')].find(x => txt(x) === label)) || null; };
    return { say: '「' + label + '」 확인란 ' + (on ? '선택' : '선택 해제'), act: on ? '선택' : '선택 해제', why, find,
      done: () => { const l = find(); return !!l && l.querySelector('input').checked === on; } };
  }
  const gradeStep = () => ({ ev: 'click', say: '위쪽의 「채점」 버튼 누르기', act: '누르기', why: '조건과 설정값을 항목마다 대조합니다.',
    find: () => [...document.querySelectorAll('.topbar .btn')].find(b => txt(b) === '채점') || null });

  /* ------------------------------------------------------------ 유형별 조작(ui_driver.js와 같은 순서) */
  function ipv4(adapter, v, why) {
    why = why || {};
    const out = [open('net'),
      ctx(() => { const w = win(); return w && [...w.querySelectorAll('.adapter')].find(t => t.dataset.name === adapter); }, adapter),
      pick('속성'),
      dbl(() => { const d = top(); return d && d.querySelector('.irow[data-id="v4"]'); }, 'Internet Protocol Version 4 (TCP/IPv4)', '선택한 뒤 「속성」 버튼을 눌러도 열립니다.')];
    if (v.auto) out.push(radio('자동으로 IP 주소 받기'), radio('자동으로 DNS 서버 주소 받기'));
    else out.push(radio('다음 IP 주소 사용', '고르면 DNS도 「다음 DNS 서버 주소 사용」으로 바뀝니다.'),
      set('IP 주소', v.ip, why.ip), set('서브넷 마스크', v.mask, why.mask || '마스크는 자동으로 채워지지 않습니다. 직접 입력합니다.'),
      set('기본 게이트웨이', v.gw || '', why.gw), set('기본 설정 DNS 서버', v.dns1 || ''), set('보조 DNS 서버', v.dns2 || ''));
    out.push(press('확인', 'IPv4 속성 창을 닫습니다.'), press('확인', '연결 속성 창의 「확인」까지 눌러야 저장됩니다.'));
    return out;
  }
  function policy(folder, name, value, suggest, why) {
    const out = [open('sec'), expand('계정 정책'), sel(folder), dbl(() => lvRow(name), name, why)];
    if (typeof value === 'boolean') out.push(radio(value ? '사용' : '사용 안 함'));
    else out.push(set(name, value, null, { find: () => { const d = top(); return d && d.querySelector('.spin-in'); } }));
    out.push(press('확인'));
    if (suggest) out.push(press('확인', '「제안된 값 변경」 창입니다. 관련 정책 값이 함께 바뀝니다.'));
    return out;
  }
  function addIp(value) {
    const list = () => { const d = top(); return d && d.querySelector('.iplist'); };
    return [set('IP 주소', value, null, { find: () => { const l = list(); return l && l.querySelector('.ipbox'); } }),
      { ev: 'click', say: '「추가」 버튼 누르기', act: '누르기', why: '목록에 올라가야 반영됩니다.', find: () => { const l = list(); return l ? button('추가', l) : null; } }];
  }
  function newScope(w, why) {
    why = why || {};
    const out = [open('dhcp'), sel('IPv4', '먼저 선택해야 메뉴의 「새 범위」가 켜집니다.'), ctx(() => row('IPv4'), 'IPv4'), pick('새 범위'), press('다음 >'),
      set('이름', w.name)];
    if (w.desc) out.push(set('설명', w.desc));
    out.push(press('다음 >'), set('시작 IP 주소', w.start), set('끝 IP 주소', w.end), set('길이', w.len, why.len), press('다음 >'));
    for (const x of w.excl || []) out.push(set('제외할 시작 IP 주소', x[0]), set('제외할 끝 IP 주소', x[1] || '', x[1] ? null : '주소 하나만 제외할 때는 끝 주소를 비워 둡니다.'), press('추가', '목록에 올라가야 반영됩니다.'));
    out.push(press('다음 >'), set('일', w.lease[0], why.lease), set('시간', w.lease[1]), set('분', w.lease[2]), press('다음 >'));
    if (!w.now) out.push(radio('아니요, 나중에 옵션을 구성합니다'), press('다음 >'));
    else {
      out.push(radio('예, 지금 옵션을 구성합니다'), press('다음 >'));
      for (const r of w.router || []) out.push(...addIp(r));
      out.push(press('다음 >'), set('부모 도메인', w.domain || ''));
      for (const r of w.dns || []) out.push(...addIp(r));
      out.push(press('다음 >'), press('다음 >', 'WINS 서버는 비워 둡니다.'),
        radio(w.activate ? '예, 지금 범위를 활성화합니다' : '아니요, 나중에 범위를 활성화합니다'), press('다음 >'));
    }
    out.push(press('마침'));
    return out;
  }
  function newZone(name, dyn) {
    return [open('dns'), sel('정방향 조회 영역'), ctx(() => row('정방향 조회 영역'), '정방향 조회 영역'), pick('새 영역'), press('다음 >'),
      radio('주 영역'), press('다음 >'), set('영역 이름', name), press('다음 >'), press('다음 >', '영역 파일 이름은 ' + name + '.dns로 자동으로 채워집니다.'),
      radio(dyn === 'both' ? '보안 및 비보안 동적 업데이트 허용' : '동적 업데이트 허용 안 함'), press('다음 >'), press('마침')];
  }
  const zoneMenu = (zone, item) => [open('dns'), expand('정방향 조회 영역'), sel(zone), ctx(() => row(zone), zone), pick(item)];
  const addHost = (zone, name, ip) => [...zoneMenu(zone, '새 호스트(A 또는 AAAA)'), set('이름', name), set('IP 주소', ip), press('호스트 추가'),
    press('확인', '호스트를 만들었다는 알림입니다.'), press('완료')];
  const addAlias = (zone, name, target) => [...zoneMenu(zone, '새 별칭(CNAME)'), set('별칭 이름', name), set('대상 호스트의 정규화된 도메인 이름(FQDN)', target), press('확인')];
  const soa = (zone, inner) => [...zoneMenu(zone, '속성'), tab('SOA(권한 시작)'), ...inner, press('확인')];
  function secOpt(label, value) {
    const out = [open('sec'), expand('로컬 정책'), sel('보안 옵션'), dbl(() => lvRow(label), label)];
    out.push(typeof value === 'boolean' ? radio(value ? '사용' : '사용 안 함') : set(label, value));
    out.push(press('확인'));
    return out;
  }
  function rightEdit(name, remove, add) {
    const out = [open('sec'), expand('로컬 정책'), sel('사용자 권한 할당'), dbl(() => lvRow(name), name)];
    for (const n of remove || []) {
      out.push(click(() => { const d = top(); return d && [...d.querySelectorAll('.lv tbody tr')].find(x => x.cells[0] && x.cells[0].textContent.trim() === n); }, n), press('제거'));
    }
    for (const n of add || []) out.push(press('사용자 또는 그룹 추가...'), set('선택할 개체 이름', n), press('이름 확인'), press('확인'));
    out.push(press('확인'));
    return out;
  }
  const iisSites = () => [open('iis'), expand('사이트')];
  function addWeb(p) {
    return [...iisSites(), sel('사이트'), ctx(() => row('사이트'), '사이트'), pick('웹 사이트 추가...'),
      set('사이트 이름', p.name), set('실제 경로', p.path), set('IP 주소', p.ip), set('포트', p.port), set('호스트 이름', p.host || ''), press('확인')];
  }
  const siteMgr = (name, kind) => [...iisSites(), ctx(() => row(name), name), pick(kind === 'ftp' ? 'FTP 사이트 관리' : '웹 사이트 관리'), pick('고급 설정...')];
  const WHO = { all: '모든 사용자', anon: '익명 사용자', roles: '지정한 역할 또는 사용자 그룹', users: '지정한 사용자' };
  function addFtp(p) {
    const out = [...iisSites(), sel('사이트'), ctx(() => row('사이트'), '사이트'), pick('FTP 사이트 추가...'),
      set('FTP 사이트 이름', p.name), set('실제 경로', p.path), press('다음'),
      set('IP 주소', p.ip), set('포트', p.port), radio('없음', 'SSL은 사용하지 않습니다.'), press('다음'),
      tick('익명', !!p.anon), tick('기본', !!p.basic), set('액세스 허용 대상', p.who, null, { show: WHO[p.who] })];
    if (p.whoValue) out.push(set('역할 또는 사용자 이름', p.whoValue));
    out.push(tick('읽기', !!p.read), tick('쓰기', !!p.write), press('마침'));
    return out;
  }
  const lusr = () => [open('users'), expand('로컬 사용자 및 그룹')];
  function newUser(p) {
    const out = [...lusr(), sel('사용자'), ctx(() => row('사용자'), '사용자'), pick('새 사용자...'), set('사용자 이름', p.name)];
    if (p.full) out.push(set('전체 이름', p.full));
    if (p.desc) out.push(set('설명', p.desc));
    out.push(set('암호', p.pw), set('암호 확인', p.pw),
      tick('다음 로그온할 때 사용자가 반드시 암호를 변경해야 함', false, '이 확인란을 해제해야 아래 확인란을 선택할 수 있습니다.'));
    if (p.cant) out.push(tick('사용자가 암호를 변경할 수 없음', true));
    if (p.never) out.push(tick('암호 사용 기간 제한 없음', true));
    out.push(press('만들기'), press('닫기'));
    return out;
  }
  const userProps = name => [...lusr(), sel('사용자'), dbl(() => lvRow(name), name)];
  const addGroup = g => [press('추가'), set('선택할 개체 이름', g), press('확인')];
  const listRow = name => click(() => { const d = top(); return d && [...d.querySelectorAll('.lv tbody tr')].find(x => x.cells[0] && x.cells[0].textContent.trim() === name); }, name);
  function svcSet(id, name, start, action, applyFirst, why) {
    const out = [open('svc'), dbl(() => { const w = win(); return w && w.querySelector('.svc-list tr[data-name="' + id + '"]'); }, name, why)];
    if (action === '중지') out.push(press('중지'));
    out.push(set('시작 유형', start));
    if (applyFirst) out.push(press('적용', '「사용 안 함」 상태에서는 「적용」을 눌러야 「시작」 버튼이 켜집니다.'));
    if (action === '시작') out.push(press('시작'));
    out.push(press('확인'));
    return out;
  }
  const centerRow = text => click(() => lvRow(text), text);

  /* ------------------------------------------------------------ 과제별 단계 */
  const GUIDES = {
    'net-1': () => ipv4('로컬 영역 연결', { ip: '172.16.40.66', mask: '255.255.255.192', gw: '172.16.40.65', dns1: '172.16.40.70' }),
    'net-2': () => ipv4('로컬 영역 연결', { ip: '10.24.8.130', mask: '255.255.255.128', gw: '10.24.8.254', dns1: '10.24.1.10', dns2: '10.24.1.11' },
      { mask: '/25는 앞 25비트가 1이므로 255.255.255.128입니다.', gw: '130이 속한 블록 128~255에서 브로드캐스트 .255를 뺀 마지막 사용 가능 주소입니다.' }),
    'net-3': () => ipv4('로컬 영역 연결 2', { ip: '192.168.205.9', mask: '255.255.255.240', gw: '192.168.205.1', dns1: '192.168.205.2' },
      { mask: '/28은 마지막 옥텟이 11110000이므로 255.255.255.240입니다.' }),
    'net-4': () => ipv4('로컬 영역 연결', { auto: true }),
    'net-5': () => ipv4('로컬 영역 연결', { ip: '192.168.150.65', mask: '255.255.255.224', gw: '192.168.150.94', dns1: '192.168.150.2' },
      { ip: '개발 서브넷 .64~.95의 첫 번째 사용 가능 주소입니다.', mask: '30대에는 32개 블록(/27)이 필요하므로 255.255.255.224입니다.', gw: '브로드캐스트 .95를 뺀 마지막 사용 가능 주소입니다.' }),
    'sec-1': () => [...policy('암호 정책', '최소 암호 길이', 8), ...policy('암호 정책', '최근 암호 기억', 5), ...policy('암호 정책', '암호는 복잡성을 만족해야 함', true)],
    'sec-2': () => [...policy('암호 정책', '최대 암호 사용 기간', 60), ...policy('암호 정책', '최소 암호 사용 기간', 3), ...policy('암호 정책', '해독 가능한 암호화를 사용하여 암호 저장', false)],
    'sec-3': () => [...policy('계정 잠금 정책', '계정 잠금 임계값', 5, true, '임계값부터 바꿔야 잠금 기간을 바꿀 수 있습니다.'), ...policy('계정 잠금 정책', '계정 잠금 기간', 15, true)],
    'sec-4': () => [...policy('암호 정책', '최소 암호 길이', 10), ...policy('계정 잠금 정책', '계정 잠금 임계값', 3, true),
      ...policy('계정 잠금 정책', '계정 잠금 기간', 0, false, '0은 관리자가 해제할 때까지 잠근다는 뜻입니다.'), ...policy('계정 잠금 정책', '다음 시간 후 계정 잠금 수를 원래대로 설정', 20)],
    'dhcp-1': () => newScope({ name: 'ROOM-301', desc: '3층 실습실', start: '192.168.30.1', end: '192.168.30.254', len: 24, excl: [['192.168.30.1', '192.168.30.20']], lease: [0, 4, 0] },
      { lease: '임대 기간 기본값은 8일입니다. 일을 0으로 바꿉니다.' }),
    'dhcp-2': () => newScope({ name: 'OFFICE-B', start: '172.20.5.65', end: '172.20.5.126', len: 26, excl: [['172.20.5.65', '172.20.5.70']], lease: [2, 12, 0], now: true,
      router: ['172.20.5.65'], domain: 'office.test', dns: ['172.20.5.66'], activate: true }, { len: '/26이므로 길이는 26, 마스크는 255.255.255.192가 됩니다.' }),
    'dhcp-3': () => newScope({ name: 'WIFI-GUEST', start: '10.77.16.1', end: '10.77.31.254', len: 20, excl: [['10.77.16.1', ''], ['10.77.31.250', '10.77.31.254']], lease: [0, 1, 30] },
      { len: '/20이므로 길이는 20, 마스크는 255.255.240.0이 됩니다.' }),
    'dhcp-4': () => {
      const label = '범위 [192.168.31.1] ROOM-302';
      return [open('dhcp'), sel(label), ctx(() => row(label), label), pick('속성'), set('일', 0), set('시간', 6), set('분', 0), press('확인'),
        expand(label), ctx(() => row('주소 풀'), '주소 풀'), pick('새 제외 범위'),
        set('제외할 시작 IP 주소', '192.168.31.240'), set('제외할 끝 IP 주소', '192.168.31.254'), press('추가', '목록에 올라가야 반영됩니다.'), press('닫기'),
        ctx(() => row(label), label), pick('활성화')];
    },
    'dns-1': () => [...newZone('campus.test', 'none'), ...addHost('campus.test', 'web', '10.30.1.20')],
    'dns-2': () => [...addHost('netlab.test', 'srv01', '192.168.60.31'), ...addAlias('netlab.test', 'www', 'srv01.netlab.test'), ...addAlias('netlab.test', 'ftp', 'srv01.netlab.test')],
    'dns-3': () => soa('office.test', [set('일련 번호', '2026111501'), set('주 서버', 'ns1.office.test'), set('책임자', 'admin.office.test'),
      set('새로 고침 간격 수', '7200', '7200초는 단위 「초」로 그대로 넣습니다.'), set('새로 고침 간격 단위', '초'),
      set('다시 시도 간격 수', '20', '1200초 = 20분입니다.'), set('다시 시도 간격 단위', '분'),
      set('다음 날짜 이후에 만료 수', '7', '604800초 = 7일입니다.'), set('다음 날짜 이후에 만료 단위', '일'),
      set('최소(기본값) TTL 수', '30', '1800초 = 30분입니다.'), set('최소(기본값) TTL 단위', '분'),
      set('이 레코드의 TTL 시', '2', '이 레코드의 TTL은 일:시:분:초 네 칸입니다. 7200초는 0:2:0:0입니다.')]),
    'dns-4': () => [...newZone('branch.test', 'both'), ...addHost('branch.test', 'ns1', '172.31.0.2'),
      ...soa('branch.test', [press('증가', '일련 번호를 1 올립니다.'), set('주 서버', 'ns1.branch.test'), set('다시 시도 간격 수', '5'), set('다시 시도 간격 단위', '분')])],
    'sec-5': () => [...secOpt('대화형 로그온: 로그온을 시도하는 사용자에 대한 메시지 제목', '보안 안내'), ...secOpt('대화형 로그온: 로그온을 시도하는 사용자에 대한 메시지 텍스트', '인가된 사용자만 로그온할 수 있습니다.')],
    'sec-6': () => [...secOpt('계정: Administrator 계정 이름 바꾸기', 'srvadmin'), ...secOpt('계정: Guest 계정 상태', false), ...policy('암호 정책', '최대 암호 사용 기간', 30)],
    'sec-7': () => [...rightEdit('시스템 종료', ['Backup Operators', 'Users']), ...rightEdit('원격 시스템에서 강제 종료', [], ['backup operators'])],
    'sec-8': () => rightEdit('시스템 시간 변경', [], ['shiftop']),
    'sec-9': () => [...rightEdit('로컬 로그온 거부', [], ['Guests']), ...rightEdit('원격 데스크톱 서비스를 통한 로그온 허용', ['Remote Desktop Users'])],
    'dns-5': () => [...newZone('corp.test', 'none'), ...addHost('corp.test', 'mail', '10.40.0.25'),
      ...soa('corp.test', [set('새로 고침 간격 수', '1800'), set('새로 고침 간격 단위', '초'), set('다시 시도 간격 수', '300'), set('다시 시도 간격 단위', '초')])],
    'dns-6': () => [...addHost('sales.test', 'www', '10.41.0.80'), ...addAlias('sales.test', 'portal', 'www.sales.test')],
    'web-1': () => addWeb({ name: 'CAMPUS-WEB', path: 'C:\\inetpub\\campus', ip: '172.16.10.10', port: 8080, host: 'www.campus.test' }),
    'web-2': () => [...addWeb({ name: 'LIB-WEB', path: 'C:\\web\\library', ip: '지정하지 않은 모든 IP', port: 8088 }),
      ...siteMgr('LIB-WEB', 'web'), set('연결 시간 제한(초)', '240'), set('최대 동시 연결', '100'), press('확인'),
      sel('LIB-WEB'), feat('docs', '기본 문서'),
      ...['Default.htm', 'Default.asp', 'index.htm', 'iisstart.htm'].flatMap(d => [centerRow(d), act('제거'), yes()])],
    'web-3': () => [...iisSites(), sel('SHOP-WEB'), feat('auth', '인증'),
      centerRow('익명 인증'), act('사용 안 함'), centerRow('기본 인증'), act('사용'),
      act('기능 보기로 돌아가기'), feat('ipr', 'IP 주소 및 도메인 제한'),
      act('허용 항목 추가...'), set('특정 IPv4 주소', '192.168.70.25'), press('확인'),
      act('기능 설정 편집...'), set('지정되지 않은 클라이언트에 대한 액세스', '거부'), press('확인')],
    'web-4': () => [...iisSites(), sel('HELP-WEB'), feat('errors', '오류 페이지'),
      dbl(() => lvRow('404'), '404'), set('파일 경로', 'C:\\inetpub\\help\\notfound.htm'), press('확인'),
      act('기능 보기로 돌아가기'), feat('smtp', 'SMTP 전자 메일'),
      set('전자 메일 주소', 'webmaster@campus.test'), set('SMTP 서버', 'smtp.campus.test'), act('적용')],
    'web-5': () => [...iisSites(), sel('NEWS-WEB'), feat('log', '로깅'),
      set('형식', 'IIS'), act('적용'),
      act('기능 보기로 돌아가기'), feat('errors', '오류 페이지'),
      dbl(() => lvRow('403'), '403'), radio('이 사이트에서 URL 실행'), set('이 사이트에서 실행할 URL', '/errors/denied.aspx'), press('확인'),
      act('기능 보기로 돌아가기'), feat('ipr', 'IP 주소 및 도메인 제한'),
      act('거부 항목 추가...'), radio('IPv4 주소 범위'), set('IPv4 주소 범위', '172.30.9.0'), set('마스크 또는 접두사', '25'), press('확인')],
    'ftp-1': () => addFtp({ name: 'CAMPUS-FTP', path: 'C:\\inetpub\\ftproot\\campus', ip: '172.16.10.10', port: 21, anon: true, basic: true, who: 'all', read: true }),
    'ftp-2': () => [...addFtp({ name: 'DATA-FTP', path: 'C:\\ftp\\data', ip: '지정하지 않은 모든 IP', port: 2100, basic: true, who: 'roles', whoValue: 'Users', read: true, write: true }),
      ...siteMgr('DATA-FTP', 'ftp'), set('최대 연결 수', '20'), set('이름을 바꿀 때 덮어쓰기 허용', 'True'), press('확인')],
    'ftp-3': () => [...iisSites(), sel('PUB-FTP'), feat('fdir', 'FTP 디렉터리 검색'),
      radio('UNIX'), tick('4자리 연도', true),
      click(() => row('PUB-FTP'), 'PUB-FTP', '사이트를 다시 누르면 저장할지 묻는 창이 뜹니다.'), yes(),
      feat('ffw', 'FTP 방화벽 지원'), set('방화벽의 외부 IP 주소', '203.0.113.50'),
      click(() => row('PUB-FTP'), 'PUB-FTP', '사이트를 다시 누르면 저장할지 묻는 창이 뜹니다.'), yes()],
    'ftp-4': () => [...iisSites(), sel('ARCHIVE-FTP'), feat('fmsg', 'FTP 메시지'),
      set('배너', 'ARCHIVE FTP 서버'), set('최대 연결 수', '최대 연결 수에 도달했습니다.'), act('적용'),
      ...siteMgr('ARCHIVE-FTP', 'ftp'), set('컨트롤 채널 시간 제한', '300'), set('업로드하는 동안 파일 읽기 허용', 'True'), press('확인')],
    'user-1': () => newUser({ name: 'student01', full: '김하늘', desc: '실습 계정', pw: 'Lab#2026a', cant: true, never: true }),
    'user-2': () => [...newUser({ name: 'printadm', pw: 'Prt!2026b' }),
      ...userProps('printadm'), tab('소속 그룹'), ...addGroup('Print Operators'), press('확인')],
    'user-3': () => [...userProps('operator1'), tab('세션'), set('연결 끊긴 세션 끝내기', '5분'), set('유휴 세션 제한', '30분'),
      tab('원격 제어'), tick('원격 제어 가능', false), press('확인')],
    'user-4': () => [...userProps('netadm'), tick('계정 사용 안 함', false),
      tab('전화 접속 로그인'), radio('액세스 허용'),
      tab('소속 그룹'), press('추가'), press('고급'), press('지금 찾기'), listRow('Power Users'), press('확인'), press('확인'), press('확인')],
    'user-5': () => [...lusr(), sel('그룹'), ctx(() => row('그룹'), '그룹'), pick('새 그룹...'),
      set('그룹 이름', 'LabStaff'), set('설명', '실습실 관리 담당'),
      press('추가'), set('선택할 개체 이름', 'student01; student02', '여러 이름은 세미콜론(;)으로 구분합니다.'), press('확인'),
      press('만들기'), press('닫기')],
    'user-6': () => [...newUser({ name: 'kiosk01', pw: 'Kio#2026f' }),
      ...userProps('kiosk01'), tab('개인용 가상 데스크톱'), set('컴퓨터 이름', 'vd-lobby.campus.test'),
      tab('세션'), set('활성 세션 제한', '10분'), set('유휴 세션 제한', '10분'), radio('세션 끝내기'),
      tab('소속 그룹'), ...addGroup('IIS_IUSRS'), listRow('Users'), press('제거'), press('확인')],
    'svc-1': () => svcSet('iphlpsvc', 'IP Helper', '사용 안 함', '중지', false, 'IPv6 전환 기술(6to4·Teredo) 서비스는 IP Helper입니다.'),
    'svc-2': () => svcSet('vmicheartbeat', 'Hyper-V 하트비트 서비스', '자동', '시작', false, '하트비트를 보고하는 서비스는 Hyper-V 하트비트 서비스입니다.'),
    'svc-3': () => svcSet('WpnService', 'Windows 푸시 알림 시스템 서비스', '사용 안 함', '중지', false, 'WNS 연결을 처리하는 서비스는 Windows 푸시 알림 시스템 서비스입니다.'),
    'svc-4': () => svcSet('pla', 'Performance Logs & Alerts', '자동', '시작', false, '성능 데이터를 수집하는 서비스는 Performance Logs & Alerts입니다.'),
    'svc-5': () => svcSet('RemoteAccess', 'Routing and Remote Access', '자동', '시작', true, '라우팅 서비스는 Routing and Remote Access입니다.'),
    'svc-6': () => svcSet('w3logsvc', 'W3C Logging Service', '자동', '시작', true, 'IIS의 W3C 사용자 지정 로깅을 처리하는 서비스는 W3C Logging Service입니다.'),
  };
  const has = id => typeof GUIDES[id] === 'function';
  const build = id => has(id) ? [...GUIDES[id](), gradeStep()] : null;

  /* ------------------------------------------------------------ 안내 진행 */
  const RESYNC_MS = 1500;
  let C = null;   // {task, steps, i, armed, box, hooks, ring, tip, missSince, scrolled, finished, note}

  function cur() { return C && !C.finished ? C.steps[C.i] : null; }
  function resolve(s) { try { const el = s && s.find(); return el && el.isConnected ? el : null; } catch (e) { return null; } }
  function isDone(s) { try { return !!(s.done && s.done()); } catch (e) { return false; } }

  function attach(task, box, hooks) {
    detach();
    const steps = build(task.id);
    if (!steps) return false;
    C = { task, steps, i: 0, armed: false, box, hooks: hooks || {}, missSince: 0, scrolled: -1, finished: false, note: '' };
    C.ring = h('div', { class: 'gd-ring', 'aria-hidden': 'true' });
    C.tip = h('div', { class: 'gd-tip', 'aria-hidden': 'true' });
    document.body.append(C.ring, C.tip);
    for (const [t, f] of LISTEN) addEventListener(t, f, true);
    C.iv = setInterval(tickNow, 120);
    C.raf = requestAnimationFrame(frame);
    tickNow(true);
    return true;
  }
  function detach() {
    if (!C) return;
    clearInterval(C.iv); cancelAnimationFrame(C.raf);
    C.ring.remove(); C.tip.remove();
    for (const [t, f] of LISTEN) removeEventListener(t, f, true);
    C = null;
  }

  function onDown(e) {
    const s = cur();
    if (!s || s.ev !== 'click' || (e.button !== undefined && e.button !== 0)) return;
    const el = resolve(s);
    if (el && el.contains(e.target)) C.armed = true;
  }
  function onClick(e) {
    const s = cur();
    if (!s || s.ev !== 'click') return;
    const el = resolve(s);
    if (C.armed || (el && el.contains(e.target))) complete();
  }
  function onDbl(e) { const s = cur(); if (!s || s.ev !== 'dbl') return; const el = resolve(s); if (el && el.contains(e.target)) complete(); }
  function onCtx(e) { const s = cur(); if (!s || s.ev !== 'ctx') return; const el = resolve(s); if (el && el.contains(e.target)) complete(); }
  const LISTEN = [['pointerdown', onDown], ['mousedown', onDown], ['click', onClick], ['dblclick', onDbl], ['contextmenu', onCtx]];

  function complete() {
    C.i++; C.armed = false; C.missSince = 0; C.note = '';
    if (C.i >= C.steps.length) finish(); else render();
  }
  function finish() {
    C.finished = true;
    C.ring.hidden = C.tip.hidden = true;
    const pass = C.hooks.onFinish ? C.hooks.onFinish() : null;
    render(pass);
  }
  /* 상태 단계는 이미 맞으면 넘기고, 안내한 곳이 사라졌으면 화면에 보이는 앞 단계로 되돌린다 */
  function tickNow(force) {
    if (!C || C.finished) return;
    let moved = !!force;
    while (C.i < C.steps.length && C.steps[C.i].done && isDone(C.steps[C.i])) { C.i++; C.armed = false; moved = true; }
    if (C.i >= C.steps.length) { finish(); return; }
    const el = resolve(C.steps[C.i]);
    if (shown(el)) {
      C.missSince = 0;
      if (C.scrolled !== C.i) { C.scrolled = C.i; el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    } else if (C.steps[C.i].ev === 'dbl' && C.steps[C.i + 1] && shown(resolve(C.steps[C.i + 1]))) {
      C.i++; C.armed = false; C.missSince = 0; moved = true;      // 두 번 누르기 대신 「속성」 버튼이나 Enter로 열었을 때
    } else if (!C.missSince) C.missSince = Date.now();
    else if (Date.now() - C.missSince > RESYNC_MS) {
      let k = C.i - 1;
      while (k > 0 && !shown(resolve(C.steps[k]))) k--;
      C.i = Math.max(0, k); C.armed = false; C.missSince = 0; C.scrolled = -1;
      C.note = '안내한 곳이 화면에서 사라져 화면에 보이는 단계로 되돌렸습니다.';
      moved = true;
    }
    if (moved) render();
  }
  function frame() {
    if (!C) return;
    C.raf = requestAnimationFrame(frame);
    const s = cur();
    const el = s && resolve(s);
    if (!shown(el)) { C.ring.hidden = C.tip.hidden = true; return; }
    const r = el.getBoundingClientRect();
    const pad = 4;
    Object.assign(C.ring.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
    C.ring.hidden = false;
    C.tip.hidden = false;
    const tw = C.tip.offsetWidth, th = C.tip.offsetHeight;
    let y = r.bottom + 10;
    if (y + th > innerHeight - 8) y = Math.max(8, r.top - th - 10);
    const x = Math.min(Math.max(8, r.left), innerWidth - tw - 8);
    C.tip.style.left = x + 'px'; C.tip.style.top = y + 'px';
  }
  function tipFor(s) {
    const el = resolve(s);
    const isSel = el && el.tagName === 'SELECT';
    const verb = s.value != null ? (s.value === '' ? '칸 비우기' : isSel ? '목록에서 고르기' : '입력') : s.act;
    return h('div', {}, h('b', { class: 'gd-verb' }, (C.i + 1) + '. ' + s.say), s.value != null ? h('span', { class: 'gd-act' }, verb) : null,
      s.value ? h('span', { class: 'gd-val' }, s.show || s.value) : null);
  }

  function render(pass) {
    if (!C) return;
    const box = C.box, n = C.steps.length;
    box.innerHTML = '';
    box.appendChild(h('h2', { class: 'tag green' }, '따라 하기'));
    if (C.finished) {
      box.append(
        h('p', { class: 'gd-now done' }, pass ? '따라 하기를 마쳤습니다. 모든 항목이 통과했습니다.' : '따라 하기를 마쳤습니다. 채점 결과에서 「확인 필요」 줄을 고칩니다.'),
        h('p', {}, '이제 안내 없이 같은 과제를 처음부터 다시 풀어 봅니다. 혼자 풀어 통과하면 이 유형은 끝입니다.'),
        h('div', { class: 'tact left' },
          h('button', { type: 'button', class: 'btn primary', onclick: () => C && C.hooks.onAlone && C.hooks.onAlone() }, '안내 없이 다시 하기'),
          h('button', { type: 'button', class: 'btn', onclick: () => C && C.hooks.onRestart && C.hooks.onRestart() }, '한 번 더 따라 하기')));
      return;
    }
    const s = C.steps[C.i];
    C.tip.innerHTML = ''; C.tip.appendChild(tipFor(s));
    box.append(...[
      h('div', { class: 'gd-head' }, h('b', {}, '단계 ' + (C.i + 1) + ' / ' + n), h('progress', { value: C.i, max: n, 'aria-label': '따라 하기 진행' })),
      h('p', { class: 'gd-now', 'aria-live': 'polite' }, s.say),
      s.value ? h('p', { class: 'gd-valline' }, s.value === '' ? '(빈 칸)' : h('span', { class: 'gd-val' }, s.show || s.value)) : null,
      s.why ? h('p', { class: 'gd-why' }, s.why) : null,
      C.note ? h('p', { class: 'gd-note' }, C.note) : null,
      h('p', { class: 'gd-help' }, '주황 테두리를 친 곳을 그대로 누르거나 입력하면 다음 단계로 넘어갑니다.')].filter(Boolean));
    const list = h('ol', { class: 'gd-list' }, C.steps.map((x, k) => h('li', { class: k < C.i ? 'done' : k === C.i ? 'now' : '' }, x.say)));
    box.appendChild(list);
    box.appendChild(h('div', { class: 'tact left' },
      h('button', { type: 'button', class: 'btn', onclick: () => C && C.hooks.onRestart && C.hooks.onRestart() }, '처음부터 따라 하기'),
      h('button', { type: 'button', class: 'btn', onclick: () => C && C.hooks.onOff && C.hooks.onOff() }, '안내 끄기')));
    const now = list.children[C.i];
    if (now) requestAnimationFrame(() => { const lb = list.getBoundingClientRect(), nb = now.getBoundingClientRect(); if (nb.top < lb.top || nb.bottom > lb.bottom) list.scrollTop += nb.top - lb.top - 40; });
  }

  WS.guide = { has, build, attach, detach, poke: () => tickNow(), active: () => !!C, current: () => C && { i: C.i, n: C.steps.length, finished: C.finished, step: cur(), el: resolve(cur()) } };
})(window);

/* 부모님 돌봄·동행 신청 화면 (기본 /care/ 에서만 불러옵니다) */
function contactButtons(pos){
  var kakao='<a class="btn k" href="'+KAKAO+'" target="_blank" rel="noopener">💬 카카오톡 채널 상담</a>';
  var phone='<a class="btn p" href="tel:'+digits(PHONE)+'">📞 전화 문의<small>'+PHONE+'</small></a>';
  if(pos==='top') return '<div class="contact one">'+kakao+'</div>';
  return '<div class="contact">'+phone+kakao+'</div>';
}
function traitsText(f){
  var list = (f.traits||[]).slice();
  var memo = String(f.traitMemo||'').trim();
  var t = list.join(', ');
  if(memo) t = t ? (t+' / '+memo) : memo;
  return t;
}

var PERIODS = ['1일','2일 연속','3일 이상','상주 희망'];
function periodValue(f){ return (f && f.period) ? f.period : '1일'; }
function periodTag(p){ return (p && p !== '1일') ? p : ''; }
var HELPS = ['머리감기·간단 씻기 도움 (링거·초등 저학년 등)','식사·간식 챙기기','복약·체온 체크','학원 숙제·말동무','필요 준비물 사 오기 (간호사실 말씀 후)'];
function helpsText(f){
  var list = (f.helps||[]).slice();
  return list.length ? ('아이가 원하는 도움: '+list.join(', ')) : '';
}

var FULLDAY_SVC = '8시간 종일 돌봄';
var FULLDAY_TIMES = ['07:00~15:00','08:00~16:00','09:00~17:00'];
var FULLDAY_PRICE = ' — 150,000원';
function isFullDay(s){ return String(s||'').indexOf(FULLDAY_SVC) === 0; }
function addHours(hhmm, h){
  var p = String(hhmm||'').split(':');
  if(p.length < 2 || p[0]==='' || p[1]==='') return '';
  var m = parseInt(p[0],10)*60 + parseInt(p[1],10) + h*60;
  m = ((m % 1440) + 1440) % 1440;
  var hh = Math.floor(m/60), mm = m%60;
  return (hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm;
}
function svcRange(f){
  if(f.svcTime === 'custom') return f.svcStart ? (f.svcStart + '~' + addHours(f.svcStart, 8)) : '';
  return f.svcTime || '';
}
function serviceText(f){
  var s = f.service || '';
  if(!isFullDay(s)) return s;
  var r = svcRange(f);
  if(!r) return s;
  return FULLDAY_SVC + ' (' + r + ')' + FULLDAY_PRICE;
}

function renderTab1(){
  var f = S.form;
  var h = '<div class="wrap">';
  h+='<div class="hero">'
    +'<h1>아이 입원·외래, 믿고 맡기세요</h1>'
    +'<p>창원 초·중·고 입원 돌봄 · 하교 후 외래 병원동행</p>'
    +'<div class="badge"><span class="dot">✓</span><span><b>맞벌이·한부모·조손가정 아이 입원 시 낮 시간 돌봄</b></span></div>'
    +'<div class="badge"><span class="dot">✓</span><span><b>초·중·고 학생만 (만 7~19세)</b> 입원 낮 돌봄 · 입·퇴원 동행 · 외래 동행</span></div>'
    +'<div class="badge"><span class="dot">!</span><span><b>최소 3일 전 신청 권장</b> (당일·임박 시 연결이 어려울 수 있습니다)</span></div>'
    +'<div class="badge"><span class="dot">⏱</span><span><b>종료 시각 인계 원칙</b> (<b>시간 초과 시 30분당 10,000원</b> · 고등학생 등 자립 가능 시 <b>보호자 교대 생략 가능</b>)</span></div>'
    +'</div>';
  h+=contactButtons('top');

  /* 1. 서비스 */
  h+='<div class="card"><h3>1. 서비스·요금 선택 <span class="badge2 b-match">필수</span></h3>'
    +'<div class="sub">필요한 서비스를 하나 골라 주세요.</div><div class="svc" data-grp="service">';
  SERVICES.forEach(function(s){
    h+='<button type="button" data-v="'+esc(s.v)+'" class="'+(f.service===s.v?'on':'')+'">'
      +'<span class="txt">'+esc(s.name)+'<small>'+esc(s.sub)+'</small></span>'
      +(s.price?'<span class="price">'+esc(s.price)+'</span>':'<span class="price">문의</span>')
      +'</button>';
  });
  h+='</div>';
  if(isFullDay(f.service)){
    h+='<div class="svctime"><div class="stlab">8시간 시간대 선택 <span class="req">*</span></div><div class="chips" data-grp="svcTime">';
    FULLDAY_TIMES.forEach(function(t){
      h+='<button type="button" data-v="'+t+'" class="'+(f.svcTime===t?'on':'')+'">'+t.replace('~',' ~ ')+'</button>';
    });
    h+='<button type="button" data-v="custom" class="'+(f.svcTime==='custom'?'on':'')+'">직접 입력</button></div>';
    if(f.svcTime==='custom'){
      var end=addHours(f.svcStart||'',8);
      h+='<div class="stcustom"><input type="time" id="fSvcStart" value="'+esc(f.svcStart||'')+'" aria-label="시작 시간">'
        +'<span class="stend">'+(end?('~ '+end+' (8시간)'):'시작 시간을 고르면 8시간 뒤 종료')+'</span></div>';
    }
    h+='<div class="note" style="margin-top:6px"><b>8시간 기준</b>으로 접수됩니다. 직접 입력은 시작 시간만 고르면 8시간 뒤 종료로 계산합니다.</div></div>';
  }
  h+='<div class="note">2일·3일 이상 연속 돌봄이나 상주 돌봄도 신청서에서 바로 선택하실 수 있으며, 배정 확정 후 문자로 안내해 드립니다.<br>'
    +'<b>4시간 단시간·병원동행</b>은 오전·오후·하교 후 외래 집중 동행 기준이며, 4시간을 넘으면 <b>시간 초과 시 30분당 10,000원</b>입니다. 진료비·교통비는 별도 실비로 정산합니다.</div></div>';

  /* 2. 만날 장소 (병원보다 먼저) */
  h+='<div class="card"><h3>2. 만날 장소 <span class="badge2 b-match">필수</span></h3>'
    +'<div class="sub">선생님과 <b>엇갈리지 않게</b> 구체적으로 적어 주세요.</div>'
    +'<div class="field"><label>만날 장소 <span class="req">*</span></label>'
    +'<input type="text" id="fPlace" value="'+esc(f.place||'')+'" placeholder="예) ○○초교 정문 / 병원 1층 로비">'
    +'<div class="note" style="margin-top:6px">학교는 <b>정문·후문·돌봄교실</b> 중 어디인지, 병원은 <b>건물·층·호실</b>까지 적어 주세요.</div></div>'
    +'<div class="field"><label>출발 지역 (동·구) <span class="req">*</span></label>'
    +'<input type="text" id="fFrom" value="'+esc(f.from||'')+'" placeholder="예) 상남동·용호동"></div>'
    +'</div>';

  /* 3. 병원 · 외래 예약 */
  h+='<div class="card"><h3>3. 병원 · 외래 예약 <span class="badge2 b-match">필수</span></h3>'
    +'<div class="field"><label>방문 병원명 <span class="req">*</span></label>'
    +'<input type="text" id="fHospital" value="'+esc(f.hospital||'')+'" placeholder="예) ○○병원"></div>'
    +'<div class="field"><label>층수 · 호실 / 진료과</label>'
    +'<input type="text" id="fHospRoom" value="'+esc(f.hospRoom||'')+'" placeholder="예) 3층 소아청소년과"></div>'
    +'<div class="field"><label>외래 예약 여부 <span class="req">*</span></label><div class="chips" data-grp="outpatient">';
  OUTPATIENTS.forEach(function(o){ h+='<button type="button" data-v="'+esc(o)+'" class="'+(f.outpatient===o?'on':'')+'">'+esc(o)+'</button>'; });
  h+='</div></div>'
    +'<div class="two">'
    +'<div class="field"><label>예약 시간 (선택)</label><input type="time" id="fOpTime" value="'+esc(f.opTime||'')+'"></div>'
    +'</div>'
    +'<div class="field"><label>진료과 · 담당의 (선택)</label><input type="text" id="fDept" value="'+esc(f.dept||'')+'" placeholder="예) 소아청소년과 · 김○○ 원장님"></div>'
    +'<div class="two">'
    +'<div class="field"><label>희망 날짜 <span class="req">*</span></label><input type="date" id="fDate" value="'+esc(f.date||'')+'"></div>'
    +'<div class="field"><label>만날 시간 <span class="req">*</span></label><input type="time" id="fTime" value="'+esc(f.time||'09:00')+'"></div>'
    +'</div>'
    +'<div class="field"><label>이용 기간 <span style="color:var(--muted);font-weight:700">— 선택</span></label><div class="chips" data-grp="period">';
  PERIODS.forEach(function(p){
    h+='<button type="button" data-v="'+esc(p)+'" class="'+(periodValue(f)===p?'on':'')+'">'+esc(p)+'</button>';
  });
  h+='</div></div>'
    +'<div class="note">예: 12/20 오전 09:00 처럼 접수됩니다. 여러 날 이용은 위 <b>이용 기간</b>에서 골라 주세요.</div></div>';

  /* 4. 이동 방법 */
  h+='<div class="card"><h3>4. 이동 방법 <span class="badge2 b-match">필수</span></h3>'
    +'<div class="chips" data-grp="transport">';
  TRANSPORTS.forEach(function(t){ h+='<button type="button" data-v="'+esc(t)+'" class="'+(f.transport===t?'on':'')+'">'+esc(t)+'</button>'; });
  h+='</div><div class="note">※ 유상운송 금지법에 따라 <b>선생님 자차 탑승은 불가</b>합니다. 택시는 <b>부모님이 호출</b>하시거나 <b>자녀 카드로 결제</b>합니다(추가 요금은 없습니다).</div></div>';

  /* 5. 아이 · 보호자 */
  h+='<div class="card"><h3>5. 아이 · 보호자 정보</h3>'
    +'<div class="field"><label>아이 학년·성별 및 특이사항 <span class="req">*</span></label>'
    +'<textarea id="fChild" placeholder="예) 초4 여아, 독감 입원 · 해열제는 맥시부펜만 복용 · 퇴원 시 약 처방 희망">'+esc(f.child||'')+'</textarea>'
    +'<div class="note">음식·약·주의사항을 함께 적어 주시면 담당 선생님께 그대로 전달됩니다.</div></div>'
    +'<div class="field"><label>아이 키·몸무게 <span style="color:var(--muted);font-weight:700">— 선택</span></label>'
    +'<input type="text" id="fChildBody" value="'+esc(f.childBody||'')+'" placeholder="예) 약 155cm / 45kg · 부축 시 참고용">'
    +'<div class="note">부축·휠체어 이동 보조나 안아 옮길 때 참고합니다. 모르시면 비워 두셔도 됩니다.</div></div>'
    +'<div class="field"><label>아이 핸드폰 번호</label>'
    +'<input type="tel" id="fChildTel" value="'+esc(f.childTel||'')+'" placeholder="010-0000-0000">'
    +'<div class="note" style="margin-top:6px">학교·병원에서 아이와 바로 연락하고 인계할 때 씁니다. 없으면 비워 두셔도 됩니다.</div></div>'
    +'<div class="field"><label>아이 성향 (복수 선택)</label><div class="chips" data-grp="traits">';
  TRAITS.forEach(function(t){ h+='<button type="button" data-v="'+esc(t)+'" class="'+((f.traits||[]).indexOf(t)>=0?'on':'')+'">'+esc(t)+'</button>'; });
  h+='</div></div>'
    +'<div class="field"><label>성향 메모 (선택)</label>'
    +'<input type="text" id="fTraitMemo" value="'+esc(f.traitMemo||'')+'" placeholder="예) 처음 30분은 조용해요"></div>'
    +'<div class="field"><label>아이가 원하는 도움 <span style="color:var(--muted);font-weight:700">(복수 선택 · 선택)</span></label><div class="chips" data-grp="helps">';
  HELPS.forEach(function(x){ h+='<button type="button" data-v="'+esc(x)+'" class="'+((f.helps||[]).indexOf(x)>=0?'on':'')+'">'+esc(x)+'</button>'; });
  h+='</div></div>'
    +'<div class="two">'
    +'<div class="field"><label>보호자 성함 <span class="req">*</span></label><input type="text" id="fGuardian" value="'+esc(f.guardian||'')+'" placeholder="예) 김서연"></div>'
    +'<div class="field"><label>연락처 <span class="req">*</span></label><input type="tel" id="fTel" value="'+esc(f.tel||'')+'" placeholder="010-0000-0000"></div>'
    +'</div>'
    +'<div class="field"><label>원하시는 선생님 유형 <span style="color:var(--muted);font-weight:700">— 선택</span></label><div class="typepicks" data-grp="ttype">';
  TEACHER_TYPES.forEach(function(x){
    h+='<button type="button" data-v="'+esc(x.v)+'" class="'+(f.teacherType===x.v?'on':'')+'">'
      +'<b>'+esc(x.v)+'</b><small>'+esc(x.s)+'</small></button>';
  });
  h+='</div>'
    +'<div class="note">상해·수술처럼 집중 케어가 필요하면 <b>경력 선생님</b>, 일반 입원·외래·소통 위주면 <b>전공 대학생</b>, 빨리 배정받고 싶으면 <b>유형 무관</b>을 골라 주세요.</div></div>'
    +'<div class="field"><label>원하시는 선생님 조건 (선택)</label>'
    +'<textarea id="fCondition" rows="2" placeholder="예) 아이 말동무·보드게임·입원 중 학원 숙제 봐줄 수 있는 20~30대 선생님 희망">'+esc(f.condition||'')+'</textarea></div>'
    +'<div class="field"><label>어떻게 알게 되셨나요? (선택)</label><select id="fSource"><option value="">선택 안 함</option>';
  SOURCES.forEach(function(s){ h+='<option value="'+esc(s)+'"'+(f.source===s?' selected':'')+'>'+esc(s)+'</option>'; });
  h+='</select></div>'
    +'<label class="check"><input type="checkbox" id="fReview"'+(f.review?' checked':'')+'>'
    +'<span>[선택] 돌봄 후 <b>리뷰·사진 후기</b>(얼굴 모자이크)를 남겨 주시면 <b>3,000원 할인</b> 안내를 보내드립니다.</span></label>'
    +'<label class="check"><input type="checkbox" id="fInsurance"'+(f.insurance?' checked':'')+'>'
    +'<span>[선택] <b>보험 청구 서류</b> 발급 안내를 받겠습니다.</span></label>'
    +'<div class="field" style="margin-top:12px"><label>현금영수증 발급 번호 <span style="color:var(--muted);font-weight:700">— 선택 · 휴대폰 또는 사업자번호</span></label>'
    +'<input type="tel" id="fCash" inputmode="numeric" value="'+esc(f.cash||'')+'" placeholder="예) 010-0000-1234">'
    +'<div class="note">10만 원 이상 계좌이체 시 발급용입니다. 미입력 시 자진발급 처리됩니다.</div></div>'
    +'<div class="field" style="margin-top:12px"><label>간병인 사용일당(지원) 특약 유무 <span class="req">*</span></label><div class="chips" data-grp="allowance">';
  ALLOWANCES.forEach(function(a){ h+='<button type="button" data-v="'+esc(a)+'" class="'+(f.allowance===a?'on':'')+'">'+esc(a)+'</button>'; });
  h+='</div><div class="note">보험에 <b>간병인 사용일당·지원 특약</b>이 있는지 골라 주세요. 잘 모르시면 ‘잘 모름’을 골라 주세요.</div></div>'
    +'<label class="check"><input type="checkbox" id="fFamilyCare"'+(f.familyCare?' checked':'')+'>'
    +'<span><b>가족간병도 포함되는 특약인가요?</b><br>(가족간병 서류도 함께 필요하면 체크해 주세요 — 위 특약에 가족간병이 포함되는 경우)</span></label>'
    +'<div class="field"><label>의사 회진 때 여쭐 질문 (선택)</label>'
    +'<textarea id="fRoundQ" placeholder="예) 퇴원은 언제쯤 가능할까요?">'+esc(f.roundQ||'')+'</textarea>'
    +'<div class="note">적어 주시면 담당 선생님이 회진 때 그대로 여쭤보고, 답을 기록해 확인 화면에 올려 드립니다.</div></div>'
    +'</div>';

  /* 6. 약관 — 소제목 3개 카드 */
  h+='<div class="card"><h3>6. 꼭 확인해 주세요</h3>'
    +'<div class="sub">꼭 지켜야 할 조건만 3가지로 정리했어요.</div>'
    +'<div class="n6">'

    +'<div class="nb t"><div class="nh"><span class="ic">⏰</span>시간 · 교대 · 취소</div><ul>'
    +'<li><i class="dt"></i><div class="tx"><b>종료 시각 인계</b>가 원칙입니다. 늦어지면 <em>시간 초과 시 30분당 10,000원</em>이 추가됩니다.'
    +'<span class="sm">고등학생 등 자립 가능한 경우 교대 생략 가능</span></div></li>'
    +'<li><i class="dt"></i><div class="tx"><b>조기 종료</b>해도 최초 신청하신 시간 기준으로 정산합니다.</div></li>'
    +'<li><i class="dt"></i><div class="tx"><b>취소·환불</b> — 보호자 사정 취소 시 전날 <em>20,000원</em> · 당일 취소 <em>50%</em> · 선생님 출발 후 취소 및 무단 노쇼는 전액(<em>100%</em>) 환불 불가입니다.'
    +'<span class="sm">조기 퇴원·일정 변경은 미리 상의 후 정산</span></div></li>'
    +'</ul></div>'

    +'<div class="nb b"><div class="nh"><span class="ic">🏥</span>병원 · 이동 · 결제</div><ul>'
    +'<li><i class="dt"></i><div class="tx"><b>입원 병동 교대 상주 가능 여부</b>를 미리 확인하시고, <b>교대 전</b> 간호사실에 말씀 후 <b>보호자 출입증</b>을 인계해 주세요.</div></li>'
    +'<li><i class="dt"></i><div class="tx"><b>중요한 진료·동의·회진 사항</b>은 담당 선생님이 간호사실에 <b>보호자님 직통 연락</b>을 전달해 드립니다.</div></li>'
    +'<li><i class="dt"></i><div class="tx"><b>외래 진료비·약제비</b>는 환자 카드 소지 또는 보호자 계좌이체로 진행됩니다.</div></li>'
    +'<li><i class="dt"></i><div class="tx"><b>선생님 자차 이동은 불가</b>합니다. 도보 · 버스 · 택시(선생님 자차 불가)만 이용합니다.</div></li>'
    +'<li><i class="dt"></i><div class="tx"><b>외부 음식 희망 시</b> 식사 3시간 전까지 간호사실에 <b>병원식 취소 요청</b>을 해 주세요.</div></li>'
    +'</ul></div>'

    +'<div class="nb g"><div class="nh"><span class="ic">📋</span>보험 · 기록 · 정보</div><ul>'
    +'<li><i class="dt"></i><div class="tx"><b>퇴원일 등 8시간 미만인 날</b>은 보험사별로 <b>지급에서 빠질 수 있으니</b> 미리 확인해 주세요.</div></li>'
    +'<li><i class="dt"></i><div class="tx">선생님은 <b>의료인이 아닙니다.</b> 진단·투약·대리서명은 못 하고, 회진 내용은 <b>사실 그대로 메모</b>해 전달합니다.</div></li>'
    +'<li><i class="dt"></i><div class="tx"><b>시작·종료 시 도착 인증 사진과 시간</b>이 실시간으로 전달됩니다.</div></li>'
    +'<li><i class="dt"></i><div class="tx">돌봄을 위해 담당 선생님께 <b>보호자 연락처·병원·일정·만날 장소·아이 정보</b>가 제공됩니다.</div></li>'
    +'</ul></div>'

    +'</div>'
    +'<div class="quote" style="margin-top:9px">선생님 배정 확정 후 <b>사전 입금</b> · <b>부적절한 언행·근무 태만 시 즉시 교체 가능</b></div>'
    +'<label class="check req"><input type="checkbox" id="fAgree"'+(f.agree?' checked':'')+'>'
    +'<span><b>(필수)</b> 위 내용을 확인했고, 개인정보 수집·이용 및 담당 선생님 제3자 제공에 동의합니다.</span></label>'
    +'<div class="field sigfield"><label>전자서명 <span class="req">*</span></label>'
    +'<canvas id="sigPad" class="sigpad" width="640" height="230"></canvas>'
    +'<div class="signbar"><span id="sigHint">손가락(또는 마우스)으로 서명해 주세요</span>'
    +'<button type="button" class="btn line sm" id="sigClear">지우기</button></div>'
    +'<div class="note">서명은 신청 확인용으로만 저장됩니다.</div></div>'
    +'</div>';

  h+='<button class="btn p full" id="fSubmit">신청서 보내기</button>'
    +'<div class="note" style="text-align:center;margin-bottom:10px">접수 후 담당 선생님과 일정을 문자로 안내드립니다.</div>';
  h+=contactButtons('bottom');
  h+='</div>';
  $('app').innerHTML = h;
  bindTab1();
}

function bindTab1(){
  var f = S.form;
  Array.prototype.forEach.call(document.querySelectorAll('.svc button'), function(b){
    b.addEventListener('click', function(){
      var v=b.getAttribute('data-v');
      if(f.service!==v){ f.svcTime=''; f.svcStart=''; }
      f.service=v;
      var m=/\((\d{2}:\d{2})~\d{2}:\d{2}\)/.exec(f.service);
      if(m) f.time=m[1];
      renderTab1();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-grp="svcTime"] button'), function(b){
    b.addEventListener('click', function(){
      var v=b.getAttribute('data-v');
      f.svcTime=v;
      if(v==='custom'){ renderTab1(); var ss=$('fSvcStart'); if(ss) ss.scrollIntoView({block:'center'}); }
      else { f.svcStart=''; f.time=v.split('~')[0]; renderTab1(); }
    });
  });
  var ss=$('fSvcStart');
  if(ss){
    ss.addEventListener('input', function(){ f.svcStart=ss.value; if(ss.value) f.time=ss.value; });
    ss.addEventListener('change', function(){ f.svcStart=ss.value; if(ss.value) f.time=ss.value; renderTab1(); });
  }
  function single(grp, key){
    Array.prototype.forEach.call(document.querySelectorAll('[data-grp="'+grp+'"] button'), function(b){
      b.addEventListener('click', function(){ f[key]=b.getAttribute('data-v'); renderTab1(); });
    });
  }
  single('outpatient','outpatient');
  single('period','period');
  single('transport','transport');
  single('allowance','allowance');
  single('ttype','teacherType');
  Array.prototype.forEach.call(document.querySelectorAll('[data-grp="ttype"] button'), function(b){
    b.addEventListener('click', function(){
      if(f.teacherType === '기타 / 아래 직접 입력'){
        var el=$('fCondition'); if(el){ el.scrollIntoView({block:'center'}); el.focus(); }
      }
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-grp="traits"] button'), function(b){
    b.addEventListener('click', function(){
      var v=b.getAttribute('data-v'); var list=(f.traits||[]).slice();
      var i=list.indexOf(v); if(i>=0) list.splice(i,1); else list.push(v);
      f.traits=list; renderTab1();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-grp="helps"] button'), function(b){
    b.addEventListener('click', function(){
      var v=b.getAttribute('data-v'); var list=(f.helps||[]).slice();
      var i=list.indexOf(v); if(i>=0) list.splice(i,1); else list.push(v);
      f.helps=list; renderTab1();
    });
  });
  function keep(id,key){ var el=$(id); if(el) el.addEventListener('input', function(){ f[key]=el.value; }); }
  keep('fPlace','place'); keep('fFrom','from'); keep('fHospital','hospital'); keep('fHospRoom','hospRoom');
  keep('fDept','dept'); keep('fChild','child'); keep('fChildBody','childBody'); keep('fChildTel','childTel'); keep('fTraitMemo','traitMemo');
  keep('fGuardian','guardian'); keep('fTel','tel'); keep('fCondition','condition'); keep('fRoundQ','roundQ');
  keep('fCash','cash');
  var op=$('fOpTime'); if(op) op.addEventListener('change', function(){ f.opTime=op.value; });
  var d=$('fDate'); if(d) d.addEventListener('change', function(){ f.date=d.value; });
  var t=$('fTime'); if(t) t.addEventListener('change', function(){ f.time=t.value; });
  var sc=$('fSource'); if(sc) sc.addEventListener('change', function(){ f.source=sc.value; });
  var rv=$('fReview'); if(rv) rv.addEventListener('change', function(){ S.form.review=rv.checked; });
  var ins=$('fInsurance'); if(ins) ins.addEventListener('change', function(){ S.form.insurance=ins.checked; });
  var fc=$('fFamilyCare'); if(fc) fc.addEventListener('change', function(){ S.form.familyCare=fc.checked; });
  var ag=$('fAgree'); if(ag) ag.addEventListener('change', function(){ S.form.agree=ag.checked; });
  var sub=$('fSubmit'); if(sub) sub.addEventListener('click', submitParent);
  initSig();
}

/* ---------- 전자서명 캔버스 ---------- */
function initSig(){
  var cv=$('sigPad'); if(!cv) return;
  var ctx=cv.getContext('2d');
  function blank(){ ctx.fillStyle='#fff'; ctx.fillRect(0,0,cv.width,cv.height); }
  blank();
  if(S.form.sig){
    var im=new Image();
    im.onload=function(){ ctx.fillStyle='#fff'; ctx.fillRect(0,0,cv.width,cv.height);
      try{ ctx.drawImage(im,0,0,cv.width,cv.height); }catch(e){} };
    im.src=S.form.sig;
    var h0=$('sigHint'); if(h0){ h0.textContent='서명했습니다 ✓ (다시 그리면 덮어씁니다)'; h0.className='ok'; }
  }
  var drawing=false, last=null;
  function pos(e){
    var r=cv.getBoundingClientRect();
    return { x:(e.clientX-r.left)*(cv.width/r.width), y:(e.clientY-r.top)*(cv.height/r.height) };
  }
  function start(e){
    e.preventDefault();
    drawing=true; last=pos(e);
    try{ cv.setPointerCapture(e.pointerId); }catch(err){}
    ctx.strokeStyle='#16202c'; ctx.lineWidth=3.4; ctx.lineCap='round'; ctx.lineJoin='round';
    ctx.beginPath(); ctx.arc(last.x,last.y,1.7,0,Math.PI*2); ctx.fillStyle='#16202c'; ctx.fill();
  }
  function move(e){
    if(!drawing) return; e.preventDefault();
    var p=pos(e); ctx.beginPath(); ctx.moveTo(last.x,last.y); ctx.lineTo(p.x,p.y); ctx.stroke(); last=p;
  }
  function end(){ if(!drawing) return; drawing=false; saveSig(cv); }
  cv.addEventListener('pointerdown', start);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', function(e){ if(drawing && e.buttons===0) end(); });
  var cl=$('sigClear');
  if(cl) cl.addEventListener('click', function(){
    blank(); S.form.sig='';
    var h1=$('sigHint'); if(h1){ h1.textContent='손가락(또는 마우스)으로 서명해 주세요'; h1.className=''; }
  });
}
/* 캔버스를 320×115 JPEG 축소본으로 (구글시트 셀 50,000자 제한 안전) */
function saveSig(cv){
  var out=document.createElement('canvas'); out.width=320; out.height=115;
  var o=out.getContext('2d'); o.fillStyle='#fff'; o.fillRect(0,0,320,115);
  try{ o.drawImage(cv,0,0,320,115); }catch(e){}
  var url=''; try{ url=out.toDataURL('image/jpeg',0.72); }catch(e){ url=''; }
  if(url.length>48000) url='';   /* 셀 제한 넘으면 저장하지 않음 */
  S.form.sig=url;
  var hint=$('sigHint');
  if(hint && url){ hint.textContent='서명했습니다 ✓ (다시 그리면 덮어씁니다)'; hint.className='ok'; }
}

function whenText(f){
  if(!f.date) return '';
  var p=f.date.split('-');
  if(p.length!==3) return '';
  var t = Number(p[1])+'월 '+Number(p[2])+'일 '+(f.time||'09:00');
  var tag = periodTag(periodValue(f));
  return tag ? (t+' ['+tag+']') : t;
}

function submitParent(){
  var f=S.form;
  var problem='';
  if(!f.service) problem='서비스·요금을 골라 주세요.';
  else if(isFullDay(f.service) && !f.svcTime) problem='8시간 종일 돌봄 시간대를 골라 주세요.';
  else if(isFullDay(f.service) && f.svcTime==='custom' && !f.svcStart) problem='직접 입력하실 시작 시간을 골라 주세요.';
  else if(!f.place) problem='만날 장소를 구체적으로 적어 주세요.';
  else if(!f.from) problem='출발 지역(동·구)을 적어 주세요.';
  else if(!f.hospital) problem='방문 병원명을 적어 주세요.';
  else if(!f.outpatient) problem='외래 예약 여부를 골라 주세요.';
  else if(!f.date) problem='희망 날짜를 골라 주세요.';
  else if(!f.transport) problem='이동 방법을 골라 주세요.';
  else if(!f.child) problem='아이 학년·성별과 특이사항을 적어 주세요.';
  else if(!f.guardian) problem='보호자 성함을 적어 주세요.';
  else if(digits(f.tel).length<9) problem='연락처를 정확히 적어 주세요.';
  else if(!f.allowance) problem='간병인 사용일당(지원) 특약 유무를 골라 주세요.';
  else if(!f.agree) problem='이용·요금 안내와 개인정보 제공에 동의해 주세요.';
  else if(!f.sig) problem='아래 전자서명란에 손가락으로 서명해 주세요.';
  if(problem){ toast(problem); return; }
  var op = f.outpatient || '';
  var extra = [f.opTime||'', (f.dept||'').trim()].filter(Boolean).join(' ');
  if(op && extra) op = op + ' · ' + extra;
  var body=String(f.childBody||'').trim();
  var childText=String(f.child||'')+(helpsText(f)?' / '+helpsText(f):'')+(body?' / 키·몸무게: '+body:'');
  var btn=$('fSubmit'); btn.disabled=true; btn.textContent='보내는 중…';
  api('submitParent',[{
    guardian:f.guardian, tel:f.tel, child:childText,
    place:f.place, from:f.from, hospital:f.hospital, hospRoom:f.hospRoom||'',
    outpatient:op, childTel:f.childTel||'', traits:traitsText(f),
    roundQ:f.roundQ||'', familyCare:f.familyCare?'가족간병 포함 특약 (서류 필요)':'',
    when:whenText(f), service:serviceText(f), transport:f.transport, condition:f.condition||'',
    teacherType:f.teacherType||'',
    source:f.source||'', review:f.review?'네, 참여 희망합니다':'',
    insurance:!!f.insurance, allowance:f.allowance||'', cash:f.cash||'', agree:!!f.agree, sign:f.sig||''
  }], function(r){
    if(!r||!r.ok){ btn.disabled=false; btn.textContent='신청서 보내기'; toast((r&&r.message)||'접수하지 못했습니다.'); return; }
    var svcDone=serviceText(f);
    S.form={};
    renderDoneParent(r, {guardian:f.guardian, child:childText, hospital:f.hospital, when:whenText(f), service:svcDone, place:f.place, allowance:f.allowance||'', outpatient:op, childTel:f.childTel||'', cash:f.cash||'', teacherType:f.teacherType||''});
  });
}


function renderDoneParent(r, s){
  var h='<div class="wrap">';
  h+='<div class="done"><h2>✓ 신청이 접수되었습니다</h2>'
    +'<p>확인 후 담당 선생님과 일정을 <b>문자로 안내</b>드립니다.<br>예약 확정 시 선입금 안내를 함께 보내드립니다.</p></div>';
  h+='<div class="card"><h3>접수 내용</h3><div class="grid">'
    +row('보호자', esc(s.guardian))
    +row('아이', esc(s.child))
    +row('병원', esc(s.hospital))
    +row('일정', esc(fmtTs(s.when)))
    +row('서비스', esc(s.service))
    +row('선생님 유형', esc(s.teacherType)||'유형 무관')
    +row('사용일당 특약', esc(s.allowance))
    +(s.cash?row('현금영수증', esc(s.cash)):'')
    +row('만날 곳', esc(s.place))
    +row('접수번호', '#'+esc(r.row))
    +'</div></div>';
  h+='<div class="card"><h3>입금 계좌</h3>'
    +'<div class="accbox"><div class="bank">'+esc(ACC.bank.split(' ')[0])+'</div>'
    +'<div class="num">'+esc(ACC.bank.split(' ')[1])+'</div>'
    +'<div class="who">예금주 '+esc(ACC.holder)+' · 보내는 분 성함을 보호자 성함으로 적어 주세요</div>'
    +'<button class="btn line sm" id="copyAcc" style="margin-top:10px">계좌 복사</button></div></div>';
  h+='<button class="btn k full" id="btnKakaoP">카카오톡 채널 \'효효간병\'으로 문의하기</button>';
  h+='<button class="btn line full" id="btnAgain">새로 신청하기</button>';
  h+='</div>';
  $('app').innerHTML=h;
  window.scrollTo(0,0);
  var c=$('copyAcc'); if(c) c.addEventListener('click', function(){ copyText(ACC.num, c); });
  var k=$('btnKakaoP'); if(k) k.addEventListener('click', function(){ window.open(KAKAO,'_blank'); });
  var a=$('btnAgain'); if(a) a.addEventListener('click', function(){ renderTab1(); });
}

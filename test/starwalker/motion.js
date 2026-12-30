/* ==========================================================================
   星野行者 · 体感控制 motion.js  v8
   —— 由 js/motion-core.js 提供关键点和手势。行走和转向在本游戏内单独判定。
   这一层只做「把信号接到游戏上」：
     · 扭头      → 转向
     · 两臂摆动  → 往前走（按住手掌施法时不走）
     · 手掌按住  → 施法键（另一只手画符才放技能，防跑动误触）
     · 画符      → 圈=烬火 三角=霜羽 闪电=奔雷 小树=森息
   ========================================================================== */
(function () {
  if(new URLSearchParams(location.search).get('motion')!=='1')return;
  if (window.__MOTION) return;

  var LANG = 'zh';
  try { var ls = localStorage.getItem('xzLang2'); if (ls === 'zh' || ls === 'en') LANG = ls; } catch (e) { }

  var T = {
    zh: {
      title: '体感控制', on: '开启摄像头', off: '关闭体感', cal: '重新对准',
      loading: '加载模型…', wait: '允许摄像头后就能用',
      hint: '两臂一前一后，交换位置才前进。转头只控制方向。<br>一手张掌，另一手用食指画符。',
      legend: [['circle', '画圈', '烬火'], ['triangle', '三角', '霜羽'], ['bolt', '闪电', '奔雷'], ['tree', '小树', '森息']],
      walking: '在走', still: '站住', turnL: '左转', turnR: '右转', center: '正前',
      gateOn: '按住中 · 画符', gateOff: '松手',
      sigil: '符', noSigil: '—', castOk: '已识别',
      err: '摄像头打不开：', need: '第一次要下载身体/手部模型（约 10MB）',
      nosupport: '这个浏览器不支持摄像头'
    },
    en: {
      title: 'MOTION CONTROL', on: 'Start camera', off: 'Stop motion', cal: 'Recenter',
      loading: 'Loading model…', wait: 'Allow the camera to begin',
      hint: 'Swing both arms and switch sides to walk. Turn your head to steer. Hold a palm open and draw with the other index finger to cast.',
      legend: [['circle', 'circle', 'Ember'], ['triangle', 'triangle', 'Frost'], ['bolt', 'bolt', 'Thunder'], ['tree', 'tree', 'Verdant']],
      walking: 'walking', still: 'standing', turnL: 'left', turnR: 'right', center: 'centre',
      gateOn: 'held · drawing', gateOff: 'released',
      sigil: 'sigil', noSigil: '—', castOk: 'Detected',
      err: 'Camera failed: ', need: 'First run downloads body/hand models (~10 MB)',
      nosupport: 'This browser has no camera support'
    }
  };
  var t = T[LANG] || T.zh;

  /* ---------- 面板 ---------- */
  var css = ''
    + '#mvp,#mvp *{box-sizing:border-box}'
    + '#mvp{position:fixed;right:14px;bottom:14px;z-index:2147483000;width:250px;max-width:calc(100vw - 28px);'
    + 'font-family:"Kaiti SC","KaiTi","Songti SC",serif;font-weight:400;text-align:left;'
    + 'background:rgba(10,14,24,.9);color:#eaf2ff;border:1px solid rgba(150,200,255,.35);border-radius:10px;'
    + 'box-shadow:0 8px 26px rgba(0,0,0,.45);overflow:hidden;user-select:none;line-height:1.5}'
    + '#mvp .mv-hd{display:flex;align-items:center;justify-content:space-between;font-size:11px;letter-spacing:.16em;'
    + 'color:#9fc6ff;padding:7px 9px;border-bottom:1px solid rgba(150,200,255,.18)}'
    + '#mvp .mv-view{position:relative;width:100%;aspect-ratio:4/3;background:#0a0d14;overflow:hidden}'
    + '#mvp .mv-view video,#mvp .mv-view canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}'
    + '#mvp .mv-view video{transform:scaleX(-1);object-fit:contain;opacity:.62}'
    + '#mvp .mv-badge{position:absolute;left:6px;bottom:6px;font-size:10.5px;letter-spacing:.06em;padding:2px 8px;border-radius:999px;'
    + 'background:rgba(8,12,20,.74);border:1px solid rgba(150,200,255,.28);color:#bfe0ff;white-space:nowrap}'
    + '#mvp .mv-badge.ok{color:#8affc0;border-color:rgba(120,255,180,.4)}'
    + '#mvp .mv-badge.cast{color:#ffe08a;border-color:rgba(255,220,120,.55)}'
    + '#mvp .mv-rows{padding:8px 10px 4px;font-size:12.5px}'
    + '#mvp .mv-rows>div{white-space:nowrap}'
    + '#mvp .mv-rows b{color:#fff;font-weight:400}'
    + '#mvp .mv-rows b.on{color:#8affc0}'
    + '#mvp .mv-leg{display:flex;flex-wrap:wrap;gap:5px;padding:2px 10px 8px}'
    + '#mvp .mv-leg span{font-size:10.5px;padding:2px 7px;border-radius:999px;border:1px solid rgba(150,200,255,.25);color:#b9d3f2;white-space:nowrap}'
    + '#mvp .mv-leg span.on{background:rgba(120,190,255,.24);color:#fff;border-color:rgba(160,215,255,.75)}'
    + '#mvp .mv-hint{padding:0 10px 8px;font-size:10.5px;line-height:1.6;color:#8ea6c4}'
    + '#mvp .mv-btns{display:flex;gap:6px;padding:0 10px 10px}'
    + '#mvp button{flex:1;font-family:inherit;font-size:12px;line-height:1.2;padding:7px 4px;border-radius:6px;cursor:pointer;'
    + 'color:#dcebff;background:rgba(120,170,255,.16);border:1px solid rgba(150,200,255,.4)}'
    + '#mvp button:hover{background:rgba(120,170,255,.28)}'
    + '#mvp button:disabled{opacity:.45;cursor:default}'
    + '#mvp .mv-err{display:none;padding:0 10px 9px;font-size:11px;line-height:1.55;color:#ffb0a8}'
    + '#mvp.min .mv-rows,#mvp.min .mv-leg,#mvp.min .mv-hint{display:none}'
    + '#mvp{max-height:calc(100dvh - 28px);overflow:auto}#mvp button{min-height:34px}'
    + '#mvp .mv-rows{display:grid;grid-template-columns:1fr 1fr;gap:3px}#mvp .mv-rows>div{white-space:normal}'
    + '@media(max-height:540px){#mvp{width:211px}#mvp .mv-view{aspect-ratio:16/9}}'
    + '#mvp .mv-hd .mv-x{cursor:pointer;color:#8ea6c4;font-size:13px;letter-spacing:0}';

  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var root = document.createElement('div');
  root.id = 'mvp';
  root.innerHTML = ''
    + '<div class="mv-hd"><span id="mvTitle"></span><span class="mv-x" id="mvMin">—</span></div>'
    + '<div class="mv-view"><video id="mvVid" playsinline muted></video><canvas id="mvCv"></canvas>'
    + '<span class="mv-badge" id="mvBadge"></span></div>'
    + '<div class="mv-rows"><div><span id="mvTurn"></span></div><div><span id="mvWalk"></span></div>'
    + '<div><span id="mvGate"></span></div><div><span id="mvSig"></span></div></div>'
    + '<div class="mv-leg" id="mvLeg"></div>'
    + '<div class="mv-hint" id="mvHint"></div>'
    + '<div class="mv-err" id="mvErr"></div>'
    + '<div class="mv-btns"><button id="mvCal"></button><button id="mvFlip"></button><button id="mvOff"></button></div>';
  document.documentElement.appendChild(root);

  var $ = function (id) { return document.getElementById(id); };
  var vid = $('mvVid'), cv = $('mvCv'), c2d = cv.getContext('2d');
  $('mvTitle').textContent = t.title;
  $('mvHint').innerHTML = t.hint;
  $('mvCal').textContent = t.cal;
  $('mvCal').disabled = true;
  $('mvOff').textContent = t.off;
  $('mvBadge').textContent = t.on;
  var leg = $('mvLeg');
  t.legend.forEach(function (row) {
    var s = document.createElement('span'); s.dataset.g = row[0];
    s.textContent = row[1] + ' · ' + row[2];
    leg.appendChild(s);
  });
  var mini=$('mvMin'),compact=matchMedia('(any-pointer:coarse), (max-width:760px), (max-height:540px)');
  function minimize(yes){
    root.classList.toggle('min',yes);
    mini.textContent=yes?'+':'−';mini.setAttribute('aria-expanded',String(!yes));
    mini.setAttribute('aria-label',LANG==='zh'?'展开或收起体感面板':'Toggle motion panel');
    root.scrollTop=0;
  }
  mini.setAttribute('role','button');mini.tabIndex=0;
  mini.onclick=function(){minimize(!root.classList.contains('min'))};
  mini.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();mini.click()}};
  minimize(compact.matches);

  /* ---------- 识别引擎（全站共用） ---------- */
  var eng = MotionCore.create({video:vid,cfg:{
    camera:{intervalMs:40,handEvery:2,width:960,height:540},
    head:{samples:4,dead:.054,span:.17},
    gate:{holdMs:145,graceMs:135},scribble:{idleMs:175,gapMs:225,minDur:210,minPoints:6}
  }});
  var drawn = '', drawnAt = 0, lastSigCount = 0, castTick = -Infinity;

  function setBadge(txt, mode) {
    var b = $('mvBadge'); b.textContent = txt;
    b.className = 'mv-badge' + (mode === 'cast' ? ' cast' : mode ? ' ok' : '');
  }
  function setErr(txt) {
    var e = $('mvErr');
    if (!txt) { e.style.display = 'none'; return; }
    e.style.display = 'block'; e.textContent = txt;
  }
  function renderRows(turn, walking, gOn, sname) {
    $('mvTurn').innerHTML = (LANG==='zh'?'转向':'Turn')+' <b>' + (turn < -.12 ? t.turnL : turn > .12 ? t.turnR : t.center) + '</b>';
    $('mvWalk').innerHTML = (LANG==='zh'?'脚步':'Move')+' <b>' + (walking ? t.walking : t.still) + '</b>';
    $('mvGate').innerHTML = (LANG==='zh'?'施法':'Cast')+' <b class="' + (gOn ? 'on' : '') + '">' + (gOn ? t.gateOn : t.gateOff) + '</b>';
    $('mvSig').innerHTML = t.sigil + ' <b>' + (sname || t.noSigil) + '</b>';
  }
  function highlight(name) {
    var kids = leg.children;
    for (var i = 0; i < kids.length; i++) kids[i].className = (kids[i].dataset.g === name) ? 'on' : '';
  }

  function inFrame(p){
    return p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
      p.x>=0 && p.y>=0 && p.x<=1 && p.y<=1;
  }
  function valid(p){
    return inFrame(p) &&
      (p.visibility==null || p.visibility>=.52) && (p.presence==null || p.presence>=.5);
  }
  function bodyTracker(){
    var span=0, last=-Infinity, calibration=[], lastDirection=0, history=[];
    var lastStride=-Infinity,lastUp=0,lastFront=0;
    function steady(p){return valid(p)&&(p.visibility==null||p.visibility>=.68);}
    var b={base:null,turn:0,until:0,arm:0,nose:0,reason:'body',time:-Infinity};
    function resetWalk(){
      history.length=0;b.until=0;b.arm=0;lastStride=-Infinity;lastUp=lastFront=0;
    }
    function reset(recenter){
      span=0;last=b.time=-Infinity;lastDirection=b.turn=0;resetWalk();
      calibration=[];if(recenter)b.base=null;
      b.reason='body';
    }
    function median(key){
      var a=calibration.map(function(d){return d[key];}).filter(Number.isFinite);
      a.sort(function(a,b){return a-b;});
      return a.length>=3?a[a.length>>1]:null;
    }
    function head(p,ratio,now,dt){
      var nose=p[0],left=p[11],right=p[12];
      if(!valid(nose)){
        b.turn=lastDirection=0;calibration=[];return false;
      }
      function offset(a,c){
        if(!valid(a)||!valid(c))return null;
        var dx=(a.x-c.x)*ratio,dy=a.y-c.y,len=Math.hypot(dx,dy);
        if(len<span*.065 || Math.abs(dx)<.55*len)return null;
        // 投影到两耳/眼睛连线，降低歪头、左右平移的干扰。
        return (((nose.x-(a.x+c.x)/2)*ratio*dx+(nose.y-(a.y+c.y)/2)*dy)*Math.sign(dx))/(len*span);
      }
      var mid=(nose.x-(left.x+right.x)/2)*ratio/span;
      var face={mid:mid,ears:offset(p[7],p[8]),eyes:offset(p[2],p[5]),t:now};
      b.nose=mid;
      if(!b.base){
        if(calibration.length && Math.abs(mid-calibration[0].mid)>.065)calibration.length=0;
        calibration.push(face);
        if(calibration.length>=Math.max(4,eng.cfg.head.samples) && now-calibration[0].t>=145){
          b.base={mid:median('mid'),ears:median('ears'),eyes:median('eyes')};
          calibration=[];
        }
        b.turn=lastDirection=0;return true;
      }
      var delta=mid-b.base.mid;
      if(face.ears!=null && b.base.ears!=null){
        delta=.22*delta+.78*(face.ears-b.base.ears)*1.25;
      }else if(face.eyes!=null && b.base.eyes!=null){
        delta=.35*delta+.65*(face.eyes-b.base.eyes)*3;
      }
      // 体感版默认左右方向与 v6 相反，面板的反转按钮仍可切换。
      var dir=Math.abs(delta)>(eng.cfg.head.dead*(b.turn ? .78 : 1))?Math.sign(delta):0;
      if(!dir || dir!==lastDirection)b.turn=0;
      else{
        var demand=dir*clamp((Math.abs(delta)-eng.cfg.head.dead*.63)/eng.cfg.head.span,0,1);
        b.turn+=(demand-b.turn)*(1-Math.exp(-dt/34));
      }
      lastDirection=dir;
      return true;
    }
    function step(p,ratio,now,blocked){
      var dt=now-last;
      if(dt<=0)return;
      if(dt>235)reset(false);
      last=b.time=now;
      if(!p||!valid(p[11])||!valid(p[12])){
        reset(false);return;
      }
      var w=Math.hypot((p[11].x-p[12].x)*ratio,p[11].y-p[12].y);
      if(w<.095 || (span && (w>span*1.55 || w<span*.62))){
        reset(false);b.reason=w<.095?'small':'body';return;
      }
      span=span?span+(w-span)*(1-Math.exp(-dt/115)):w;
      var hasHead=head(p,ratio,now,dt);
      b.reason=!hasHead?'head':!b.base?'center':'ok';
      if(blocked||!b.base||!hasHead||!steady(p[15])||!steady(p[16])){
        if(b.reason==='ok'&&(!steady(p[15])||!steady(p[16])))b.reason='arms';
        resetWalk();return;
      }
      // 先换到跟随肩线的坐标，歪身和靠近镜头时手腕相对躯干的高度不变。
      var dx=(p[12].x-p[11].x)*ratio,dy=p[12].y-p[11].y;
      var cosine=Math.abs(dx)/w,sine=dy*Math.sign(dx)/w;
      if(cosine<.83){resetWalk();return;}
      function arm(i){
        var sh=p[11+i],elbow=p[13+i],wrist=p[15+i];
        function front(point){
          return point && Number.isFinite(sh.z)&&Number.isFinite(point.z)?
            (sh.z-point.z)*ratio/w:null;
        }
        return {
          up:((sh.y-wrist.y)*cosine+(wrist.x-sh.x)*ratio*sine)/w,
          front:front(wrist),
          elbow:steady(elbow)?front(elbow):null
        };
      }
      var cur={l:arm(0),r:arm(1),t:now,twist:(p[11].z-p[12].z)*ratio/w};
      if(Math.max(Math.abs(cur.l.up),Math.abs(cur.r.up))>2.35){resetWalk();return;}
      // 停步后丢弃上一轮的摆臂证据，不能用之前的半步重新起步。
      if(b.until && now-b.until>220)resetWalk();
      while(history.length && now-history[0].t>820)history.shift();
      // 只有左右臂确实交换了前后或高低位置才起步。单次抬手或手腕深度跳变不算一步。
      function stride(axis,extent){
        var depth=axis==='front';
        function usable(s){
          return s&&(!depth||[s.l.front,s.r.front,s.l.elbow,s.r.elbow,s.twist].every(Number.isFinite));
        }
        if(!usable(cur))return 0;
        function difference(s){return s.l[axis]-s.r[axis];}
        var delta=difference(cur),sign=Math.sign(delta);
        if(Math.abs(delta)<extent*.30)return 0;
        var prev=history[history.length-1];
        if(!usable(prev))return 0;
        // 至少两个相邻采样支持同方向，低帧率下也可用过渡中的一帧。
        var crossing=difference(prev)*sign<extent*.3;
        for(var i=history.length-2;i>=0;i--){
          var old=history[i];
          if(!usable(old)||now-old.t<115||difference(old)*sign>-extent)continue;
          if(Math.abs(delta-difference(old))<extent*2.02)continue;
          var next=history[i+1],before=history[i-1];
          var support=(usable(next)&&difference(next)*sign<-.30*extent)||
            (usable(before)&&difference(before)*sign<-.30*extent);
          if(!support && now-prev.t<95)continue;
          // 已经明显摆过一侧，并且连续向另一侧移动时，过中线即可响应。
          if(crossing && now-prev.t<95 &&
             ((prev.l[axis]-old.l[axis])*sign<extent*.46 ||
              (old.r[axis]-prev.r[axis])*sign<extent*.46))continue;
          var left=(cur.l[axis]-old.l[axis])*sign;
          var right=(old.r[axis]-cur.r[axis])*sign;
          if(Math.min(left,right)<extent*.78 || Math.min(left,right)<Math.max(left,right)*.35)continue;
          if(depth){
            var el=(cur.l.elbow-old.l.elbow)*sign,er=(old.r.elbow-cur.r.elbow)*sign;
            if(Math.abs(cur.twist-old.twist)>.48 || Math.min(el,er)<.115 ||
               el+er<Math.max(.31,(left+right)*.26))continue;
          }
          return sign;
        }
        return 0;
      }
      // 起步与维持步伐分开。停手时只看最近的一小段，不能让旧步幅继续驱动角色。
      function moving(axis,limit){
        for(var i=history.length-1;i>=0;i--){
          var old=history[i],age=now-old.t;
          if(age>Math.max(86,dt+5))break;
          if(age<35)continue;
          if(axis==='front' && (cur.l.front==null||cur.r.front==null||old.l.front==null||old.r.front==null))continue;
          var l=cur.l[axis]-old.l[axis],r=cur.r[axis]-old.r[axis];
          if(l*r<0 && Math.min(Math.abs(l),Math.abs(r))>limit*.23 && Math.abs(l-r)>limit)return true;
        }
        return false;
      }
      var rising=moving('up',.095),swinging=moving('front',.17);
      var up=rising?stride('up',.255):0;
      var front=swinging?stride('front',.36):0;
      if((up && up!==lastUp)||(front && front!==lastFront)){
        lastStride=now;
        if(up)lastUp=up;
        if(front)lastFront=front;
      }
      if(now-lastStride>810){lastUp=lastFront=0;lastStride=-Infinity;}
      b.arm=Math.abs(cur.l.up-cur.r.up);
      if((lastUp&&rising)||(lastFront&&swinging)){
        b.until=now+clamp(dt+55,155,212);
      }
      history.push(cur);
    }
    return {state:b,step:step,reset:reset,resetWalk:resetWalk};
  }
  /* ---------- 几何小工具 ---------- */
  function trPath(P) {
    var L = 0;
    for (var i = 1; i < P.length; i++) L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
    return L;
  }
  function resample(P, n) {
    var L = trPath(P);
    if (!(L > 0)) return P.slice();
    var step = L / (n - 1), out = [{ x: P[0].x, y: P[0].y }];
    var i = 1, acc = 0, cur = { x: P[0].x, y: P[0].y };
    while (i < P.length && out.length < n) {
      var b = P[i], seg = Math.hypot(b.x - cur.x, b.y - cur.y);
      if (seg < 1e-6) { i++; continue; }
      if (acc + seg >= step) {
        var r = (step - acc) / seg;
        cur = { x: cur.x + (b.x - cur.x) * r, y: cur.y + (b.y - cur.y) * r };
        out.push({ x: cur.x, y: cur.y });
        acc = 0;
      } else { acc += seg; cur = b; i++; }
    }
    while (out.length < n) out.push({ x: P[P.length - 1].x, y: P[P.length - 1].y });
    return out;
  }
  function segDist(p, a, b) {
    var vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy;
    if (l2 < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
    var t2 = ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2;
    t2=clamp(t2,0,1);
    return Math.hypot(p.x - (a.x + vx * t2), p.y - (a.y + vy * t2));
  }
  function rdp(P, eps) {
    if (P.length < 3) return P.slice();
    var a = P[0], b = P[P.length - 1], idx = -1, dm = -1, i, d;
    for (i = 1; i < P.length - 1; i++) { d = segDist(P[i], a, b); if (d > dm) { dm = d; idx = i; } }
    if (dm <= eps || idx < 1) return [a, b];
    var l = rdp(P.slice(0, idx + 1), eps), r = rdp(P.slice(idx), eps);
    return l.slice(0, l.length - 1).concat(r);
  }
  function turnAngles(P) {
    var out = [], i, ax, ay, bx, by, la, lb;
    for (i = 1; i < P.length - 1; i++) {
      ax = P[i].x - P[i - 1].x; ay = P[i].y - P[i - 1].y;
      bx = P[i + 1].x - P[i].x; by = P[i + 1].y - P[i].y;
      la = Math.hypot(ax, ay); lb = Math.hypot(bx, by);
      if (la < 1e-6 || lb < 1e-6) { out.push(0); continue; }
      out.push(Math.atan2((ax * by - ay * bx) / (la * lb), (ax * bx + ay * by) / (la * lb)));
    }
    return out;
  }
  function polyArea(V) {
    var a = 0;
    for (var i = 0; i < V.length; i++) {
      var p = V[i], q = V[(i + 1) % V.length];
      a += p.x * q.y - q.x * p.y;
    }
    return a / 2;
  }
  function classifyShape(points,L){
    if(points.length<5||!(L>0))return null;
    var s=resample(points,41);
    // 以弧长重采样后再轻微平滑，避免帧率和指尖抖动改变折角数。
    var path=s.map(function(p,i){
      if(!i || i===s.length-1)return p;
      return {x:p.x*.6+(s[i-1].x+s[i+1].x)*.2,y:p.y*.6+(s[i-1].y+s[i+1].y)*.2};
    });
    var len=trPath(path),start=path[0],end=path[path.length-1];
    function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
    var gap=distance(start,end)/len;
    var area=Math.abs(polyArea(path))/(len*len);
    var vertices=rdp(path,len*.039);
    if(gap<.145 && area>.027){
      // 闭合轨迹的起笔点可能在边中间。看三条直边能否覆盖轮廓。
      var corners=[];
      for(var i=0;i<40;i++){
        var a=path[(i+36)%40],b=path[i],c=path[(i+4)%40];
        var bend=Math.abs(turnAngles([a,b,c])[0]||0);
        if(bend>1.10)corners.push({i:i,b:bend});
      }
      var hits=[];
      corners.sort(function(a,b){return b.b-a.b;}).forEach(function(p){
        if(hits.every(function(j){var d=Math.abs(j-p.i);return Math.min(d,40-d)>5;}))hits.push(p.i);
      });
      if(hits.length===3 || (hits.length>=2 && area<.058))return 'triangle';
      if(area>.049 && hits.length<3)return 'circle';
      return null;
    }
    // 小树由竖直树干和同一端的树冠组成，允许倒序画。闪电则连续向同一方向推进。
    function tree(p){
      for(var k=7;k<=23;k++){
        var first=p[0],top=p[k],stem=distance(first,top);
        if(first.y-top.y<stem*.80 || stem<len*.15)continue;
        var straight=true;
        for(var j=1;j<k;j++)if(segDist(p[j],first,top)>len*.042){straight=false;break;}
        if(!straight)continue;
        var tail=p.slice(k),h=trPath(tail);
        if(distance(top,tail[tail.length-1])>h*.36)continue;
        if(Math.abs(polyArea(tail))>h*h*.024 && tail.every(function(q){return q.y<first.y-stem*.28;}))return true;
      }
      return false;
    }
    if(tree(path)||tree(path.slice().reverse()))return 'tree';
    var angles=turnAngles(vertices).filter(function(a){return Math.abs(a)>.66;});
    if(gap>.18 && angles.length>=2 && angles.length<=4 &&
       angles.some(function(a,i){return i>0&&a*angles[i-1]<0;}))return 'bolt';
    return null;
  }
  // MotionCore 负责采集和识别。星野行者只在出现明确的交替步幅时写入前进指令。
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  var tracker=bodyTracker(),state=tracker.state;
  var inverted=false,owned=false,walking=false,turn=0,ratio=1,started=false;
  var guard=0,lastMode='',lastImage=null,prevT=0,lastReady=0,stroke=null;
  var flipKey='starwalker.motion.flip7';
  try{inverted=localStorage.getItem(flipKey)==='1';}catch(e){}
  function showFlip(){
    $('mvFlip').textContent=inverted?(LANG==='zh'?'恢复左右':'Reset turn'):(LANG==='zh'?'反转左右':'Flip turn');
    $('mvFlip').setAttribute('aria-pressed',String(inverted));
  }
  showFlip();
  $('mvFlip').onclick=function(){
    inverted=!inverted;turn=0;showFlip();
    try{localStorage.setItem(flipKey,inverted?'1':'0');}catch(e){}
  };
  function isPlay(){return typeof mode!=='undefined'&&mode==='play'&&!document.hidden;}
  function usingPad(){return typeof stickId!=='undefined'&&stickId!==null;}
  function brake(){
    if(owned&&!usingPad()&&sticky.z===-1)sticky.z=0;
    owned=walking=false;
  }
  function clear(center){
    tracker.reset(center);turn=prevT=lastReady=0;lastImage=stroke=null;brake();
    eng.clearTrail();
  }
  function recenter(){eng.calibrateHead();clear(true);}
  function canWalk(s){return isPlay()&&!usingPad()&&!s.gate.on&&!s.gate.arming;}
  function applyMovement(s,now){
    if(canWalk(s)&&now<state.until&&now-state.time<220){
      sticky.z=-1;walking=owned=true;
    }else brake();
    turn=isPlay()&&now-state.time<185?state.turn*(inverted?-1:1):0;
  }
  function refreshRows(now){
    var name=drawn&&now-drawnAt<2600?drawn:'';
    renderRows(Math.sign(turn),walking,eng.state.gate.on,name?t.legend[MotionCore.SIG[name]][1]:'');
    highlight(name);
  }
  function watch(){
    guard=0;
    if(!eng.state.on)return;
    var now=performance.now(),oldWalk=walking,oldTurn=turn;
    if(lastMode!==mode || document.hidden || now-lastReady>230){
      clear(false);lastMode=mode;
    }else{
      applyMovement(eng.state,now);
      if(turn&&prevT)yaw+=turn*eng.cfg.head.gain*clamp(now-prevT,0,165)/1000;
    }
    prevT=now;
    if(oldWalk!==walking||oldTurn!==turn)refreshRows(now);
    guard=requestAnimationFrame(watch);
  }
  document.addEventListener('visibilitychange',function(){clear(false);});
  window.addEventListener('blur',function(){clear(false);});
  function stop(){
    cancelAnimationFrame(guard);guard=0;clear(true);
    eng.stop();$('mvCal').disabled=true;
  }
  window.addEventListener('pagehide',function(){if(eng.state.on)stop();});

  eng.onFrame(function(s,event){
    // 引擎可能在一帧内发出多次事件。等所有信号算完后只处理一次。
    if(event==='stale'){clear(true);refreshRows(performance.now());setBadge(LANG==='zh'?'等待画面':'Waiting for video')}
    if(event)return;
    var playing=isPlay(),now=performance.now();
    if(lastMode!==mode){clear(false);lastMode=mode;}
    if(eng.state.on && vid.readyState>=2){
      if(lastImage===s.t)return;
      lastImage=s.t;
      if(vid.videoHeight>0)ratio=vid.videoWidth/vid.videoHeight;
    }
    if(now-s.t>230){clear(false);return;}
    lastReady=now;
    tracker.step(s.pose,ratio,s.t,!canWalk(s));
    applyMovement(s,now);
    // 共用引擎完成一笔后，沿用体感版的等比轨迹判断，尤其避免把小树和闪电混淆。
    var name=s.scribble.sigilCount!==lastSigCount?s.scribble.sigil:'';
    lastSigCount=s.scribble.sigilCount;
    var cfg=eng.cfg.scribble;
    if(stroke&&!s.scribble.trail.length && stroke.length>=cfg.minPoints && s.t-stroke[0].t>=cfg.minDur){
      var path=stroke.map(function(q){return {x:q.x*ratio,y:q.y};});
      var length=trPath(path);
      if(length>=cfg.minLen)name=classifyShape(path,length)||name;
    }
    stroke=playing&&s.gate.on?s.scribble.trail:null;
    if(name){
      var sp=MotionCore.SIG[name];
      drawn=name;drawnAt=now;
      if(playing&&sp!=null){
        if(school!==sp)selectSchool(sp);
        cast();castTick=now;
        setBadge(t.castOk+' · '+t.legend[sp][2],'cast');
      }
    }
    if(now-castTick>900&&eng.state.ready){
      var zh=LANG==='zh',note=s.gate.on?t.gateOn:
        state.reason==='arms'?(zh?'请让双手腕入镜':'Show both wrists'):
        state.reason==='small'?(zh?'请靠近一点':'Move closer'):
        state.reason==='body'||state.reason==='head'?(zh?'请露脸和双肩':'Show face and shoulders'):
        !state.base?(zh?'面向镜头对准':'Face forward'):
        walking?t.walking:(zh?'已对准':'Tracking');
      setBadge(note,s.gate.on?'cast':state.reason==='ok');
    }
    refreshRows(now);draw(s);
  });

  /* ---------- 小窗画面 ---------- */
  function draw(s) {
    var W=cv.clientWidth||232,H=cv.clientHeight||174;
    if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
    c2d.setTransform(1,0,0,1,0,0);c2d.clearRect(0,0,W,H);
    var w=Math.min(W,H*ratio),h=w/ratio;
    c2d.translate((W-w)/2,(H-h)/2);
    if (s.pose) {
      var EDGE = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];
      c2d.strokeStyle = 'rgba(140,220,255,.85)'; c2d.lineWidth = 2;
      EDGE.forEach(function (e) {
        var a = s.pose[e[0]], b = s.pose[e[1]]; if(!valid(a)||!valid(b))return;
        c2d.beginPath(); c2d.moveTo((1 - a.x) * w, a.y * h); c2d.lineTo((1 - b.x) * w, b.y * h); c2d.stroke();
      });
      c2d.fillStyle = '#9be8ff';
      [0, 11, 12, 13, 14, 15, 16].forEach(function (i) {
        var p = s.pose[i]; if(!valid(p))return;
        c2d.beginPath(); c2d.arc((1 - p.x) * w, p.y * h, 3, 0, 6.3); c2d.fill();
      });
    }
    (s.handsOut || []).forEach(function (hl) {
      var gate = s.gate.on && hl.idx === s.gate.handIdx;
      var lm = hl.lm;
      c2d.strokeStyle = gate ? 'rgba(120,255,180,.95)' : 'rgba(255,220,120,.9)';
      c2d.lineWidth = gate ? 2.2 : 1.6;
      [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
      [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]].forEach(function (e) {
        var a = lm[e[0]], b = lm[e[1]]; if (!a || !b) return;
        c2d.beginPath(); c2d.moveTo((1 - a.x) * w, a.y * h); c2d.lineTo((1 - b.x) * w, b.y * h); c2d.stroke();
      });
    });
    var tr = s.scribble.trail;
    if (tr && tr.length > 1) {
      c2d.strokeStyle = 'rgba(255,140,90,.95)'; c2d.lineWidth = 2.4; c2d.lineCap = 'round';
      c2d.beginPath();
      for (var i = 0; i < tr.length; i++) {
        var p = tr[i];
        if (i === 0) c2d.moveTo((1 - p.x) * w, p.y * h);
        else c2d.lineTo((1 - p.x) * w, p.y * h);
      }
      c2d.stroke();
    }
    if (s.gate.on) {
      c2d.strokeStyle = 'rgba(120,255,180,.55)'; c2d.lineWidth = 2;
      c2d.strokeRect(2, 2, w - 4, h - 4);
    }
  }

  /* ---------- 开关 ---------- */
  function startCam(){
    if(started||eng.state.on)return;
    minimize(false);
    started=true;setBadge(t.loading);setErr('');clear(true);
    eng.start().then(function(){
      started=false;
      if(root.style.display==='none'){stop();return;}
      $('mvCal').disabled=false;
      setBadge(LANG==='zh'?'面向镜头对准':'Face forward');
      if(compact.matches)minimize(true);
      guard=requestAnimationFrame(watch);
    }).catch(function(e){
      started=false;stop();setBadge(t.on);setErr(t.err+String((e&&e.message)||e));
    });
  }
  $('mvCal').onclick=recenter;
  $('mvOff').onclick=function(){
    stop();root.style.display='none';
    if(isPlay()&&typeof pause==='function')pause();
  };
  var view = root.querySelector('.mv-view');
  view.style.cursor = 'pointer';
  view.setAttribute('role','button');view.tabIndex=0;
  view.setAttribute('aria-label',t.on);
  view.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();view.click()}};
  view.onclick = function () { if (!eng.state.on) startCam(); else minimize(!root.classList.contains('min')); };
  setBadge(t.on);
  setErr(t.need);
  renderRows(0, false, false, '');

  /* ---------- 调试 / 测试口 ---------- */
  window.__MOTION = {
    open: startCam, eng: eng,
    cal: recenter,
    state: function () {
      var s = eng.state;
      return {
        run: s.on, walking: walking, inverted: inverted, base: state.base&&state.base.mid, gate: s.gate.on, gateIdx: s.gate.handIdx, sigil: s.scribble.sigil,
        drawn: drawn, trLen: s.scribble.trail.length, yawTurn: turn, arm: s.arms.ampRawL,
        hands: s.handsOut.length, pose: !!s.pose, fps: s.fps, fire: s.fire.count
      };
    },
    setLandmarks: function (p, h) { eng.feed(p, h, performance.now()); },
    test: function (p, h, aspect) {
      if(aspect>0)ratio=aspect;
      eng.feed(p, h, performance.now());
      var s = eng.state;
      return { gate: s.gate.on, sigil: s.scribble.sigil, trLen: s.scribble.trail.length, drawn: drawn, yaw: turn, arm: s.arms.ampRawL };
    },
    classify: function (pts) {
      var P = pts.map(function (p) { return { x: p[0], y: p[1] }; });
      return MotionCore.classifyShape(P);
    },
    reset: function () {
      eng.reset();clear(true);drawn='';lastSigCount=eng.state.scribble.sigilCount;
    }
  };
})();

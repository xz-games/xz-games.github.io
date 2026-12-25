const fs=require('fs');const P=process.argv[2];let s=fs.readFileSync(P,'utf8');
const r=(a,b,t)=>{if(!s.includes(a)){console.log('MISS '+t);process.exitCode=1;return;} s=s.replace(a,b);console.log('ok '+t);};

// 1) 手机上点屏幕也能跳过这段一镜到底（原来只认键盘/虚拟键，手机点空白没反应）
r("  function cineTick(dt) {\n    const c = T.cine;\n    c.t += dt;\n    if (pressed.size > 0 || (c.t >= c.dur)) { cineEnd(); return; }\n    if (vpressed.size > 0) cineEnd();\n  }",
`  function cineTick(dt) {
    const c = T.cine;
    c.t += dt;
    if (pressed.size > 0 || cineTap || (c.t >= c.dur)) { cineEnd(); return; }
    if (vpressed.size > 0) cineEnd();
  }
  /* 手机上没键盘：点一下屏幕任意位置就跳过。开演 0.6s 内不认，免得"刚点进去就跳过" */
  let cineTap = false;
  (function () {
    const tap = () => { if (T.cine && T.cine.on && T.cine.t > 0.6) cineTap = true; };
    window.addEventListener('pointerdown', tap, true);
    window.addEventListener('touchstart', tap, { capture: true, passive: true });
  })();`, 'tap skip');

// 2) cineEnd 复位
r("  function cineEnd() { T.cine.on = false; T.cine.done = true; pressed.clear(); vpressed.clear(); cineHud(false); }",
  "  function cineEnd() { T.cine.on = false; T.cine.done = true; cineTap = false; pressed.clear(); vpressed.clear(); cineHud(false); }", 'reset');

// 3) 提示文案改成「点屏幕」
r("      ctx.fillText(settings.lang === 'en' ? 'any key to skip' : '按任意键跳过', VW - 22, VH - 20);",
  "      ctx.fillText(settings.lang === 'en' ? 'tap or press any key to skip' : '点一下屏幕（或按任意键）跳过', VW - 22, VH - 20);", 'hint text');
fs.writeFileSync(P,s);

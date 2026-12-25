'use strict';
// ── 像素外观模块：六位骑士的独立造型 + 十五种敌人的独立剪影 ──────────────────
// 画法统一走主程序的世界像素网格（ctx 在 beginPixelWorld 之后就是半分辨率画布 pctx），
// 所以这里只用整像素填充 + 少量弧线，缩放后和场景一样有像素颗粒感。
// 不碰任何数值/判定，只替换 drawPlayer / drawEnemy 两个绘制函数。
(() => {
  const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const tri = (c, pts) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); };
  const el = (c, x, y, rx, ry) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  const glowDot = (col, x, y, r) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; el(col, x, y, r, r); ctx.restore(); };
  const mix = (a, b, t) => {   // '#rrggbb' 线性混色
    const p = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const A = p(a), B = p(b);
    return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
  };
  const shade = (c, k) => mix(c, k < 0 ? '#05070d' : '#ffffff', Math.abs(k));

  // ════════════════════════════════════════════════════════════════════════
  //  一、玩家：六位骑士
  // ════════════════════════════════════════════════════════════════════════
  function drawKnight(actor) {
    if (!actor) actor = player;
    const sx = Math.round(actor.x - camera.x), sy = Math.round(actor.y - camera.y);
    if (actor.invT > 0 && Math.floor(actor.invT * 20) % 2 === 0) return;
    const C = (window.knightLook ? window.knightLook() : CH());
    const S = C.skin, style = S.style, gear = S.gear || 'plain';
    const f = Math.cos(aimAngle(actor)) >= 0 ? 1 : -1;
    const now = performance.now(), tt = now * .004;
    const walking = actor.grounded && Math.abs(actor.vx) > 30;
    const stride = walking ? Math.sin(now * .018) : 0, st = Math.round(stride * 6);
    const liftL = Math.max(0, stride) * 4, liftR = Math.max(0, -stride) * 4;
    const sway = Math.sin(tt) * 2;
    // 体型骨架：lean 细高 / mid 均衡 / heavy 宽厚
    const B = S.build === 'lean' ? { bw: 10, sw: 22, legH: 24, torsoH: 33, shY: 47, shH: 15 }
      : S.build === 'heavy' ? { bw: 19, sw: 37, legH: 18, torsoH: 37, shY: 51, shH: 23 }
      : { bw: 14, sw: 28, legH: 21, torsoH: 34, shY: 48, shH: 16 };
    const BW = B.bw, SW = B.sw, legH = B.legH, torsoH = B.torsoH, topY = sy - legH - torsoH, shY = sy - B.shY;

    // 残影（用角色自己的辉光色）
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const e of actor === player ? echoes : []) {
      const k = Math.max(0, 1 - e.t / e.life);
      const ex = Math.round(e.x - camera.x), ey0 = Math.round(e.y - camera.y - 72);
      const g = ctx.createLinearGradient(ex, ey0, ex, ey0 + 72);
      g.addColorStop(0, `rgba(${S.echo},${k * .42})`); g.addColorStop(.55, `rgba(${S.echo},${k * .2})`); g.addColorStop(1, `rgba(${S.echo},0)`);
      ctx.fillStyle = g; ctx.fillRect(ex - 8, ey0, 16, 72);
    }
    ctx.restore();
    // 脚下光
    ctx.save(); const rg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 52);
    rg.addColorStop(0, `rgba(${S.echo},.26)`); rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg; ctx.fillRect(sx - 52, sy - 20, 104, 40); ctx.restore();

    // ── 背后装饰（披风 / 围巾 / 羽饰），一律用朝向镜像
    ctx.save(); ctx.translate(sx, 0); ctx.scale(f, 1); ctx.translate(-sx, 0);
    const bx = sx - f * 2;   // 背后方向
    if (style === 'scout') {
      // 游侠：向后飘的破边短披风 + 长围巾
      const wv = Math.sin(tt * 2.1) * 3;
      tri(shade(S.cape, .1), [bx, topY + 4, bx - f * 26 + wv, topY + 14, bx - f * 38 + wv * 2, sy - 26 + wv, bx - f * 20 + wv, sy - 30, bx, sy - 16]);
      tri(shade(S.cape, .32), [bx, topY + 8, bx - f * 20 + wv, topY + 16, bx - f * 28 + wv * 2, sy - 34, bx - f * 8, sy - 26]);
      R(S.trim, bx - f * 30 + wv * 2, sy - 29 + wv, 5, 2);
    } else if (style === 'sage') {
      // 术士：拖到脚边的长袍后摆 + 细长飘带
      tri(shade(S.tabard, -.15), [bx, topY + 2, bx - f * 24 + sway, sy - 20, bx - f * 34 + sway * 2, sy - 2, bx - f * 6, sy - 1]);
      tri(shade(S.tabard, .18), [bx, topY + 6, bx - f * 16 + sway, sy - 22, bx - f * 24 + sway * 2, sy - 4, bx - f * 4, sy - 6]);
      R(S.emblem, bx - f * 26 + sway * 2, sy - 6, 5, 2);
      // 两条在身后飘的符文飘带
      for (let i = 0; i < 2; i++) {
        const wy = topY + 10 + i * 10 + Math.sin(tt * 2.4 + i) * 3;
        R(S.trim, bx - f * (18 + i * 6), wy, 10, 2);
        glowDot(`rgba(${S.echo},.8)`, bx - f * (28 + i * 6), wy + 1, 2);
      }
    } else if (style === 'aegis') {
      // 重装：厚实的落地大披风（金边）
      tri(S.cape, [sx - SW + 4, shY - 4, sx - SW - 16 - sway, sy - 4, sx - SW - 4 - sway, sy, sx - BW + 6, topY + 6]);
      R(S.trim, sx - SW - 15 - sway, sy - 5, SW + 8, 2);
      tri(shade(S.cape, .18), [sx - SW + 4, shY, sx - SW - 10 - sway, sy - 10, sx - SW - 2 - sway, sy - 6, sx - BW + 4, sy - 22]);
    } else {
      // 苍蓝 / 霜誓 / 赤誓：经典大披风（各自配色）
      tri(S.cape, [sx - BW - 2, shY - 2, sx - SW - 10 - sway, sy - 2, sx - SW + 2 - sway, sy, sx - 4, sy - 16, sx + BW - 4, shY - 2]);
      tri(`rgba(${S.capeIn},.34)`, [sx - BW, shY, sx - SW - 4 - sway, sy - 8, sx - SW + 4 - sway, sy - 4, sx - 8, sy - 18]);
    }
    ctx.restore();

    // ── 腿 / 靴 / 长袍下摆（按朝向分前后）
    const legX = (side) => side === -1 ? sx - BW + 2 + st : sx + BW - 10 - st;
    const drawLeg = (side) => {
      const lx = legX(side), lf = side === -1 ? liftL : liftR;
      if (style === 'aegis') {
        R(S.armD, lx - 2, sy - legH, 12, legH - 8);
        R(S.armM, lx - 3, sy - legH + 2, 14, 5);                  // 膝甲
        R(S.trim, lx - 2, sy - legH + 6, 12, 2);
        R(S.boot, lx - 3, sy - 8 - lf, 15, 8); R(S.bootTop, lx - 3, sy - 8 - lf, 15, 2);
      } else if (style === 'sage') {
        R(shade(S.tabard, -.25), lx + 1, sy - legH + 2, 9, legH - 6);
        R(S.boot, lx, sy - 6 - lf, 12, 6); R(S.bootTop, lx, sy - 6 - lf, 12, 2);
      } else if (style === 'scout') {
        R(S.armD, lx + 1, sy - legH, 8, legH - 8);
        R(S.trim, lx + 1, sy - legH + 8, 8, 2);                   // 绑腿
        R(S.boot, lx, sy - 7 - lf, 11, 7); R(S.bootTop, lx, sy - 7 - lf, 11, 2);
      } else {
        R(S.armD, lx, sy - legH, 10, legH - 6);
        R(S.boot, lx - 1, sy - 6 - lf, 13, 6); R(S.bootTop, lx - 1, sy - 6 - lf, 13, 2);
      }
    };
    drawLeg(-f); drawLeg(f);
    if (style === 'sage') {   // 长袍下摆盖住大腿
      R(S.tabard, sx - BW - 4, sy - legH - 2, BW * 2 + 8, 12);
      R(S.trim, sx - BW - 4, sy - legH + 9, BW * 2 + 8, 2);
      R(S.emblem, sx - 2, sy - legH + 4, 4, 6);
    }

    // ── 躯干
    R(S.armD, sx - BW, topY, BW * 2, torsoH);
    R(S.armM, sx - BW, topY, BW * 2 - 3, torsoH - 5);
    R(S.armL, sx - BW + 1, topY + 2, Math.max(4, Math.round(BW * .38)), torsoH - 8);
    R(S.armD, sx + BW - 4, topY + 1, 4, torsoH);
    if (style === 'aegis') {          // 金甲胸甲板 + 腰带扣
      R(shade(S.armL, .18), sx - BW + 3, topY + 4, BW * 2 - 10, 9);
      R(S.trim, sx - BW, topY + torsoH - 8, BW * 2, 4);
      R(shade(S.trim, .2), sx - 4, topY + torsoH - 10, 8, 8);
      R(S.tabard, sx - 2, topY + torsoH, 4, legH + 2);          // 垂下来的前摆
    } else if (style === 'sage') {    // 术士：胸口一颗会呼吸的魔晶
      const pu = .55 + .45 * Math.sin(tt * 3);
      R(S.tabard, sx - BW, topY, BW * 2, torsoH);
      R(S.armM, sx - BW, topY, BW * 2 - 4, 10);
      R(S.trim, sx - BW, topY + torsoH - 12, BW * 2, 2);
      R(S.trim, sx - BW, topY + torsoH - 4, BW * 2, 2);
      el(S.armD, sx, topY + 15, 5, 6);
      glowDot(`rgba(${S.echo},${.75 + pu * .25})`, sx, topY + 15, 3.2);
      R('#ffffff', sx - 1, topY + 12, 2, 2);
    } else if (style === 'scout') {   // 游侠：交叉皮带 + 绿领巾
      R(S.tabard, sx - BW, topY, BW * 2, torsoH);
      ctx.strokeStyle = shade(S.boot, .25); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx - BW + 2, topY + 3); ctx.lineTo(sx + BW - 2, topY + torsoH - 10);
      ctx.moveTo(sx + BW - 2, topY + 3); ctx.lineTo(sx - BW + 2, topY + torsoH - 10); ctx.stroke();
      R(S.trim, sx - BW, topY + torsoH - 10, BW * 2, 3);
    } else {                          // 经典三骑士
      R(S.tabard, sx - BW + 3, topY + 2, BW * 2 - 6, torsoH - 6);
      R(S.trim, sx - BW, topY + torsoH - 8, BW * 2, 4);
      R(S.trimD, sx - 3, topY + torsoH - 8, 6, 4);
      R(S.emblem, sx - 2, topY + torsoH - 2, 4, legH - 2);     // 甲裙垂带
    }

    // ── 肩甲（每种风格形状不同）
    for (const s of [-1, 1]) {
      if (style === 'aegis') {        // 巨型塔肩 + 金边 + 尖顶
        R(S.armM, sx + (s > 0 ? SW - 14 : -SW), shY - 6, 14, 15);
        R(S.armL, sx + (s > 0 ? SW - 14 : -SW), shY - 6, 14, 4);
        R(S.trim, sx + (s > 0 ? SW - 4 : -SW), shY - 4, 4, 12);
        tri(shade(S.armL, .2), [sx + s * (SW - 8), shY - 6, sx + s * (SW - 1), shY - 16, sx + s * (SW + 1), shY - 6]);
      } else if (style === 'sage') {  // 圆润法袍肩 + 浮空魔晶
        el(S.armM, sx + s * (SW - 6), shY + 2, 7, 7);
        el(S.armL, sx + s * (SW - 8), shY - 1, 3, 3);
        const fy = Math.sin(tt * 2.2 + s) * 2;
        tri(S.trim, [sx + s * (SW + 2), shY - 6 + fy, sx + s * (SW + 5), shY - 12 + fy, sx + s * (SW + 8), shY - 6 + fy, sx + s * (SW + 5), shY + fy]);
        glowDot(`rgba(${S.echo},.55)`, sx + s * (SW + 5), shY - 6 + fy, 3);
      } else if (style === 'scout') { // 轻皮甲小肩
        el(S.armM, sx + s * (SW - 6), shY + 2, 6, 5);
        el(S.armL, sx + s * (SW - 7), shY, 2.5, 2.5);
        R(S.trim, sx + s * (SW - 2) - (s > 0 ? 2 : 0), shY, 2, 8);
      } else {
        tri(S.armM, [sx + s * (BW - 2), shY, sx + s * SW, shY + 5, sx + s * (SW - 3), shY + 16, sx + s * (BW - 2), shY + 13]);
        tri(S.hi, [sx + s * (BW - 2), shY, sx + s * SW, shY + 5, sx + s * (SW - 1), shY + 8, sx + s * (BW - 2), shY + 3]);
        R(S.trim, sx + s * (SW - 3) - (s > 0 ? 3 : 0), shY + 5, 3, 11);
        if (style === 'horn') tri(S.horn, [sx + s * (SW - 4), shY + 4, sx + s * (SW + 5), shY - 10, sx + s * (SW - 1), shY + 6]);
      }
    }

    // ── 头部（六种完全不同的头型）
    const HY = topY - 20 + (style === 'aegis' ? 1 : style === 'scout' ? 2 : 0);
    const hx = sx, eyeGlow = (ex, ey, w, h) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; R(`rgba(${S.eye},.95)`, ex, ey, w, h); ctx.restore(); };
    if (style === 'scout') {
      // 兜帽游侠：尖顶兜帽 + 遮脸布 + 一片叶形领巾
      tri(S.helm, [hx - 13, HY + 22, hx - 11, HY + 6, hx - 2, HY - 6, hx + 3, HY - 9, hx + 12, HY + 5, hx + 13, HY + 22]);
      tri(S.helmTop, [hx - 11, HY + 7, hx - 2, HY - 5, hx + 1, HY - 6, hx + 5, HY + 2, hx - 6, HY + 5]);
      R(shade(S.helm, -.25), hx - 10, HY + 8, 20, 12);
      R(S.tabard, hx - 9, HY + 13, 18, 8);                      // 面巾
      R(S.trim, hx - 9, HY + 13, 18, 2);
      eyeGlow(hx + f * 2 - 5, HY + 10, 5, 2); eyeGlow(hx + f * 2 + 1, HY + 10, 5, 2);
      R(S.helm, hx - 1, HY - 12, 3, 4);                         // 帽尖小羽
      tri(S.plume2, [hx + f * 1, HY - 11, hx - f * 9, HY - 19, hx - f * 3, HY - 9]);
    } else if (style === 'sage') {
      // 术士：宽檐尖帽 + 帽檐下两点魔光 + 帽尖弯钩
      R(shade(S.helm, -.2), hx - 13, HY + 9, 26, 4);
      R(S.helm, hx - 13, HY + 9, 26, 2);
      tri(S.helm, [hx - 10, HY + 10, hx - 4, HY - 12, hx + 3, HY - 20, hx + 8, HY - 12, hx + 10, HY + 10]);
      tri(S.helmTop, [hx - 4, HY - 12, hx + 3, HY - 20, hx + 6, HY - 10, hx, HY - 2]);
      R(S.trim, hx - 10, HY + 7, 20, 2);
      R('#070912', hx - 9, HY + 13, 18, 9);
      eyeGlow(hx - 6, HY + 16, 5, 3); eyeGlow(hx + 1, HY + 16, 5, 3);
      // 帽尖垂挂的魔晶
      const cw = Math.sin(tt * 2) * 2;
      tri(S.trim, [hx + 3 + cw, HY - 22, hx + 6 + cw, HY - 27, hx + 9 + cw, HY - 22, hx + 6 + cw, HY - 17]);
      glowDot(`rgba(${S.echo},.7)`, hx + 6 + cw, HY - 22, 3);
    } else if (style === 'aegis') {
      // 重装：平顶桶盔 + 金冠 + 横缝面罩
      R(S.helm, hx - 14, HY + 2, 28, 22); R(S.helmTop, hx - 14, HY + 2, 28, 4);
      R(S.trim, hx - 15, HY + 5, 30, 2);
      for (const dx of [-11, -4, 3, 10]) R(S.horn, hx + dx, HY - 4, 3, 7);   // 冠齿
      R(S.horn, hx - 13, HY - 2, 26, 3);
      R('#0a0808', hx - 12, HY + 11, 24, 3);                    // 横缝
      R('#0a0808', hx - 3, HY + 11, 6, 8);                      // 竖缝
      eyeGlow(hx + f * 4 - 4, HY + 12, 8, 2);
      for (let i = 0; i < 3; i++) R(S.helmTop, hx - 5 + i * 4, HY + 20, 2, 3);
    } else if (style === 'crest') {
      // 苍蓝：经典圆盔 + 蓝盔缨
      R(S.helm, hx - 12, HY, 24, 21); R(S.helmTop, hx - 12, HY, 24, 4);
      R('#0a1120', hx - 10, HY + 8, 20, 8);
      eyeGlow(hx - 7, HY + 10, 5, 3); eyeGlow(hx + 2, HY + 10, 5, 3);
      R(S.helmTop, hx - 8, HY + 18, 16, 3); R(S.hi, hx - 12, HY + 4, 3, 14);
      tri(S.plume, [hx - 3, HY, hx + 3, HY, hx - 2 - f * 4, HY - 15, hx - 9 - f * 4, HY - 12]);
      tri(S.plume2, [hx - 3, HY, hx + 1, HY, hx - 3 - f * 4, HY - 14]);
    } else if (style === 'hood') {
      // 霜誓：尖兜帽 + 冰晶冠
      tri(S.helm, [hx - 13, HY + 20, hx - 12, HY + 4, hx - 3, HY - 9, hx + 3, HY - 12, hx + 12, HY + 3, hx + 13, HY + 20]);
      tri(S.helmTop, [hx - 12, HY + 5, hx - 3, HY - 8, hx + 2, HY - 10, hx + 6, HY - 2, hx - 6, HY + 2]);
      R('#050a14', hx - 10, HY + 7, 20, 10);
      eyeGlow(hx - 6, HY + 11, 6, 3); eyeGlow(hx + 1, HY + 11, 6, 3);
      for (const s of [-1, 1]) tri(`rgba(${S.echo},.92)`, [hx + s * 4, HY - 9, hx + s * 12, HY - 26, hx + s * 8, HY - 7]);
    } else {
      // 赤誓：双角重盔
      R(S.helm, hx - 14, HY + 2, 28, 20); R(S.helmTop, hx - 14, HY + 2, 28, 4);
      for (const s of [-1, 1]) tri(S.horn, [hx + s * 11, HY + 7, hx + s * 20, HY + 9, hx + s * 25, HY - 11, hx + s * 16, HY - 6]);
      R('#0a0507', hx - 12, HY + 9, 24, 9);
      eyeGlow(hx - 8, HY + 12, 6, 3); eyeGlow(hx + 2, HY + 12, 6, 3);
      for (let i = 0; i < 3; i++) R(S.helmTop, hx - 5 + i * 4, HY + 18, 2, 3);
      R(S.trim, hx - 15, HY + 6, 2, 15);
    }
    // 朝向面甲条 + 眨眼（所有头型通用，保证能看出面朝哪边）
    const blink = now % 4200 < 130;
    R('#09121d', hx - 10, HY + 9, 20, 7);
    R(`rgb(${S.eye})`, hx + f * 4 - 3, HY + 11, 7, blink ? 1 : 3);
    R(S.helmTop, hx + f * 10 - (f > 0 ? 0 : 3), HY + 7, 3, 10);
    R(S.trim, hx + f * 10 - (f > 0 ? 0 : 3), HY + 6, 4, 2);

    // ── 战衣档位（轮廓变化）：猎锋 = 背后双羽 + 额带；星耀 = 星环 + 肩浮晶 + 披风星点
    if (gear === 'hunter') {
      for (let i = 0; i < 2; i++) {
        const px = hx - f * (10 + i * 5), py = HY - 4 - i * 6, wv = Math.sin(tt * 3 + i) * 2;
        tri(S.trim, [px, py + 8, px - f * (12 + i * 4) + wv, py - 4 - i * 2, px - f * 4 + wv, py + 1]);
        R(shade(S.trim, -.25), px - f * (8 + i * 3) + wv, py + 2, 6, 1);
      }
      R(S.trim, hx - 12, HY + 4, 24, 2);
    } else if (gear === 'star') {
      const cy = HY - 12 + Math.sin(tt * 2) * 1.5;
      ctx.save(); ctx.strokeStyle = `rgba(${S.echo},.9)`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(hx, cy, 16, 4.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      for (let i = 0; i < 3; i++) {
        const a = now * .002 + i * 2.1, gx = hx + Math.cos(a) * 16, gy = cy + Math.sin(a) * 4.5;
        R('#ffffff', gx - 1, gy - 1, 2, 2); glowDot(`rgba(${S.echo},.8)`, gx, gy, 2.6);
      }
      for (const s of [-1, 1]) { const fy = Math.sin(tt * 2.4 + s) * 2; R(S.trim, sx + s * (SW + 4), shY - 8 + fy, 3, 3); glowDot(`rgba(${S.echo},.7)`, sx + s * (SW + 5), shY - 6 + fy, 2.4); }
    }

    // ── 手臂 + 武器
    const aim = aimAngle(actor), drawing = mouse.aiming ? Math.min(1, mouse.aimT * 5) : 0;
    const armR = style === 'aegis' ? 12 : style === 'scout' ? 8 : 10;
    const handX = sx + Math.cos(aim) * (20 - drawing * 5), handY = sy - 52 + Math.sin(aim) * (20 - drawing * 5);
    ctx.strokeStyle = S.armD; ctx.lineWidth = armR; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx + f * 12, sy - B.shY + 2); ctx.lineTo(handX, handY); ctx.stroke();
    ctx.strokeStyle = S.armL; ctx.lineWidth = armR * .5;
    ctx.beginPath(); ctx.moveTo(sx + f * 12, sy - B.shY); ctx.lineTo(handX, handY - 1); ctx.stroke();
    ctx.lineCap = 'butt';
    const ang = aim, hx2 = sx + Math.cos(ang) * 20, hy2 = sy - 52 + Math.sin(ang) * 20;
    // 武器配色：用角色自己的颜色，不再六人同色（combat-art.js 直接读 CH().skin.edge/metal/gold/dark）
    combatArt.weapon(hx2, hy2, ang, actor.practice);

    // ── 风格专属道具
    if (style === 'aegis' && !actor.shellUp) {
      // 重装：背后/身侧的巨塔盾（比护盾壳更像实体装备）
      const bx2 = sx - f * (SW + 2), ty = sy - B.shY - 8;
      R(S.armM, bx2 - 7, ty, 14, 42); R(S.armL, bx2 - 7, ty, 14, 5);
      R(S.trim, bx2 - 8, ty, 16, 2); R(S.trim, bx2 - 8, ty + 40, 16, 2);
      R(S.trim, bx2 - 1, ty + 8, 3, 26); R(S.trim, bx2 - 5, ty + 16, 11, 3);
      tri(shade(S.armM, -.3), [bx2 - 7, ty + 42, bx2 + 7, ty + 42, bx2, ty + 50]);
    } else if (style === 'sage') {
      // 术士：身后悬浮法阵（三段转动的弧线）
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const rcy = sy - 50, rr = 30 + Math.sin(tt * 2) * 1.5;
      ctx.strokeStyle = `rgba(${S.echo},.55)`; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const a = now * .0016 + i * 2.094; ctx.beginPath(); ctx.arc(sx, rcy, rr, a, a + 1.2); ctx.stroke(); }
      ctx.strokeStyle = `rgba(${S.echo},.3)`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(sx, rcy, rr - 7, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // ── 护盾「壳」（只挡正面弹，逻辑不变；重装的壳更方正）
    if (actor.shellUp || actor.gHitT > 0 || actor.shellBreakT > 0) {
      const hit = actor.gHitT / .26, brk = actor.shellBreakT / .9;
      const gain = actor.shellUp ? 1 : Math.max(hit, brk);
      const cx = sx + f * 34, cy = sy - 46, col = S.echo;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      const a0 = f > 0 ? -Math.PI * .5 : Math.PI * .5, a1 = f > 0 ? Math.PI * .5 : Math.PI * 1.5;
      ctx.ellipse(cx, cy, 22 + hit * 16, 70 + hit * 10, 0, a0, a1);
      const sg = ctx.createLinearGradient(cx - f * 22, cy, cx + f * 26, cy);
      sg.addColorStop(0, `rgba(${col},${.05 * gain})`); sg.addColorStop(.7, `rgba(${col},${.3 * gain})`); sg.addColorStop(1, `rgba(${col},${.72 * gain})`);
      ctx.fillStyle = sg; ctx.fill();
      ctx.strokeStyle = `rgba(${col},${.95 * gain})`; ctx.lineWidth = 2 + hit * 2; ctx.stroke();
      ctx.restore();
    }
  }
  drawPlayer = drawKnight;

  // ════════════════════════════════════════════════════════════════════════
  //  二、敌人：十五种独立剪影
  // ════════════════════════════════════════════════════════════════════════
  const TINT = { husk: '255,60,80', charger: '255,122,53', caster: '180,120,255', imp: '255,95,168', brute: '255,59,87', boss: '255,47,77',
    wing: '200,140,255', hex: '145,165,255', skyshot: '150,212,255', vigil: '160,205,255', limb: '255,180,95', bell: '255,208,115',
    wraith: '175,230,255', mortar: '255,165,90', boss2: '170,220,255', warden: '160,205,255', oath: '255,157,176', golem: '255,176,112',
    frostfang: '191,234,255', brood: '211,155,255', ferryman: '159,208,255' };

  function drawEnemyShape(e) {
    const sx = Math.round(e.x - camera.x + clamp((e.vx || 0) * .01, -7, 7)), sy = Math.round(e.y - camera.y);
    const w = e.w, h = e.h, k = e.k, f = e.face >= 0 ? 1 : -1;
    const tele = e.state === 'tele';
    const pulse = tele ? (.5 + .5 * Math.sin(performance.now() * .03)) : 0;
    const t = e.t || 0;
    let tint = TINT[k] || '255,60,80';
    if (tele && e.telc) tint = e.telc;
    const flash = e.flash > 0;
    const F = c => flash ? mix(c, '#fff3f6', .55) : c;
    const out = `rgba(${tint},${tele ? .45 + pulse * .45 : .32})`;
    const outline = () => { ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.stroke(); };
    const body = c => { ctx.fillStyle = F(c); ctx.fill(); };
    const top = sy - h, cxm = sx, base = sy;

    // —— 通用前奏：地面投影 / 浮空落点 / 出手预警光 / 灼烧 / Boss 光环 / 预警柱 / 影子
    if (e.state === 'leap') {
      const kk = clamp(1 - Math.abs(e.y - e.homeY) / 300, .1, 1), gx = e.x - camera.x, gy = e.homeY - camera.y;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      el(`rgba(255,180,110,${.08 + .14 * kk})`, gx, gy, 58 * (1.2 - .3 * kk), 13);
      ctx.strokeStyle = `rgba(255,210,155,${.26 + .34 * kk})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(gx, gy, 68 * (1.3 - .52 * kk), 17 * (1.3 - .52 * kk), 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (e.burnT > 0) {
      const bk = clamp(e.burnT / 5.2, 0, 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let bi = 0; bi < 4; bi++) {
        const ph2 = performance.now() * .011 + bi * 1.7 + e.x * .02, bx2 = sx + Math.sin(ph2) * w * .42, by2 = sy - 4;
        const fh = (h * .58 + 18) * (bk * .7 + .4) * (.7 + .3 * Math.abs(Math.sin(ph2 * 1.3)));
        const lg2 = ctx.createLinearGradient(bx2, by2, bx2, by2 - fh);
        lg2.addColorStop(0, 'rgba(255,238,190,.9)'); lg2.addColorStop(.45, 'rgba(255,135,45,.55)'); lg2.addColorStop(1, 'rgba(255,60,10,0)');
        ctx.fillStyle = lg2; ctx.beginPath(); ctx.moveTo(bx2 - w * .24, by2); ctx.quadraticCurveTo(bx2, by2 - fh, bx2 + w * .24, by2); ctx.fill();
      }
      ctx.restore();
    }
    if (e.boss) {
      const ph = e.phase || 1, pc = ph >= 3 ? '255,120,90' : ph >= 2 ? '255,80,110' : '255,160,170';
      const rr = w * .95 + Math.sin(performance.now() * .004) * 4;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const rg0 = ctx.createRadialGradient(sx, sy, 6, sx, sy, rr);
      rg0.addColorStop(0, `rgba(${pc},.26)`); rg0.addColorStop(1, 'transparent');
      ctx.fillStyle = rg0; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
      ctx.strokeStyle = `rgba(${pc},${.3 + pulse * .3})`; ctx.lineWidth = 2;
      for (let i = 0; i < ph; i++) { ctx.beginPath(); ctx.ellipse(sx, sy, rr - i * 9, (rr - i * 9) * .34, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    if (tele) {
      ctx.save(); const rg = ctx.createRadialGradient(sx, sy - h * .5, 2, sx, sy - h * .5, e.reach * .8);
      rg.addColorStop(0, `rgba(${tint},${.16 + pulse * .26})`); rg.addColorStop(1, 'transparent');
      ctx.fillStyle = rg; ctx.fillRect(sx - e.reach, sy - h - e.reach, e.reach * 2, e.reach * 2 + h); ctx.restore();
      if (e.boss || e.mini) {
        const bah = clamp((e.y - player.y) + 240, 360, 560), bw = Math.max(e.reach * .44, 40);
        const bg = ctx.createLinearGradient(sx, sy, sx, sy - bah);
        bg.addColorStop(0, `rgba(${tint},${.22 + pulse * .26})`); bg.addColorStop(.5, `rgba(${tint},${.10 + pulse * .15})`); bg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(sx - bw, sy); ctx.lineTo(sx - bw * .55, sy - bah); ctx.lineTo(sx + bw * .55, sy - bah); ctx.lineTo(sx + bw, sy); ctx.closePath(); ctx.fill();
      }
    }
    const shy = e.fly ? (e.homeY - camera.y) : sy + 2;
    // 背光衬边 + 接触光池：暗场里怪不再是「贴在黑底上的一块颜色」
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    el('rgba(108,148,204,.075)', sx, sy - h * .5, w * .92, h * .6);
    if (!e.fly) el(`rgba(${tint},${(.10 + pulse * .08).toFixed(3)})`, sx, shy + 2, w * 1.15, 11);
    ctx.restore();
    el(`rgba(0,0,0,${e.fly ? .35 : .5})`, sx, shy, w * (e.fly ? .5 : .7), 6);
    // 飞行怪的光晕
    if (e.fly) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const hg = ctx.createRadialGradient(sx, sy - h * .5, 2, sx, sy - h * .5, w * 1.2); hg.addColorStop(0, `rgba(${tint},.22)`); hg.addColorStop(1, 'transparent'); ctx.fillStyle = hg; ctx.fillRect(sx - w * 1.2, sy - h * .5 - w * 1.2, w * 2.4, w * 2.4); ctx.restore(); }

    const eye = (x, y, r, col) => { glowDot(col || e.glow, x, y, tele ? r + 1.4 : r); };

    // ══════ 各种敌人 ══════
    if (k === 'husk') {
      // 腐躯：佝偻的行尸，前伸双臂 + 垂下的头
      const sw = Math.sin(t * 6) * 2;
      ctx.lineCap = 'round';
      for (const dx of [-7, 7]) { ctx.strokeStyle = F('#3a1622'); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cxm + dx, sy - 16); ctx.lineTo(cxm + dx + (dx < 0 ? -2 : 2) + sw * (dx < 0 ? 1 : -1), sy - 1); ctx.stroke(); }
      ctx.lineCap = 'butt';
      ctx.fillStyle = F(e.color); ctx.beginPath();
      ctx.moveTo(cxm - 11, sy - 14); ctx.quadraticCurveTo(cxm - 14, sy - h * .62, cxm - 5, top + 10);
      ctx.lineTo(cxm + 8, top + 10); ctx.quadraticCurveTo(cxm + 16, sy - h * .5, cxm + 10, sy - 14); ctx.closePath(); ctx.fill(); outline();
      // 肋骨条纹
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cxm - 8, sy - 20 - i * 7); ctx.lineTo(cxm + 7, sy - 22 - i * 7); ctx.stroke(); }
      // 前伸的双臂
      ctx.strokeStyle = F(mix(e.color, '#000000', .25)); ctx.lineWidth = 5;
      for (const s2 of [0, 1]) { ctx.beginPath(); ctx.moveTo(cxm + f * 6, sy - h * .62 + s2 * 3); ctx.lineTo(cxm + f * (22 + s2 * 4), sy - h * .5 + s2 * 6 + sw * .6); ctx.stroke(); }
      // 垂着的头 + 一只亮眼
      el(F(mix(e.color, '#c9405a', .4)), cxm + f * 7, top + 9, 8, 8);
      R('#12060a', cxm + f * 3, top + 8, 11, 4);
      eye(cxm + f * 7, top + 10, 2.4);
    } else if (k === 'charger') {
      // 狂徒：前倾的冲锋者，双角 + 肩刺 + 身后拖尾
      const run = Math.abs(e.vx || 0) > 60 ? Math.sin(t * 16) : 0;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { R(`rgba(${tint},${.25 - i * .06})`, sx - f * (16 + i * 8 + run * 3), sy - h * (.35 + i * .1), 10, 3); }
      ctx.restore();
      R(F('#2a0f0c'), sx - 9 + run * 3, sy - 18, 7, 18); R(F('#2a0f0c'), sx + 4 - run * 3, sy - 18, 7, 18);
      ctx.fillStyle = F(e.color); ctx.beginPath();
      ctx.moveTo(sx - 15, sy - 14); ctx.quadraticCurveTo(sx - f * 18, sy - h * .7, sx - f * 6, top + 6);
      ctx.lineTo(sx + f * 10, top + 6); ctx.quadraticCurveTo(sx + f * 20, sy - h * .5, sx + f * 15, sy - 14); ctx.closePath(); ctx.fill(); outline();
      // 双角（朝前顶）
      tri(F('#e8d7c2'), [sx + f * 4, top + 8, sx + f * 26, top + 14, sx + f * 8, top + 2]);
      tri(F('#e8d7c2'), [sx - f * 4, top + 6, sx + f * 14, top - 4, sx + f * 8, top + 10]);
      // 背刺
      for (let i = 0; i < 3; i++) tri(F(mix(e.color, '#ffd7a0', .4)), [sx - f * (12 + i * 1), top + 12 + i * 8, sx - f * 24, top + 8 + i * 8, sx - f * 13, top + 19 + i * 8]);
      R('#160606', sx + f * 6 - 6, top + 9, 12, 4);
      eye(sx + f * 6, top + 11, 2.6);
    } else if (k === 'caster') {
      // 祭徒：无腿的漂浮长袍 + 尖帽 + 法球
      const bob = Math.sin(t * 3) * 3;
      ctx.fillStyle = F(e.color); ctx.beginPath();
      ctx.moveTo(sx - 14, sy - 6 + bob); ctx.lineTo(sx - 11, sy - h * .6 + bob); ctx.quadraticCurveTo(sx, top - 4 + bob, sx + 11, sy - h * .6 + bob); ctx.lineTo(sx + 14, sy - 6 + bob);
      ctx.quadraticCurveTo(sx, sy + 2 + bob, sx - 14, sy - 6 + bob); ctx.fill(); outline();
      // 袍摆的紫色火苗
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const fx2 = sx - 8 + i * 8, fy = sy - 2 + bob + Math.sin(t * 8 + i) * 2; el(`rgba(${tint},.55)`, fx2, fy, 4, 3); }
      ctx.restore();
      tri(F(mix(e.color, '#c9a8ff', .35)), [sx - 11, top + 8 + bob, sx + 1, top - 18 + bob, sx + 12, top + 8 + bob]);
      R(S_dark(), sx - 8, top + 8 + bob, 16, 6);
      eye(sx - 4, top + 11 + bob, 2.2); eye(sx + 4, top + 11 + bob, 2.2);
      // 手边法球
      const ox = sx + f * 18, oy = sy - h * .55 + bob;
      glowDot(`rgba(${tint},${.55 + pulse * .35})`, ox, oy, 5); el('#ffffff', ox, oy, 2, 2);
    } else if (k === 'imp') {
      // 小魔：又矮又尖，长耳朵 + 蝠翼小扑扇
      const fl = Math.sin(t * 16) * 5;
      for (const s2 of [-1, 1]) { ctx.fillStyle = F(mix(e.color, '#000000', .2)); ctx.beginPath(); ctx.moveTo(sx, sy - h * .6); ctx.lineTo(sx + s2 * 14, sy - h * .9 + fl * s2); ctx.lineTo(sx + s2 * 10, sy - h * .3); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = F(e.color); ctx.beginPath();
      ctx.moveTo(sx - 7, sy - 2); ctx.lineTo(sx - 8, sy - h * .55); ctx.lineTo(sx - 2, top + 2); ctx.lineTo(sx + 6, top + 4); ctx.lineTo(sx + 8, sy - h * .5); ctx.lineTo(sx + 7, sy - 2); ctx.closePath(); ctx.fill(); outline();
      tri(F('#ff9ad0'), [sx - 5, top + 3, sx - 15, top - 8, sx - 1, top]);    // 左长耳
      tri(F('#ff9ad0'), [sx + 3, top + 3, sx + 1, top - 12, sx + 8, top + 3]); // 右尖耳
      tri(F('#ff9ad0'), [sx - f * 4, sy - h * .3, sx - f * 14, sy - h * .22 + Math.sin(t * 9) * 2, sx - f * 4, sy - h * .18]); // 尾巴
      eye(sx + f * 2 - 2, top + 7, 2.2); eye(sx + f * 2 + 3, top + 7, 2.2);
    } else if (k === 'brute') {
      // 屠夫：巨型宽肩 + 肚腩 + 带血巨斧 + 小脑袋
      const stp = Math.sin(t * 5) * 2;
      R(F('#241018'), sx - 16, sy - 22, 12, 22); R(F('#241018'), sx + 4, sy - 22, 12, 22);
      el(F(e.color), sx, sy - h * .42, w * .56, h * .42); ctx.strokeStyle = out; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(sx, sy - h * .42, w * .56, h * .42, 0, 0, Math.PI * 2); ctx.stroke();
      el(F(mix(e.color, '#000000', .2)), sx - w * .5, sy - h * .68, 14, 14); el(F(mix(e.color, '#000000', .2)), sx + w * .5, sy - h * .68, 14, 14);
      el(F(mix(e.color, '#c9405a', .3)), sx + f * 4, top + 9, 9, 8);
      R('#12060a', sx + f * 4 - 6, top + 7, 12, 4); eye(sx + f * 4, top + 9, 2.4);
      // 巨斧
      const ax = sx + f * 26, ay = sy - h * .42 + stp;
      ctx.strokeStyle = F('#5a3a24'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ax, ay + 22); ctx.lineTo(ax + f * 4, ay - 24); ctx.stroke();
      ctx.fillStyle = F('#b8c4d4'); ctx.beginPath(); ctx.moveTo(ax + f * 4, ay - 22); ctx.quadraticCurveTo(ax + f * 24, ay - 18, ax + f * 18, ay + 2); ctx.quadraticCurveTo(ax + f * 10, ay - 8, ax + f * 4, ay - 6); ctx.closePath(); ctx.fill();
      el('rgba(180,20,40,.6)', ax + f * 13, ay - 6, 3, 3);
    } else if (k === 'boss') {
      // 深渊执刑者：高冠 + 巨肩 + 胸口裂核 + 长柄断头刃 + 锁链
      const stp = Math.sin(t * 4) * 2, bw = w * .44;
      R(F('#1a0a12'), sx - bw + 4, sy - 28, 14, 28); R(F('#1a0a12'), sx + bw - 18, sy - 28, 14, 28);
      tri(F('#160810'), [sx - bw - 6, top + 18, sx - bw - 34, sy - 2, sx - bw - 10, sy - 4, sx - bw + 4, top + 30]); // 披风
      ctx.fillStyle = F(e.color); ctx.beginPath(); ctx.moveTo(sx - bw, sy - 24); ctx.lineTo(sx - bw - 4, top + 22); ctx.lineTo(sx - 14, top + 6); ctx.lineTo(sx + 14, top + 6); ctx.lineTo(sx + bw + 4, top + 22); ctx.lineTo(sx + bw, sy - 24); ctx.closePath(); ctx.fill(); outline();
      for (const s2 of [-1, 1]) { el(F(mix(e.color, '#000000', .15)), sx + s2 * (bw + 4), top + 24, 16, 13); tri(F('#c8b1a0'), [sx + s2 * (bw + 8), top + 16, sx + s2 * (bw + 26), top - 6, sx + s2 * (bw + 2), top + 12]); }
      // 胸口裂核
      const pu = .5 + .5 * Math.sin(t * 6);
      glowDot(`rgba(255,70,90,${.5 + pu * .4})`, sx, sy - h * .42, 9 + pu * 2); R('#ffe0e0', sx - 2, sy - h * .42 - 3, 4, 6);
      // 高冠头
      R(F('#2a0f18'), sx - 12, top - 6, 24, 22); tri(F('#c8b1a0'), [sx - 12, top - 4, sx - 16, top - 22, sx - 4, top - 6]); tri(F('#c8b1a0'), [sx + 12, top - 4, sx + 16, top - 22, sx + 4, top - 6]);
      R('#0a0407', sx - 10, top + 2, 20, 6); eye(sx - 5, top + 5, 2.8); eye(sx + 5, top + 5, 2.8);
      // 长柄处刑刃
      const ax = sx + f * (bw + 20), ay = sy - h * .5 + stp;
      ctx.strokeStyle = F('#6a6f85'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ax - f * 6, ay + 30); ctx.lineTo(ax + f * 6, ay - 40); ctx.stroke();
      ctx.fillStyle = F('#d8e2ee'); ctx.beginPath(); ctx.moveTo(ax + f * 6, ay - 42); ctx.quadraticCurveTo(ax + f * 34, ay - 30, ax + f * 30, ay + 2); ctx.quadraticCurveTo(ax + f * 16, ay - 18, ax + f * 2, ay - 16); ctx.closePath(); ctx.fill();
      el('rgba(255,40,70,.55)', ax + f * 20, ay - 8, 4, 4);
    } else if (k === 'wing') {
      // 骨翼：蝠骨翼 + 瘦长骨架身 + 长喙
      const fl = Math.sin(t * 9) * .5 + .5, open = tele ? 1.35 : 1;
      for (const s2 of [-1, 1]) {
        const wx = sx + s2 * (40 + fl * 18) * open, wy = sy - h * 1.15 + fl * 8;
        ctx.fillStyle = F(mix(e.color, '#000000', .25)); ctx.beginPath(); ctx.moveTo(sx, sy - h * .62); ctx.quadraticCurveTo(wx * .6 + sx * .4, wy - 20, wx, wy); ctx.lineTo(sx + s2 * 30 * open, sy - h * .35); ctx.quadraticCurveTo(sx + s2 * 12, sy - h * .5, sx, sy - h * .5); ctx.closePath(); ctx.fill(); outline();
        ctx.strokeStyle = `rgba(${tint},.6)`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(sx, sy - h * .6); ctx.lineTo(wx, wy); ctx.stroke();
      }
      el(F(e.color), sx, sy - h * .42, 6, h * .4); ctx.strokeStyle = out; ctx.beginPath(); ctx.ellipse(sx, sy - h * .42, 6, h * .4, 0, 0, Math.PI * 2); ctx.stroke();
      el(F(e.color), sx + f * 3, top + 5, 6, 5); tri(F('#ffd7f2'), [sx + f * 7, top + 4, sx + f * 20, top + 8, sx + f * 7, top + 8]); eye(sx + f * 3, top + 5, 2.2);
    } else if (k === 'hex') {
      // 咒像：无腿石碑，三只发光眼 + 悬浮的符文环
      R(F(e.color), sx - 13, sy - h * .86, 26, h * .86); ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.strokeRect(sx - 13, sy - h * .86, 26, h * .86);
      tri(F(mix(e.color, '#000000', .2)), [sx - 13, sy - h * .86, sx, top - 6, sx + 13, sy - h * .86]);
      R(shade(e.color, .3), sx - 16, sy - 4, 32, 4); R(shade(e.color, .22), sx - 17, sy - 8, 34, 4);
      for (const [dx, dy] of [[-6, -h * .68], [0, -h * .74], [6, -h * .68]]) eye(sx + dx, sy + dy, 2.6);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(${tint},${.45 + pulse * .4})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, sy - h * .4, 20, 6, Math.sin(t) * .4, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      for (let i = 0; i < 3; i++) R(`rgba(${tint},.7)`, sx - 6 + i * 5, sy - h * .3 + i * 6, 4, 2);
    } else if (k === 'skyshot') {
      // 浮空魔：圆球核心 + 三片尾羽 + 下垂触须 + 头顶光环
      const bob = Math.sin(t * 4) * 2, cy = sy - h * .45 + bob;
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = F(mix(e.color, '#7fb8ff', .35)); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx - 6 + i * 6, cy + 8); ctx.quadraticCurveTo(sx - 10 + i * 10 + Math.sin(t * 6 + i) * 4, cy + 18, sx - 8 + i * 8, cy + 26); ctx.stroke(); }
      el(F(e.color), sx, cy, w * .48, w * .46); ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(sx, cy, w * .48, w * .46, 0, 0, Math.PI * 2); ctx.stroke();
      el(F(mix(e.color, '#bfe9ff', .5)), sx - 4, cy - 4, w * .22, w * .16);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(${tint},${.6 + pulse * .3})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, cy - w * .62, w * .5, 5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      eye(sx - 5, cy + 1, 2.6); eye(sx + 5, cy + 1, 2.6);
    } else if (k === 'vigil') {
      // 守夜人：披斗篷的甲士，身前举着寒铁大盾（背对时盾转到另一侧 → 背后就是空门）
      R(F('#141c2e'), sx - 12, sy - 20, 9, 20); R(F('#141c2e'), sx + 3, sy - 20, 9, 20);
      ctx.fillStyle = F(e.color); ctx.beginPath(); ctx.moveTo(sx - 14, sy - 16); ctx.lineTo(sx - 15, top + 16); ctx.lineTo(sx - 4, top + 6); ctx.lineTo(sx + 6, top + 8); ctx.lineTo(sx + 14, top + 18); ctx.lineTo(sx + 13, sy - 16); ctx.closePath(); ctx.fill(); outline();
      el(F('#1a2a44'), sx, top + 8, 9, 9); R('#0a1120', sx - 7, top + 6, 14, 4); eye(sx + f * 2, top + 8, 2.2);
      const fx2 = sx + f * w * .42, shW = w * .46, shH = h * .86;
      const sg = ctx.createLinearGradient(fx2 - shW, sy - shH, fx2 + shW, sy);
      sg.addColorStop(0, 'rgba(48,72,114,.98)'); sg.addColorStop(.55, 'rgba(22,36,64,.98)'); sg.addColorStop(1, 'rgba(10,16,32,.98)');
      ctx.fillStyle = flash ? mix('#1c2c4c', '#ffffff', .4) : sg; ctx.beginPath();
      ctx.moveTo(fx2 - shW, sy - shH * .95); ctx.lineTo(fx2 + shW, sy - shH * .95); ctx.lineTo(fx2 + shW * .84, sy - shH * .12); ctx.lineTo(fx2, sy + 3); ctx.lineTo(fx2 - shW * .84, sy - shH * .12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(${tint},.8)`; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(${tint},.95)`; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(fx2 - shW * .52, sy - shH * .74); ctx.lineTo(fx2 + shW * .52, sy - shH * .74); ctx.moveTo(fx2, sy - shH * .88); ctx.lineTo(fx2, sy - shH * .18); ctx.stroke(); ctx.restore();
    } else if (k === 'limb') {
      // 裂肢：贴地爬的节肢虫 —— 低矮背甲 + 四条高抬的钩腿 + 两只短螯
      const wob = Math.sin(t * 11) * 3;
      ctx.strokeStyle = F(mix(e.color, '#ffb14a', .45)); ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const dir = i < 2 ? -1 : 1, kk = i % 2, bx2 = sx + dir * w * (.12 + kk * .12), spread = (16 + kk * 13) * dir;
        ctx.beginPath(); ctx.moveTo(bx2, sy - h * .6); ctx.lineTo(bx2 + spread * .62 + wob * dir, sy - h * 1.25); ctx.lineTo(bx2 + spread, sy + 1); ctx.stroke();
      }
      el(F(e.color), sx, sy - h * .42, w * .46, h * .46); ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(sx, sy - h * .42, w * .46, h * .46, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx - w * .3, sy - h * .3 - i * 4); ctx.lineTo(sx + w * .3, sy - h * .3 - i * 4); ctx.stroke(); }
      ctx.strokeStyle = F('#ffcf8a'); ctx.lineWidth = 2.2;
      for (const s2 of [-1, 1]) { const mx = sx + f * w * .46, my = sy - h * .5; ctx.beginPath(); ctx.moveTo(mx, my + 3 * s2); ctx.quadraticCurveTo(mx + f * 12, my + 6 * s2, mx + f * 17, my - 4 * s2); ctx.stroke(); }
      eye(sx + f * 10, sy - h * .52, 2.2); eye(sx + f * 16, sy - h * .5, 2.2);
    } else if (k === 'bell') {
      // 钟卫：人形只露两条细腿，身上扣着一口大铜钟（钟肩 + 钟口 + 摆动的钟舌）
      const sw2 = Math.sin(t * 5.5) * 7, bTop = sy - h * 1.08, bW = w * .86;
      R(F('#2a1c12'), sx - 9, sy - 12, 7, 12); R(F('#2a1c12'), sx + 2, sy - 12, 7, 12);
      ctx.fillStyle = F(e.color); ctx.beginPath();
      ctx.moveTo(sx - bW * .5, sy - h * .16); ctx.quadraticCurveTo(sx - bW * .95, sy - h * .78, sx, bTop); ctx.quadraticCurveTo(sx + bW * .95, sy - h * .78, sx + bW * .5, sy - h * .16); ctx.lineTo(sx + bW * .62, sy - h * .14); ctx.lineTo(sx - bW * .62, sy - h * .14); ctx.closePath(); ctx.fill(); outline();
      el(F('#c99b45'), sx, bTop + 4, 5, 5);                  // 钟钮
      R(F(mix(e.color, '#ffd06a', .5)), sx - bW * .56, sy - h * .22, bW * 1.12, 3);
      R(F(mix(e.color, '#ffd06a', .4)), sx - bW * .7, sy - h * .58, bW * 1.4, 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(${tint},.8)`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sx, sy - h * .34); ctx.lineTo(sx + sw2, sy - h * .03); ctx.stroke();
      el(`rgba(${tint},${.8 + pulse * .2})`, sx + sw2, sy - h * .01, 3.4, 3.4); ctx.restore();
      eye(sx - 5, bTop + h * .34, 2.2); eye(sx + 5, bTop + h * .34, 2.2);
    } else if (k === 'wraith') {
      // 幽魂：没有腿的破布幽灵 —— 飘带裙摆 + 空洞兜帽 + 两道冷光
      const sw = Math.sin(t * 3) * 4;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const x0 = sx - w * .34 + i * w * .22; const lg = ctx.createLinearGradient(x0, sy - h * .5, x0, sy + 24); lg.addColorStop(0, `rgba(${tint},.4)`); lg.addColorStop(1, `rgba(${tint},0)`); ctx.strokeStyle = lg; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, sy - h * .3); ctx.quadraticCurveTo(x0 + sw + i * 2, sy + 4, x0 - sw * .6, sy + 24 + i * 3); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = flash ? '#e9f6ff' : mix(e.color, '#9fd8ff', .25); ctx.beginPath();
      ctx.moveTo(sx - 12, sy - h * .5); ctx.quadraticCurveTo(sx - 14, top, sx, top - 2); ctx.quadraticCurveTo(sx + 14, top, sx + 12, sy - h * .5);
      ctx.quadraticCurveTo(sx + 10, sy - h * .12, sx + 6 + sw, sy - 2); ctx.quadraticCurveTo(sx + 2, sy - 10, sx - 2, sy + 2); ctx.quadraticCurveTo(sx - 7, sy - 10, sx - 8 + sw, sy - 2); ctx.quadraticCurveTo(sx - 12, sy - h * .12, sx - 12, sy - h * .5); ctx.fill();
      el('#060b18', sx, top + 12, 8, 9); eye(sx - 3, top + 12, 2.4); eye(sx + 4, top + 12, 2.4);
    } else if (k === 'mortar') {
      // 抛弹手：矮胖炮手 + 背上一根上翘的抛筒 + 冒烟的火星
      const stp = Math.sin(t * 4) * 1.5;
      R(F('#2a1c12'), sx - 12, sy - 16, 9, 16); R(F('#2a1c12'), sx + 3, sy - 16, 9, 16);
      el(F(e.color), sx, sy - h * .36, w * .5, h * .36); ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(sx, sy - h * .36, w * .5, h * .36, 0, 0, Math.PI * 2); ctx.stroke();
      el(F('#7a5a3a'), sx + f * 4, sy - h * .36, w * .3, h * .26);           // 围裙
      el(F(mix(e.color, '#c98b5a', .3)), sx + f * 4, top + 10, 9, 8); R('#120a06', sx + f * 4 - 6, top + 8, 12, 4); eye(sx + f * 4, top + 10, 2.2);
      const a3 = -Math.PI * .34, x0 = sx - f * w * .18, y0 = sy - h * .5 + stp;
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(f > 0 ? a3 : Math.PI - a3);
      R(F('#2c2018'), -6, -32, 12, 34); R(F(mix(e.color, '#ffb060', .5)), -7, -33, 14, 4); ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.strokeRect(-6, -32, 12, 34);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; const mg = ctx.createRadialGradient(0, -33, 1, 0, -33, 12); mg.addColorStop(0, `rgba(255,220,150,${.6 + pulse * .4})`); mg.addColorStop(1, 'transparent'); ctx.fillStyle = mg; ctx.fillRect(-12, -45, 24, 24); ctx.restore();
      ctx.restore();
      for (let i = 0; i < 3; i++) { const tt2 = (performance.now() * .0016 + i * .33) % 1; el(`rgba(190,150,110,${.24 * (1 - tt2)})`, x0 - f * (6 + tt2 * 14), y0 - 30 - tt2 * 26, 3 + tt2 * 5, 3 + tt2 * 5); }
    } else if (k === 'warden') {
      // 铁誓守门人：全身重甲 + 角盔 + 身前塔盾
      const bw = w * .36;
      R(F('#16263e'), sx - bw, sy - 24, 12, 24); R(F('#16263e'), sx + bw - 12, sy - 24, 12, 24);
      ctx.fillStyle = F(e.color); ctx.beginPath(); ctx.moveTo(sx - bw, sy - 22); ctx.lineTo(sx - bw - 4, top + 20); ctx.lineTo(sx + bw + 4, top + 20); ctx.lineTo(sx + bw, sy - 22); ctx.closePath(); ctx.fill(); outline();
      for (const s2 of [-1, 1]) { el(F('#1d3254'), sx + s2 * (bw + 4), top + 22, 13, 11); tri(F('#cfe3f5'), [sx + s2 * (bw + 4), top + 14, sx + s2 * (bw + 14), top - 4, sx + s2 * (bw - 2), top + 12]); }
      R(F('#22395e'), sx - 11, top - 2, 22, 22); R('#0a1120', sx - 9, top + 6, 18, 5); eye(sx - 4, top + 8, 2.4); eye(sx + 4, top + 8, 2.4);
      const cx = sx + f * w * .48, cy = sy - h * .44;
      ctx.fillStyle = F('#14233f'); ctx.beginPath(); ctx.moveTo(cx - 13, cy - 38); ctx.lineTo(cx + 13, cy - 38); ctx.lineTo(cx + 15, cy + 12); ctx.lineTo(cx, cy + 34); ctx.lineTo(cx - 15, cy + 12); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(150,215,255,${.5 + pulse * .4})`; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(205,240,255,.75)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(cx, cy - 28); ctx.lineTo(cx, cy + 24); ctx.moveTo(cx - 9, cy - 8); ctx.lineTo(cx + 9, cy - 8); ctx.stroke(); ctx.restore();
    } else if (k === 'oath') {
      // 叛誓骑士：背红旗的高瘦骑士 + 断剑
      const sw = Math.sin(t * 4) * 3, bw = w * .3;
      tri(F('#6a1022'), [sx - f * bw, top + 14, sx - f * (bw + 30) + sw, sy - 4, sx - f * (bw + 14) + sw, sy - 6, sx - f * bw * .4, sy - 20]);
      R(F('#2a0e16'), sx - bw + 2, sy - 22, 10, 22); R(F('#2a0e16'), sx + bw - 12, sy - 22, 10, 22);
      ctx.fillStyle = F(e.color); ctx.beginPath(); ctx.moveTo(sx - bw, sy - 20); ctx.lineTo(sx - bw - 3, top + 18); ctx.lineTo(sx + bw + 3, top + 18); ctx.lineTo(sx + bw, sy - 20); ctx.closePath(); ctx.fill(); outline();
      R(F('#2f121c'), sx - 11, top - 2, 22, 22); R('#0d0508', sx - 9, top + 6, 18, 5); eye(sx - 4, top + 8, 2.4); eye(sx + 4, top + 8, 2.4);
      for (const s2 of [-1, 1]) tri(F('#ffb3c0'), [sx + s2 * 9, top + 2, sx + s2 * 22, top - 12, sx + s2 * 4, top + 4]);
      const bx2 = sx + f * (bw + 14), by2 = sy - h * .42;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,150,170,${.55 + pulse * .4})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx2, by2 + 26); ctx.lineTo(bx2 + f * 5, by2 - 20); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,245,.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx2 + f * 5, by2 - 20); ctx.lineTo(bx2 + f * 11, by2 - 32); ctx.stroke(); ctx.restore();
    } else if (k === 'golem') {
      // 熔铸巨像：岩石块堆成的人形，胸口熔核发亮，碎岩环绕
      const cy = sy - h * .6;
      R(F('#2e1a12'), sx - w * .34, sy - 26, w * .24, 26); R(F('#2e1a12'), sx + w * .1, sy - 26, w * .24, 26);
      ctx.fillStyle = F(e.color); ctx.beginPath(); ctx.moveTo(sx - w * .44, sy - 22); ctx.lineTo(sx - w * .52, sy - h * .72); ctx.lineTo(sx - w * .2, top + 16); ctx.lineTo(sx + w * .2, top + 16); ctx.lineTo(sx + w * .52, sy - h * .72); ctx.lineTo(sx + w * .44, sy - 22); ctx.closePath(); ctx.fill(); outline();
      for (const s2 of [-1, 1]) { el(F('#3a2218'), sx + s2 * (w * .5), sy - h * .66, 14, 13); ctx.strokeStyle = 'rgba(255,150,70,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(sx + s2 * (w * .5), sy - h * .66, 14, 13, 0, 0, Math.PI * 2); ctx.stroke(); }
      R(F('#3a2218'), sx - 10, top + 2, 20, 16); R('#160a06', sx - 8, top + 7, 16, 4); eye(sx - 4, top + 9, 2.2); eye(sx + 4, top + 9, 2.2);
      const core = ctx.createRadialGradient(sx, cy, 2, sx, cy, 30); core.addColorStop(0, `rgba(255,250,220,${.85 + pulse * .15})`); core.addColorStop(.35, `rgba(255,170,70,${.7 + pulse * .2})`); core.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = core; ctx.fillRect(sx - 30, cy - 30, 60, 60); el('rgba(255,240,200,.9)', sx, cy, 6, 6);
      for (let i = 0; i < 3; i++) { const a = performance.now() * .0016 + i * Math.PI * 2 / 3, rx = sx + Math.cos(a) * w * .95, ry = cy + Math.sin(a) * 20; tri('rgba(80,46,30,.95)', [rx - 5, ry + 4, rx + 1, ry - 7, rx + 6, ry + 3]); } ctx.restore();
    } else if (k === 'frostfang') {
      // 霜牙：四足冰狼 —— 弓背 + 长吻 + 尖耳 + 冰晶爪 + 尾巴
      const stp = Math.sin(t * 10) * 3;
      R(F('#1c3450'), sx - 26 + stp, sy - 20, 7, 20); R(F('#1c3450'), sx - 12 - stp, sy - 18, 7, 18);
      R(F('#1c3450'), sx + 12 + stp, sy - 18, 7, 18); R(F('#1c3450'), sx + 24 - stp, sy - 20, 7, 20);
      ctx.strokeStyle = F('#3a6a94'); ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx - f * 24, sy - h * .55); ctx.quadraticCurveTo(sx - f * 44, sy - h * .7 + Math.sin(t * 6) * 4, sx - f * 42, sy - h * .95); ctx.stroke(); ctx.lineCap = 'butt';
      el(F(e.color), sx - f * 2, sy - h * .48, w * .46, h * .32); ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(sx - f * 2, sy - h * .48, w * .46, h * .32, 0, 0, Math.PI * 2); ctx.stroke();
      el(F('#2a4c70'), sx + f * 20, sy - h * .68, 13, 12);
      tri(F('#2a4c70'), [sx + f * 24, sy - h * .66, sx + f * 40, sy - h * .58, sx + f * 24, sy - h * .5]);   // 长吻
      for (const s2 of [-1, 1]) tri(F('#7fcdf5'), [sx + f * 16 + s2 * 4, sy - h * .74, sx + f * 14 + s2 * 6, top - 6, sx + f * 22 + s2 * 2, sy - h * .74]);
      eye(sx + f * 22, sy - h * .7, 2.6);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const cxx = sx + f * (16 + i * 7), cyy = sy - 2; tri(`rgba(180,235,255,${.65 + pulse * .25})`, [cxx - 3, cyy, cxx + f * 10, cyy - 22, cxx + 3, cyy]); }
      ctx.restore();
    } else if (k === 'brood') {
      // 万魔之母：蜘蛛女王 —— 圆腹 + 甲壳翅 + 六条尖腿 + 三只眼
      ctx.strokeStyle = F('#3a1a4e'); ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const s2 = i % 2 ? 1 : -1, r = Math.floor(i / 2), bx2 = sx + s2 * (10 + r * 8), kx = sx + s2 * (36 + r * 12), ky = sy - h * (.9 + (r === 1 ? .18 : 0)) + Math.sin(t * 9 + i) * 2;
        ctx.beginPath(); ctx.moveTo(bx2, sy - h * .5); ctx.lineTo(kx, ky); ctx.lineTo(kx + s2 * 6, sy); ctx.stroke();
      }
      for (const side of [-1, 1]) { ctx.save(); ctx.translate(sx, sy - h * .58); ctx.scale(side * w, h); ctx.fillStyle = F('#302942'); ctx.beginPath(); ctx.moveTo(.02, 0); ctx.lineTo(.24, -.09); ctx.lineTo(.44, .04); ctx.lineTo(.39, .31); ctx.lineTo(.12, .43); ctx.lineTo(.02, .21); ctx.fill(); ctx.fillStyle = F('#796783'); ctx.beginPath(); ctx.moveTo(.04, .01); ctx.lineTo(.24, -.09); ctx.lineTo(.44, .04); ctx.lineTo(.25, -.035); ctx.fill(); ctx.restore(); }
      el(F(e.color), sx, sy - h * .5, w * .32, h * .34); ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(sx, sy - h * .5, w * .32, h * .34, 0, 0, Math.PI * 2); ctx.stroke();
      el(F('#24102e'), sx, sy - h * .74, 14, 11);
      const ey = sy - h * .82;
      for (const [dx, dy, rr, cc] of [[0, -7, 4.2, '255,120,230'], [-12, 2, 3, '205,150,255'], [12, 2, 3, '205,150,255']]) { glowDot(`rgba(${cc},.9)`, sx + dx, ey + dy, rr); el('#fff0ff', sx + dx, ey + dy, rr * .7, rr * .7); }
    } else if (k === 'ferryman') {
      // 冥河摆渡人：高挑的兜帽长袍 + 长杆提灯 + 脚边引魂残火
      const bob = Math.sin(t * 2.5) * 2;
      ctx.fillStyle = F(e.color); ctx.beginPath();
      ctx.moveTo(sx - 18, sy - 2 + bob); ctx.lineTo(sx - 12, sy - h * .62 + bob); ctx.quadraticCurveTo(sx, top - 6 + bob, sx + 12, sy - h * .62 + bob); ctx.lineTo(sx + 18, sy - 2 + bob); ctx.quadraticCurveTo(sx, sy + 4 + bob, sx - 18, sy - 2 + bob); ctx.fill(); outline();
      tri(F('#0e1a30'), [sx - 15, top + 12 + bob, sx + 2, top - 22 + bob, sx + 15, top + 12 + bob]);
      R('#040914', sx - 10, top + 12 + bob, 20, 12); eye(sx - 4, top + 17 + bob, 2.6); eye(sx + 5, top + 17 + bob, 2.6);
      const stx = sx - f * (w * .56), sy1 = sy - h * 1.06 + bob;
      ctx.strokeStyle = F('#7aa8d8'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(stx, sy); ctx.lineTo(stx + f * 4, sy1); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const lx = stx + f * 4, ly = sy1 + 12, lg5 = ctx.createRadialGradient(lx, ly, 1, lx, ly, 24 * (1 + pulse * .2));
      lg5.addColorStop(0, 'rgba(255,240,190,.95)'); lg5.addColorStop(.4, `rgba(255,200,110,${.6 + pulse * .2})`); lg5.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = lg5; ctx.fillRect(lx - 26, ly - 26, 52, 52);
      for (let i = 0; i < 3; i++) { const t2 = performance.now() * .0012 + i * 1.1; el(`rgba(160,215,255,${.25 + .2 * Math.abs(Math.sin(t2))})`, lx + Math.sin(t2 * 2) * 14, ly + 8 + Math.cos(t2) * 10, 2.2, 2.2); }
      ctx.restore();
    } else {
      // 兜底（未知怪）：原来的墓碑形，不至于画空
      ctx.fillStyle = F(e.color); ctx.beginPath(); ctx.moveTo(sx - w * .5, sy); ctx.lineTo(sx - w * .38, sy - h * .78); ctx.quadraticCurveTo(sx, sy - h - 6, sx + w * .38, sy - h * .78); ctx.lineTo(sx + w * .5, sy); ctx.fill(); outline();
      eye(sx - 4, sy - h * .8, 2.2); eye(sx + 4, sy - h * .8, 2.2);
    }

    // 小怪血条（Boss 由顶部血条负责）
    if (!e.boss && e.hp < e.maxhp) {
      const bw = 62, bh = 7, hpr = clamp(e.hp / e.maxhp, 0, 1), bx = sx - bw / 2, by = sy - h - 26;
      R('rgba(0,0,0,.72)', bx - 2, by - 2, bw + 4, bh + 4);
      R(hpr < .3 ? '#ff2f4d' : '#c02a48', bx, by, bw * hpr, bh);
      R('rgba(255,255,255,.22)', bx, by, bw * hpr, 2);
      ctx.fillStyle = 'rgba(255,230,236,.9)'; ctx.font = '700 10px "Microsoft YaHei"'; ctx.textAlign = 'left';
      ctx.fillText(Math.ceil(e.hp) + '/' + e.maxhp, bx, by - 5);
    }
  }
  function S_dark() { return '#0a0716'; }
  drawEnemy = drawEnemyShape;
})();

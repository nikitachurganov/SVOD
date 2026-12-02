// СВОД: человек пишет запрос на опрос, сервис шлёт его ИИ, а ИИ (дед в очках) читает запрос
// и достаёт из чемодана поля формы: лишние кидает обратно, нужные отправляет в опрос.
// Подключать после stick.js: <stick-scene scene="survey-builder" play="view"></stick-scene>
(function () {
  const SC = (window.SCENES = window.SCENES || {});
  const R = window.RIG;
  const { C, E, P, mix, fig, inkFill, rr, ln, text, seg, breathe, pulse, lp, plane, bubble, tickBadge, words, arrow, pill, stand, win, sparks, arcPt, tw, circle } = R;

  const AI = '#d97757', AI_FAR = '#e8b7a3';
  const GREEN = '#c6ebc9', GREEN_INK = '#2f855a';

  // Человек (слева) стоит у стола с ноутбуком.
  const ME = -176;
  const KEYS = [-156, -126];
  // Сервис: окно в середине.
  const WIN = { x: -66, y: -150, w: 90, h: 104 };
  const ROW = (i) => [WIN.x + 8 + 37, WIN.y + 46 + i * 20]; // центр строки поля в форме
  // ИИ-дед (справа) у столика с чемоданом.
  const GP = 128;
  const CASE = { x: 148, y: -64, w: 56, h: 26 };
  const CASE_IN = [160, -66]; // куда тянется рука
  const CASE_DROP = [174, -54]; // куда падает брошенное поле, за передней стенкой
  const HOLD = [GP + 22 * 0.88, -96 * 0.88]; // рука у лица
  // Поле держат за левый край, справа от руки, чтобы оно не закрывало лицо.
  const pillAt = (g, label, hand) => [hand[0] + (tw(g, label, 8.5) + 12) / 2 + 5, hand[1] - 5];

  const FIELDS = [
    { label: 'Размер обуви', keep: false },
    { label: 'Паспорт', keep: false },
    { label: 'Оценка 1–5', keep: true },
    { label: 'Что улучшить?', keep: true },
  ];
  const C0 = (i) => 5.0 + i * 1.05;
  const PEEK = [
    [162, C.butterSoft],
    [178, '#dbeafe'],
    [194, GREEN],
  ];

  function desk(g, typing, t) {
    ln(g, -158, -46, -162, 0, 2.2);
    ln(g, -100, -46, -96, 0, 2.2);
    rr(g, -166, -50, 74, 6, 2);
    inkFill(g, C.wood, 1.5);
    rr(g, KEYS[0], -55, KEYS[1] - KEYS[0], 5, 1.5);
    inkFill(g, '#e9e9e9', 1.3);
    g.save();
    g.translate(KEYS[1], -55);
    g.rotate(-1.86);
    rr(g, 0, -4, 36, 4, 1.5);
    inkFill(g, '#2b2b2b', 1.3);
    g.restore();
    if (typing > 0) {
      for (let i = 0; i < 3; i++) {
        const k = (t * 2.2 + i / 3) % 1;
        g.save();
        g.globalAlpha *= typing * (1 - k);
        text(g, ['а', 'б', '?'][i], KEYS[0] + 6 + i * 9, -68 - k * 20, 9, C.umber);
        g.restore();
      }
    }
  }

  function service(g, t, recvK, waitK, rows, tickK) {
    stand(g, WIN.x + 16, WIN.x + WIN.w - 16, WIN.y + WIN.h);
    win(g, WIN.x, WIN.y, WIN.w, WIN.h, 'СВОД');
    text(g, 'запрос', WIN.x + 10, WIN.y + 26, 7.5, C.muted, 'left');
    rr(g, WIN.x + 8, WIN.y + 30, WIN.w - 16, 12, 3);
    inkFill(g, recvK > 0 ? C.butterSoft : C.chip, 1.1, recvK > 0 ? '#b98a1a' : C.faint);
    if (recvK > 0) {
      g.save();
      g.beginPath();
      g.rect(WIN.x + 12, WIN.y + 31, (WIN.w - 24) * recvK, 10);
      g.clip();
      words(g, WIN.x + 12, WIN.y + 36, WIN.w - 24, 4, '#b98a1a', 1.8);
      g.restore();
    }
    if (waitK > 0) {
      g.save();
      g.globalAlpha *= waitK;
      for (let i = 0; i < 3; i++) {
        const b = Math.max(0, Math.sin(t * 6 - i * 0.9));
        circle(g, WIN.x + WIN.w / 2 - 9 + i * 9, WIN.y + 62 - b * 3, 2);
        inkFill(g, C.butterHi, 0.9);
      }
      g.restore();
    }
    for (let i = 0; i < rows.length; i++) {
      if (rows[i] <= 0) {
        continue;
      }
      const [cx, cy] = ROW(i);
      const z = E.back(rows[i]);
      g.save();
      g.translate(cx, cy);
      g.scale(z, z);
      rr(g, -37, -8, 74, 16, 4);
      inkFill(g, C.paper, 1.2, GREEN_INK);
      text(g, FIELDS[2 + i].label, -31, 3, 7.5, C.ink, 'left');
      g.restore();
    }
    tickBadge(g, WIN.x + WIN.w - 4, WIN.y + 4, tickK, 7, GREEN, GREEN_INK);
  }

  function suitcaseBack(g, t) {
    // Крышка, откинутая назад.
    g.save();
    g.translate(CASE.x + CASE.w, CASE.y);
    g.rotate(-1.85);
    rr(g, 0, -3, 54, 6, 3);
    inkFill(g, C.woodDk, 1.5);
    g.restore();
    // Внутренность и торчащие края полей.
    rr(g, CASE.x + 2, CASE.y - 3, CASE.w - 4, 6, 2);
    inkFill(g, '#3a2f26', 1.1);
    PEEK.forEach(([x, col], i) => {
      const j = Math.sin(t * 1.3 + i * 2) * 0.8;
      rr(g, x - 9, CASE.y - 11 + j, 18, 12, 6);
      inkFill(g, col, 1.1);
    });
  }
  function suitcaseFront(g) {
    rr(g, CASE.x, CASE.y, CASE.w, CASE.h, 4);
    inkFill(g, C.wood, 1.6);
    rr(g, CASE.x + 8, CASE.y + 5, 8, 6, 1.5);
    inkFill(g, C.butterHi, 1.1);
    rr(g, CASE.x + CASE.w - 16, CASE.y + 5, 8, 6, 1.5);
    inkFill(g, C.butterHi, 1.1);
    ln(g, CASE.x + 4, CASE.y + 18, CASE.x + CASE.w - 4, CASE.y + 18, 1, C.woodDk);
    // Столик.
    rr(g, CASE.x - 12, CASE.y + CASE.h, CASE.w + 24, 5, 2);
    inkFill(g, C.wood, 1.4);
    ln(g, CASE.x - 4, CASE.y + CASE.h + 5, CASE.x - 8, 0, 2.2);
    ln(g, CASE.x + CASE.w + 4, CASE.y + CASE.h + 5, CASE.x + CASE.w + 8, 0, 2.2);
  }

  function field(g, label, c, k, fill, ink) {
    const z = k ?? 1;
    if (z <= 0) {
      return;
    }
    g.save();
    g.translate(c[0], c[1]);
    g.scale(z, z);
    pill(g, 0, 0, label, fill || C.paper, ink || C.ink, 8.5);
    g.restore();
  }

  // Очки и борода деда рисуются в координатах позы, после головы и до руки.
  function oldMan(g, J) {
    const hc = J.hc;
    // борода
    g.beginPath();
    g.moveTo(hc[0] + 1, hc[1] + 5.5);
    g.quadraticCurveTo(hc[0] + 6.8, hc[1] + 6, hc[0] + 4.5, hc[1] + 12.5);
    g.quadraticCurveTo(hc[0] - 0.5, hc[1] + 10, hc[0] - 2.5, hc[1] + 6);
    g.closePath();
    inkFill(g, '#efefef', 1.1, AI);
    // очки: линза с оправой и дужка
    ln(g, hc[0] - 3.5, hc[1] - 1.2, hc[0] + 2.5, hc[1] - 1.2, 1.1, '#ffffff');
    circle(g, hc[0] + 5.2, hc[1] - 0.8, 3.7);
    inkFill(g, 'rgba(255,255,255,0.92)', 1.3, C.ink);
  }

  SC['survey-builder'] = {
    dur: 10.8,
    width: 480,
    label: 'Человек пишет в СВОД запрос на опрос, сервис отправляет его ИИ. ИИ в виде деда в очках читает запрос, достаёт из чемодана поля формы, ненужные бросает обратно, а нужные отправляет в готовый опрос.',
    draw(g, S) {
      const T = S.on ? S.u * this.dur : -1;
      const t = S.t;
      const meBase = breathe(P({ hF: [12, -60], hB: [-4, -52] }), t);
      const gpBase = breathe(P({ hF: [10, -58], hB: [-4, -52], chest: [3, -89], head: [8, -113] }), t + 1);
      const chinMe = P({ hF: [10, -96], head: [7, -116], hB: [-4, -54] });
      const chinGp = P({ hF: [12, -94], head: [10, -112], hB: [-4, -54], chest: [3, -89] });
      let me = meBase, gp = gpBase;
      let typing = 0, bubbleK = 0, planeA = 0, planeB = 0, recvK = 0, waitK = 0, arrowK = 0, tickK = 0, paperK = 0, hmmK = 0;
      let rows = [0, 0], sparkK = 0, fade = 1;
      let heldField = null, toss = null, flight = null;

      if (T < 0) {
        me = mix(me, chinMe, pulse(t, 6, 2.5, 2.2));
        gp = mix(gp, chinGp, pulse(t, 7, 4, 2.4));
      } else {
        fade = 1 - seg(T, this.dur - 0.5, this.dur);
        // --- человек печатает
        const typeW = E.soft(seg(T, 0.05, 0.4)) * (1 - E.soft(seg(T, 1.5, 1.85)));
        const bob = Math.sin(T * 22) * 2.2 * (typeW > 0.5 ? 1 : 0);
        const kf = lp([KEYS[0] + 22, -56 + bob], ME, 0, 1);
        const kb = lp([KEYS[0] + 10, -56 - bob], ME, 0, 1);
        me = mix(me, P({ hF: kf, hB: kb, head: [9, -113], chest: [5, -88] }), typeW);
        const cheerW = E.back(seg(T, 9.7, 10.1)) * (1 - E.soft(seg(T, 10.2, 10.5)));
        me = mix(me, P({ hF: [14, -132], hB: [-10, -130], head: [3, -118] }), cheerW);
        typing = typeW;
        bubbleK = seg(T, 0.3, 0.5) * (1 - seg(T, 1.6, 1.8));
        // --- запрос уходит в сервис, оттуда к ИИ
        planeA = seg(T, 1.6, 2.4);
        recvK = seg(T, 2.35, 2.75) * fade;
        arrowK = seg(T, 2.6, 3.0) * fade;
        planeB = seg(T, 2.9, 3.8);
        waitK = seg(T, 3.0, 3.3) * (1 - seg(T, 9.0, 9.3)) * fade;

        // --- дед читает
        const readW = E.soft(seg(T, 3.45, 3.8)) * (1 - E.soft(seg(T, 4.9, 5.25)));
        const scan = Math.sin(T * 7) * 1.4;
        gp = mix(gp, P({ hF: [22, -96], hB: [-4, -54], head: [11 + scan, -112], chest: [3, -89] }), readW);
        paperK = seg(T, 3.75, 3.9) * (1 - seg(T, 5.0, 5.35));
        hmmK = seg(T, 4.1, 4.3) * (1 - seg(T, 4.95, 5.15));

        // --- дед достаёт поля из чемодана
        FIELDS.forEach((f, i) => {
          const c0 = C0(i);
          const reachIn = E.soft(seg(T, c0, c0 + 0.28)) * (1 - E.soft(seg(T, c0 + 0.28, c0 + 0.55)));
          const inspect = E.soft(seg(T, c0 + 0.3, c0 + 0.58)) * (1 - E.soft(seg(T, c0 + 0.98, c0 + 1.22)));
          const caseP = P({ hF: lp(CASE_IN, GP, 0, 1), hB: [-4, -54], head: [12, -110], chest: [5, -88] });
          gp = mix(gp, caseP, reachIn);
          gp = mix(gp, P({ hF: [22, -96], hB: [-4, -54], head: [11 + Math.sin(T * 8) * 1.2, -112], chest: [3, -89] }), inspect);
          if (f.keep) {
            const flick = E.soft(seg(T, c0 + 0.92, c0 + 1.1)) * (1 - E.soft(seg(T, c0 + 1.2, c0 + 1.45)));
            gp = mix(gp, P({ hF: [40, -100], hB: [-4, -54], head: [10, -113], chest: [3, -89] }), flick);
          } else {
            const back = E.soft(seg(T, c0 + 0.95, c0 + 1.2)) * (1 - E.soft(seg(T, c0 + 1.2, c0 + 1.42)));
            gp = mix(gp, caseP, back);
          }
          if (T >= c0 + 0.28 && T < c0 + 0.97) {
            heldField = { f, k: E.back(seg(T, c0 + 0.28, c0 + 0.5)) };
          }
          const p0 = pillAt(g, f.label, HOLD);
          if (!f.keep && T >= c0 + 0.95 && T < c0 + 1.32) {
            const k = E.soft(seg(T, c0 + 0.95, c0 + 1.3));
            toss = { f, c: arcPt(p0, CASE_DROP, 22, k), z: 1 - 0.55 * seg(k, 0.5, 1) };
          }
          if (f.keep && T >= c0 + 0.95 && T < c0 + 1.5) {
            const k = E.soft(seg(T, c0 + 0.95, c0 + 1.5));
            flight = { f, c: arcPt(p0, ROW(i - 2), 52, k) };
          }
          if (f.keep) {
            rows[i - 2] = seg(T, c0 + 1.5, c0 + 1.8) * fade;
          }
        });
        tickK = seg(T, 9.4, 9.8) * fade;
        sparkK = seg(T, 9.45, 10.1);
      }

      const meLegs = R.legs(me, 0, 0, { arms: false });
      const gpLegs = R.legs(gp, 0, 0, { arms: false });

      desk(g, typing, t);
      service(g, t, recvK, waitK, rows, tickK);
      arrow(g, [[WIN.x + WIN.w + 6, -98], [GP - 38, -98]], { k: arrowK });
      suitcaseBack(g, t);
      if (toss) {
        field(g, toss.f.label, toss.c, toss.z);
      }
      suitcaseFront(g);

      fig(g, meLegs, ME, 0, { wave: S.wave, wt: S.wt });
      fig(g, gpLegs, GP, 0, {
        ink: AI,
        far: AI_FAR,
        held: (gg, J) => {
          oldMan(gg, J);
          R.held(gg, J, (hand) => {
            if (paperK > 0) {
              gg.save();
              gg.translate(hand[0] + 2, hand[1] - 9);
              gg.rotate(-0.06);
              gg.scale(paperK, paperK);
              rr(gg, -8, -10, 16, 20, 2);
              inkFill(gg, C.butterSoft, 1.3, '#b98a1a');
              words(gg, -5, -4, 10, 2, '#b98a1a', 1.6);
              words(gg, -5, 1, 10, 6, '#b98a1a', 1.6);
              words(gg, -5, 6, 7, 9, '#b98a1a', 1.6);
              gg.restore();
            }
            if (heldField) {
              field(gg, heldField.f.label, pillAt(gg, heldField.f.label, hand), heldField.k, C.paper, C.ink);
            }
          });
        },
      });
      if (flight) {
        field(g, flight.f.label, flight.c, 1, C.paper, GREEN_INK);
      }
      plane(g, [KEYS[1] - 8, -86], [WIN.x + WIN.w / 2, WIN.y + 34], planeA, 46, 0.9);
      plane(g, [WIN.x + WIN.w + 4, -104], [HOLD[0] + 4, HOLD[1] - 6], planeB, 36, 0.9);

      text(g, 'ты', ME, 16, 8.5, C.muted);
      text(g, 'ИИ', GP, 16, 8.5, C.muted);
      bubble(g, ME + 4, -126, 'опрос для кофейни', bubbleK, { tail: -2, size: 8.5 });
      bubble(g, GP - 10, -128, 'хм…', hmmK, { tail: 14, size: 9 });
      sparks(g, WIN.x + WIN.w / 2, WIN.y - 8, sparkK, 18, 7, GREEN_INK);
    },
  };
})();

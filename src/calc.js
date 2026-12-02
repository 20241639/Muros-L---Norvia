/* Motor de cálculo — muros de suporte em consola (perfil L).
   Réplica das fórmulas da folha Muros_L.xlsx (folhas "Cálculo", "Acção Sísmica",
   "Dados muro; XG; YG"). Unidades: kN, m, kPa, graus. */
var MurosCalc = (function () {
  var rad = function (d) { return d * Math.PI / 180; };
  var deg = function (r) { return r * 180 / Math.PI; };
  var tan = function (d) { return Math.tan(rad(d)); };
  var sin = function (d) { return Math.sin(rad(d)); };
  var cos = function (d) { return Math.cos(rad(d)); };
  var phiDesign = function (phi, g) { return deg(Math.atan(tan(phi) / g)); };
  var roundUp = function (v, n) { var f = Math.pow(10, n); return Math.ceil(v * f - 1e-9) / f; };

  var BETAO = {
    'C15/20': { fck: 16, fctk: 1.3, fctm: 1.9, Ec: 29 },
    'C20/25': { fck: 20, fctk: 1.5, fctm: 2.2, Ec: 30 },
    'C25/30': { fck: 25, fctk: 1.8, fctm: 2.6, Ec: 31 },
    'C30/37': { fck: 30, fctk: 2.0, fctm: 2.9, Ec: 33 },
    'C35/45': { fck: 35, fctk: 2.2, fctm: 3.2, Ec: 34 },
    'C40/50': { fck: 40, fctk: 2.5, fctm: 3.5, Ec: 35 },
    'C45/55': { fck: 45, fctk: 2.7, fctm: 3.8, Ec: 36 },
    'C50/60': { fck: 50, fctk: 2.9, fctm: 4.1, Ec: 37 }
  };
  // EN 1998-1 NA PT
  var AGR1 = { 1: 2.5, 2: 2.0, 3: 1.5, 4: 1.0, 5: 0.6, 6: 0.35 };
  var AGR2 = { 1: 2.5, 2: 2.0, 3: 1.7, 4: 1.1, 5: 0.8 };
  var GI1 = [0.65, 1, 1.45, 1.95];
  var GI2_CONT = [0.75, 1, 1.25, 1.5];   // continente e Madeira
  var GI2_ACO = [0.85, 1, 1.15, 1.35];   // Açores
  var SMAX = { A: 1, B: 1.35, C: 1.6, D: 2, E: 1.8 };
  // EN 1998-5 Anexo F, parâmetros (coerente / incoerente)
  var ANEXO_F = {
    coerente:   { a: 0.70, b: 1.29, c: 2.14, d: 1.81, e: 0.21, f: 0.44, m: 0.21, k: 1.22, kp: 1.00, cT: 2.00, cM: 2.00, cMp: 1.00, beta: 2.57, gamma: 1.85 },
    incoerente: { a: 0.92, b: 1.25, c: 0.92, d: 1.25, e: 0.41, f: 0.32, m: 0.96, k: 1.00, kp: 0.39, cT: 1.14, cM: 1.01, cMp: 1.01, beta: 2.90, gamma: 2.80 }
  };

  function barArea(diam, s) { return Math.PI * diam * diam / 4 / 100 / (s / 100); } // cm²/m (diam mm, s cm)
  function asProv(bar) {
    var a = barArea(bar.d, bar.s);
    if (bar.d2) a += barArea(bar.d2, bar.s2 || bar.s);
    return a;
  }
  function rankineKa(phi, beta) {
    var cb = cos(beta), cp = cos(phi);
    var r = Math.sqrt(1 - (cp * cp) / (cb * cb));
    return cb * (1 - r) / (1 + r);
  }
  function kaeMO(phi, beta, theta) {
    // Mononobe-Okabe (EN 1998-5 E.4/E.5, paramento vertical, δ = β)
    var arg = phi - beta - theta;
    if (arg >= 0) {
      var num = Math.pow(cos(phi - theta), 2);
      var root = Math.sqrt((sin(phi + beta) * sin(phi - beta - theta)) / (cos(beta) * cos(beta + theta)));
      return { K: num / (cos(theta) * cos(beta + theta) * Math.pow(1 + root, 2)), valid: true };
    }
    // φ'−β−θ < 0: EN 1998-5 (E.3) para β > φ'−θ
    return { K: Math.pow(cos(phi - theta), 2) / (cos(theta) * cos(beta + theta)), valid: false };
  }
  function shoelace(pts) {
    var A = 0, cx = 0, cy = 0;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[(i + 1) % pts.length];
      var cr = p[0] * q[1] - q[0] * p[1];
      A += cr; cx += (p[0] + q[0]) * cr; cy += (p[1] + q[1]) * cr;
    }
    A /= 2;
    return { A: A, x: cx / (6 * A), y: cy / (6 * A) };
  }

  function sismo(inp, mun) {
    var m = mun[inp.municipio];
    var z1 = m[1], z2 = m[2];
    var cls = inp.classe; // 0..3
    var acores = inp.municipio >= 280;
    var out = { z1: z1, z2: z2, tipos: [] };
    [[z1, AGR1, GI1[cls]], [z2, AGR2, (acores ? GI2_ACO : GI2_CONT)[cls]]].forEach(function (t, i) {
      var zona = t[0], agR = t[1][zona] || 0, gI = t[2];
      var r = { tipo: i + 1, zona: zona, aplicavel: agR > 0, agR: agR, gI: gI, ag: 0, Smax: SMAX[inp.terreno], S: 0, alfa: 0, r: 0, kh: 0, kv: 0 };
      if (r.aplicavel) {
        r.ag = gI * agR;
        r.S = r.ag <= 1 ? r.Smax : (r.ag <= 4 ? r.Smax - (r.Smax - 1) / 3 * (r.ag - 1) : 1);
        r.alfa = r.ag / 9.81;
        r.r = inp.dr >= 300 * r.alfa * r.S ? 2 : (inp.dr >= 200 * r.alfa * r.S ? 1.5 : 1);
        r.kh = r.alfa * r.S / r.r;
        r.kv = 0.001 * Math.floor(0.5 + 1000 * 0.5 * r.kh);
        r.dr300 = 300 * r.alfa * r.S; r.dr200 = 200 * r.alfa * r.S;
      }
      out.tipos.push(r);
    });
    var t1 = out.tipos[0], t2 = out.tipos[1];
    out.kh = Math.max(t1.kh, t2.kh);
    out.kv = Math.abs(Math.max(t1.kv, t2.kv));
    out.gov = (out.kh === t1.kh && t1.aplicavel) ? t1 : t2;
    return out;
  }

  function calcular(inp, mun) {
    var R = { avisos: [] };
    var A = inp.A, B = inp.B, C = inp.C, D = inp.D, H1 = inp.H1, H2 = inp.H2;
    var E = B - D, C1 = inp.C1, C2 = inp.C2, C3 = inp.C3;
    var gA = inp.gA, gF = inp.gF, gc = inp.gc, q = inp.q, alfa = inp.alfa, beta = inp.beta;
    var Bs = A + B + C;
    var Base = Bs / cos(alfa);
    var H = H1 + H2 + tan(beta) * (C + E);
    R.geo = { E: E, Bs: Bs, Base: Base, H: H, Cmin: H1 * tan(45 - inp.phiA / 2) };
    R.geo.cunha = C >= R.geo.Cmin ? 'CUNHA DE SOLO' : 'CUNHA MORTA';
    if (E < 0) R.avisos.push('B (base do paramento) é menor que D (topo): E = B − D é negativo.');

    // Pesos
    var W = {
      W1: H2 * Bs * gc, W2: D * H1 * gc, W3: gc * E * H1 / 2, W4: gc * C2 * C3,
      Ws1: C * H1 * gA, Ws2: gA * (C + E) * (H - H1 - H2) / 2, Ws3: E * H1 / 2 * gA
    };
    // Braços em relação ao centro da base (positivo para o lado da biqueira)
    var c0 = Bs / 2;
    var nW = {
      W1: 0, W2: c0 - (A + D / 2), W3: c0 - (A + D + E / 3), W4: c0 - (C1 + C2 / 2),
      Ws1: c0 - (A + B + C / 2), Ws2: c0 - (A + D + (C + E) * 2 / 3), Ws3: c0 - (A + D + 2 * E / 3)
    };
    // Braços em relação ao ponto O (biqueira)
    var xO = {
      W1: Bs / 2, W2: A + D / 2, W3: A + D + E / 3, W4: C1 + C2 / 2,
      Ws1: C / 2 + A + B, Ws2: A + D + (E + C) * 2 / 3, Ws3: A + D + E * 2 / 3
    };
    R.W = W; R.nW = nW; R.xO = xO;
    var Wmuro = W.W1 + W.W2 + W.W3 + W.W4, Wsolo = W.Ws1 + W.Ws2 + W.Ws3;
    var sumW = Wmuro + Wsolo;
    var MW = 0; for (var k in W) MW += W[k] * nW[k];

    // ---------- EC7 estático: AC1 C1 e C2 ----------
    var delta = inp.fundacao === 'betao' ? inp.phiF : inp.phiF * 2 / 3;
    var hp = H2 + C3;
    var combos = [
      { nome: 'C1', sub: 'A1 + M1 + R1', gphi: 1.0, gcu: 1.0, gG: 1.35, gQ: 1.5 },
      { nome: 'C2', sub: 'A2 + M2 + R1', gphi: 1.25, gcu: 1.4, gG: 1.0, gQ: 1.3 }
    ];
    R.est = combos.map(function (cb) {
      var r = { cb: cb };
      r.phiAd = phiDesign(inp.phiA, cb.gphi);
      r.Ka = rankineKa(r.phiAd, beta);
      r.phiFd = phiDesign(inp.phiF, cb.gphi);
      r.Kp = (1 + sin(r.phiFd)) / (1 - sin(r.phiFd));
      r.Ia = 0.5 * r.Ka * gA * H * H; r.IaV = r.Ia * sin(beta); r.IaH = r.Ia * cos(beta);
      r.Iaq = r.Ka * q * H; r.IaqV = r.Iaq * sin(beta); r.IaqH = r.Iaq * cos(beta);
      r.Ip = inp.passivo ? (0.5 * r.Kp * gF * hp * hp) / 2 : 0;
      var vert = sumW + r.IaV * cb.gG + r.IaqV * cb.gQ;
      var hor = r.IaH * cb.gG + r.IaqH * cb.gQ;
      r.Hd = hor * cos(alfa) - vert * sin(alfa) - r.Ip;
      r.Vd = vert * cos(alfa) + hor * sin(alfa);
      r.Md = MW + r.IaV * cb.gG * (-c0) + r.IaH * cb.gG * (H / 3) + r.IaqV * cb.gQ * (-c0) + r.IaqH * cb.gQ * (H / 2) - r.Ip * hp / 3;
      r.ed = r.Md / r.Vd;
      r.excOK = r.ed <= Base / 6;
      r.Bl = Base - 2 * r.ed;
      // Deslizamento não drenado
      r.cud = inp.cu / cb.gcu;
      r.desNd = { Ed: r.Hd, Rd: r.cud * r.Bl };
      // Deslizamento drenado
      r.deltad = phiDesign(delta, cb.gphi);
      r.desD = { Ed: r.Hd, Rd: r.Vd * tan(r.deltad) };
      // Capacidade de carga não drenada (EC7 Anexo D)
      var bc = alfa > 0 ? 1 - 2 * rad(alfa) / (Math.PI + 2) : 1;
      var Al = r.Bl * 1;
      var icU = 0.5 * (1 + Math.sqrt(Math.max(0, 1 - r.Hd / (Al * r.cud))));
      if (r.Hd > Al * r.cud) icU = NaN;
      var qsob = gA * H2;
      var qr = (2 + Math.PI) * r.cud * 1 * icU * bc + qsob;
      r.capNd = { Ed: r.Vd, Rd: qr * r.Bl, ic: icU, bc: bc, q: qsob, qr: qr };
      // Capacidade de carga drenada (EC7 Anexo D)
      var f = r.phiFd;
      var Nq = Math.pow(tan(45 + f / 2), 2) * Math.exp(Math.PI * tan(f));
      var bq = Math.pow(1 - rad(alfa) * tan(f), 2);
      var gEf = inp.nf ? gF - 10 : gF;
      var Ng = 2 * (Nq - 1) * tan(f);
      var cd = inp.cl / cb.gphi;
      var base_i = 1 - r.Hd / (r.Vd + Al * cd / tan(f));
      var iq = Math.pow(base_i, 2), ig = Math.pow(base_i, 3);
      var Nc = (Nq - 1) / tan(f);
      var bcD = bq - (1 - bq) / (Nc * tan(f));
      var icD = iq - (1 - iq) / (Nc * tan(f));
      var sc = (1 * Nq - 1) / (Nq - 1);
      var qr2 = 0.5 * gEf * r.Bl * Ng * ig * 1 * bq + qsob * Nq * 1 * bq * iq + cd * Nc * bcD * icD * sc;
      r.capD = { Ed: r.Vd, Rd: qr2 * r.Bl, Nq: Nq, Ng: Ng, Nc: Nc, iq: iq, ig: ig, ic: icD, bq: bq, bc: bcD, sc: sc, gEf: gEf, q: qsob, c: cd, qr: qr2 };
      r.sigMax = r.Vd / Base * (1 + 6 * r.ed / Base);
      r.sigMin = r.Vd / Base * (1 - 6 * r.ed / Base);
      return r;
    });
    // EQU (derrubamento) — usa impulsos da C2 (M2)
    var c2 = R.est[1];
    var Mstb = 0.9 * (W.W1 * xO.W1 + W.W2 * xO.W2 + W.W3 * xO.W3 + W.W4 * xO.W4) +
      0.9 * (W.Ws1 * xO.Ws1 + W.Ws2 * xO.Ws2 + W.Ws3 * xO.Ws3) + c2.Ip * (hp / 3) * 0.9;
    var Mdst = 1.1 * (c2.IaV * (-Bs) + c2.IaH * H / 3) + 1.5 * (c2.IaqV * (-Bs) + c2.IaqH * H / 2);
    R.equ = { Ed: Mdst, Rd: Mstb };

    // ---------- EC8 ----------
    var S = sismo(inp, mun);
    R.sis = S;
    var kh = S.kh, kvAbs = S.kv;
    var phiAs = phiDesign(inp.phiA, 1.1);
    var ka_s = rankineKa(phiAs, beta);
    var Ia_s = 0.5 * ka_s * gA * H * H;
    var Iq_s = ka_s * q * H;
    R.sisImp = { phiAd: phiAs, ka: ka_s, Ia: Ia_s, IaH: Ia_s * cos(beta), IaV: Ia_s * sin(beta), Iq: Iq_s, IqH: Iq_s * cos(beta) };
    // Polígonos (centros de gravidade)
    var polyMuro = [[0, 0], [C1, 0], [C1, -C3], [C1 + C2, -C3], [C1 + C2, 0], [Bs, 0], [Bs, H2], [A + B, H2], [A + D, H2 + H1], [A, H2 + H1], [A, H2], [0, H2]];
    var polySolo = [[A + B, H2], [Bs, H2], [Bs, H1 + H2 + (C + E) * tan(beta)], [A + D, H1 + H2]];
    var gM = shoelace(polyMuro), gS = shoelace(polySolo);
    R.cg = { muro: gM, solo: gS, polyMuro: polyMuro, polySolo: polySolo };
    var phiFs = phiDesign(inp.phiF, 1.1);
    var cuS = inp.cu / 1.15;
    R.sisCasos = [kvAbs, -kvAbs].map(function (kv) {
      var r = { kv: kv };
      r.theta = deg(Math.atan(kh / (1 + kv)));
      var mo = kaeMO(phiAs, beta, r.theta);
      r.Kae = mo.K; r.moValido = mo.valid;
      r.Iae = 0.5 * r.Kae * gA * (1 + kv) * H * H;
      r.dIae = r.Iae - Ia_s;
      r.dH = r.dIae * cos(beta); r.dV = r.dIae * sin(beta);
      r.Iq = inp.psi2 * q * H * r.Kae * (1 + kv);
      r.IqH = r.Iq * cos(beta); r.IqV = r.Iq * sin(beta);
      // Forças
      r.F = [
        { n: 'Inércia do muro', h: kh * Wmuro, y: gM.y, v: Wmuro * (1 + kv), x: c0 - gM.x },
        { n: 'Inércia das terras', h: kh * Wsolo, y: gS.y, v: Wsolo * (1 + kv), x: c0 - gS.x },
        { n: 'Impulso ativo estático', h: Ia_s * cos(beta), y: H / 3, v: Ia_s * sin(beta), x: c0 - Bs },
        { n: 'Acréscimo sísmico ΔIae', h: r.dH, y: H / 2, v: r.dV, x: c0 - Bs },
        { n: 'Sobrecarga (ψ2·q)', h: r.IqH, y: H / 2, v: r.IqV, x: c0 - Bs }
      ];
      r.Ved = 0; r.Ned = 0; r.Med = 0;
      r.F.forEach(function (f) { r.Ved += f.h; r.Ned += f.v; r.Med += f.h * f.y + f.v * f.x; });
      r.ed = r.Med / r.Ned;
      r.Bl = Bs - 2 * r.ed;
      r.edOK = r.ed <= Base / 3;
      r.sigMax = r.Ned / Base * (1 + 6 * r.ed / Base);
      r.sigMin = r.Ned / Base * (1 - 6 * r.ed / Base);
      // Impulso passivo sísmico à frente da sapata e dente (opções; desligadas = folha)
      var th = r.theta, sq = Math.sqrt(Math.max(0, sin(phiFs) * sin(phiFs - th)));
      r.Kpe = Math.pow(cos(phiFs - th), 2) / (cos(th) * Math.pow(1 - sq, 2)); // EN 1998-5 (E.4), paramento vertical, terreno horizontal, δ = 0
      var frac = inp.epFrac === undefined ? 0.5 : inp.epFrac;
      var h0 = Math.max(0, H2 + inp.hf - (inp.hIgn || 0));
      var gk = gF * (1 + kv);
      var EpF = function (hh) { return frac * 0.5 * r.Kpe * gk * hh * hh; };
      r.ep = { h0: h0, frac: frac, Ep: EpF(h0), EpDente: EpF(h0 + C3) - EpF(h0), EpAmbos: EpF(h0 + C3) };
      var rC = cuS * r.Bl, rA = r.Ned * tan(phiFs);
      r.opcoes = {
        folha: { coes: rC, atr: rA },
        ep: { coes: rC + r.ep.Ep, atr: rA + r.ep.Ep },
        dente: { coes: rC + r.ep.EpDente, atr: rA + r.ep.EpDente },
        ambos: { coes: rC + r.ep.EpAmbos, atr: rA + r.ep.EpAmbos }
      };
      var add = (inp.sEp ? r.ep.Ep : 0) + (inp.sDente ? r.ep.EpDente : 0);
      r.epAdd = add;
      r.desCoes = { Ed: r.Ved, Rd: rC + add };
      r.desAtr = { Ed: r.Ved, Rd: rA + add };
      // Capacidade de carga drenada EC7 Anexo D com ações sísmicas
      var cd = inp.cl / 1.1;
      var Nq = Math.pow(tan(45 + phiFs / 2), 2) * Math.exp(Math.PI * tan(phiFs));
      var Ng = 2 * (Nq - 1) * tan(phiFs);
      var Nc = (Nq - 1) / tan(phiFs);
      var bq = Math.pow(1 - rad(alfa) * tan(phiFs), 2);
      var bc = bq - (1 - bq) / (Nc * tan(phiFs));
      var gEf = inp.nf ? gF - 10 : gF;
      var qs = gF * (H2 + inp.hf);
      var bi = 1 - r.Ved / (r.Ned + r.Bl * cd / tan(phiFs));
      var iq = Math.pow(bi, 2), ig = Math.pow(bi, 3), ic = iq - (1 - iq) / (Nc * tan(phiFs));
      var qr = 0.5 * gEf * r.Bl * Ng * ig * 1 * bq + qs * Nq * 1 * bq * iq + cd * Nc * bc * 1 * ic;
      r.capEC7 = { Ed: r.Ned, Rd: qr * r.Bl, iq: iq, ig: ig, ic: ic, qr: qr, Nq: Nq, Ng: Ng, Nc: Nc, q: qs };
      // EN 1998-5 Anexo F
      r.anexoF = {};
      var rho = gF / 10, ag = S.gov.ag, Sg = S.gov.S;
      ['coerente', 'incoerente'].forEach(function (tp) {
        var P = ANEXO_F[tp], Nmax, Fb;
        if (tp === 'coerente') { Nmax = (Math.PI + 2) * cuS * Bs; Fb = rho * ag * Sg * Bs / cuS; }
        else { Nmax = 0.5 * rho * 9.81 * (1 + (kv >= 0 ? 1 : -1) * 0.5 * ag * Sg / 9.81) * Bs * Bs * Ng; Fb = ag / (10 * tan(phiFs)); }
        var K = function (lam) {
          var N = lam * r.Ned / Nmax, V = lam * r.Ved / Nmax, M = lam * r.Med / (Nmax * Bs);
          var den = Math.pow(1 - P.m * Math.pow(Fb, P.k), P.kp) - N;
          return (Math.pow(1 - P.e * Fb, P.cT) * Math.pow(P.beta * V, P.cT)) / (Math.pow(N, P.a) * Math.pow(den, P.b)) +
            (Math.pow(1 - P.f * Fb, P.cMp) * Math.pow(P.gamma * M, P.cM)) / (Math.pow(N, P.c) * Math.pow(den, P.d)) - 1;
        };
        var val = K(1);
        if (!isFinite(val)) val = Infinity;
        // fator de carga λ tal que K(λ)=0 (comparação com o EC7)
        // K não é monótono em λ (cargas muito pequenas também falham por excentricidade),
        // por isso procura-se o limite superior da zona admissível numa grelha logarítmica.
        var Kf = function (l) { var v = K(l); return isFinite(v) ? v : Infinity; };
        var lam = 0, last = -1;
        for (var g = 0; g <= 400; g++) {
          var l = Math.pow(10, -2 + 4 * g / 400);
          if (Kf(l) <= 0) last = l;
          else if (last > 0 && l > last) {
            var lo = last, hi = l;
            for (var it = 0; it < 60; it++) { var mid = (lo + hi) / 2; if (Kf(mid) <= 0) lo = mid; else hi = mid; }
            lam = lo; if (l > 1) break; last = -1;
          }
        }
        if (last > 0 && lam < last) lam = last;
        r.anexoF[tp] = { Nmax: Nmax, F: Fb, N: r.Ned / Nmax, V: r.Ved / Nmax, M: r.Med / (Nmax * Bs), K: val, ok: val <= 0, lambda: lam };
      });
      // Derrubamento (ponto O)
      r.Mrd = Wmuro * (1 + kv) * gM.x + Wsolo * (1 + kv) * gS.x - kh * Wmuro * gM.y - kh * Wsolo * gS.y;
      r.Msd = Ia_s * cos(beta) * H / 3 + r.IqH * H / 2 + r.dH * H / 2 - (Ia_s * sin(beta) + r.IqV + r.dV) * Bs;
      return r;
    });

    // ---------- EC2 armaduras ----------
    var bt = BETAO[inp.betao];
    var fcd = bt.fck * 1e3 / 1.5, fyd = 500e3 / 1.15, fyk = 500, Es = 210;
    var cob = inp.cob;
    var AS1p = asProv(inp.AS1), AS2p = asProv(inp.AS2), AS3p = asProv(inp.AS3), AS4p = asProv(inp.AS4), ASdp = asProv(inp.ASd);
    var dBase = D + E - cob;
    var kPar = Math.min(1 + Math.sqrt(200 / (dBase * 1000)), 2);
    var rhoPar = AS1p * 1e-4 / dBase;
    var dSap = H2 - cob;
    var kSap = Math.min(1 + Math.sqrt(200 / (dSap * 1000)), 2);
    var rhoSap = AS4p * 1e-4 / dSap;
    var c1 = R.sisCasos[0], c2s = R.sisCasos[1];
    var IaH = R.sisImp.IaH, IqH = R.sisImp.IqH, psi2 = inp.psi2;
    var vrdc = function (k, rho, d) { return 0.18 / 1.5 * k * Math.pow(100 * rho * bt.fck, 1 / 3) * d * 1000; };
    var vrdcmin = function (k, d) { return 0.035 * Math.pow(k, 1.5) * Math.sqrt(bt.fck) * d * 1000; };
    var flex = function (M, d) {
      var mu = M / (d * d * fcd);
      var w = (1 - Math.sqrt(1 - 2.42 * mu)) / 1.21;
      return { mu: mu, w: w, As: w * d * fcd / fyd * 1e4, Asmin: 0.26 * bt.fctm / fyk * d * 1e4 };
    };
    var par = [0.25, 0.5, 0.75, 1].map(function (fr, i) {
      var x = H1 * fr, M, V, d;
      if (i < 3) {
        var est = IaH * Math.pow(x / H, 2) * (x / 3);
        M = Math.max(1.35 * est + 1.5 * (IqH / H * x * x / 2),
          est + (c1.dH / H * x) * (x / 2) + psi2 * (IqH / H * x * x / 2),
          est + (c2s.dH / H * x) * (x / 2) + psi2 * (IqH / H * x * x / 2));
        d = D + x * E / H1 - cob;
      } else {
        var arm1 = H1 / 3 + H2 / 2, arm2 = H1 / 2 + H2 / 2;
        var e0 = IaH * Math.pow(H1 / H, 2) * arm1;
        M = Math.max(1.35 * e0 + 1.5 * (IqH / H * H1) * arm2,
          e0 + (c1.dH / H * H1) * arm2 + psi2 * (IqH / H * H1) * arm2,
          e0 + (c2s.dH / H * H1) * arm2 + psi2 * (IqH / H * H1) * arm2);
        d = D + E - cob;
        x = H1 + H2 / 2;
      }
      var xs = i < 3 ? x : H1;
      var Vst = xs * xs / 2 * ka_s * gA;
      V = Math.max(1.35 * Vst + 1.5 * (xs * q * ka_s), Vst + psi2 * xs * q * ka_s + c1.dH / H * xs, Vst + psi2 * xs * q * ka_s + c2s.dH / H * xs);
      var fl = flex(M, d);
      return { x: x, M: M, V: V, d: d, VRdc: vrdc(kPar, rhoPar, d), VRdcmin: vrdcmin(kPar, d), mu: fl.mu, w: fl.w, As: fl.As, Asmin: fl.Asmin };
    });
    // Dispensa de armadura (armadura reduzida)
    var dDisp = par[1].d;
    var wD = ASdp * 1e-4 / dDisp * fyd / fcd;
    var MRdD = (wD - 0.605 * wD * wD) * dDisp * dDisp * fcd;
    var xDisp = Math.min(H1, par[2].x - (par[2].x - par[1].x) * (par[2].M - MRdD) / (par[2].M - par[1].M));
    var fbd = 2.25 * 1 * 1 * bt.fctk / 1.5;
    var lb = roundUp((inp.phiEq / 4 * 500 / 1.15 / fbd) * 1e-3, 1);
    var Hdisp = roundUp(H1 - Math.min(Math.max(xDisp, 0), H1) + lb, 1);
    var pb = par[3];
    var ASTpar = pb.V > Math.max(pb.VRdc, pb.VRdcmin) ? pb.V / (pb.d * 0.9 * fyd * 1.73) * 1e4 : null;

    // Sapata: envolvente de dois cenários STR
    //  'desf' : 1,35·G + 1,5·Q (peso e sobrecarga desfavoráveis)
    //  'fav'  : peso favorável (γG = 1,0, sem sobrecarga sobre o calcanhar) com impulsos majorados (1,35 / 1,5)
    var e1 = R.est[0];
    var x0 = A + B / 2;
    // reação do terreno σ(x) linear por troços (x a partir da biqueira), com descolamento
    var reacao = function (V, M) {
      var e = M / V, ae = Math.abs(e), r = { e: e };
      if (ae <= Base / 6) {
        r.sT = V / Base * (1 + 6 * e / Base); r.sH = V / Base * (1 - 6 * e / Base);
        r.a = r.sT; r.b = (r.sH - r.sT) / Base; r.x1 = 0; r.x2 = Base; r.Lc = Base;
      } else {
        var L = 3 * (Base / 2 - ae), sm = 2 * V / L; r.Lc = L;
        if (e > 0) { r.sT = sm; r.sH = 0; r.a = sm; r.b = -sm / L; r.x1 = 0; r.x2 = L; }
        else { r.sT = 0; r.sH = sm; r.b = sm / L; r.a = sm - r.b * Base; r.x1 = Base - L; r.x2 = Base; }
      }
      r.k = Math.abs(r.b);
      r.at = function (x) { return (x < r.x1 - 1e-12 || x > r.x2 + 1e-12) ? 0 : Math.max(0, r.a + r.b * x); };
      return r;
    };
    // resultante (F) e momento em relação a xr (M = ∫σ·(x − xr)) de σ no intervalo [u, w]
    var integra = function (r, u, w, xr) {
      var lo = Math.max(u, r.x1), hi = Math.min(w, r.x2);
      if (hi <= lo) return { F: 0, M: 0 };
      var a = r.a, b = r.b, d1 = hi - lo, d2 = (hi * hi - lo * lo) / 2, d3 = (hi * hi * hi - lo * lo * lo) / 3;
      return { F: a * d1 + b * d2, M: a * d2 + b * d3 - xr * (a * d1 + b * d2) };
    };
    var cenario = function (id, gGw, gQw) {
      var V = gGw * sumW + 1.35 * e1.IaV + 1.5 * e1.IaqV + gQw * q * C;
      var M = gGw * MW + 1.35 * (e1.IaV * (-c0) + e1.IaH * H / 3) + 1.5 * (e1.IaqV * (-c0) + e1.IaqH * H / 2) + gQw * q * C * nW.Ws1;
      var r = reacao(V, M);
      var Lh = Base - x0;
      var toe = integra(r, 0, x0, x0), heel = integra(r, x0, Base, x0);
      var pInf = gGw * gc * H2, pSup = gGw * (gA * H1 + gc * H2) + gQw * q;
      return {
        id: id, nome: id === 'desf' ? '1,35·G + 1,5·Q' : 'G favorável (γG = 1,0, sem q) + impulsos 1,35 / 1,5',
        V: V, M: M, e: r.e, sT: r.sT, sH: r.sH, k: r.k, Lc: r.Lc, sx0: r.at(x0), pSup: pSup, pInf: pInf,
        Minf: -toe.M - pInf * x0 * x0 / 2, Vinf: toe.F - pInf * x0,
        Mup: heel.M, Vup: heel.F, Msup: pSup * Lh * Lh / 2 - heel.M, Vsup: pSup * Lh - heel.F
      };
    };
    var cDesf = cenario('desf', 1.35, 1.5), cFav = cenario('fav', 1.0, 0);
    var gov = function (k) { return cFav[k] > cDesf[k] ? cFav : cDesf; };
    var gMi = gov('Minf'), gVi = gov('Vinf'), gMs = gov('Msup'), gVs = gov('Vsup');
    var Minf = gMi.Minf, Vinf = gVi.Vinf, Msup = gMs.Msup, Vsup = gVs.Vsup;
    var Vstr = cDesf.V, Mstr = cDesf.M, eS = cDesf.e, sT = cDesf.sT, sH = cDesf.sH, kd = cDesf.k, sx0 = cDesf.sx0, Lc = Base - x0, Mup = cDesf.Mup, Vup = cDesf.Vup, pSup = cDesf.pSup;
    var fInf = flex(Minf, dSap), fSup = flex(Msup, dSap);
    var sap = {
      Vstr: Vstr, Mstr: Mstr, e: eS, sT: sT, sH: sH, k: kd, x0: x0, sx0: sx0, Lc: Lc, Mup: Mup, Vup: Vup, pSup: pSup,
      cenarios: [cDesf, cFav],
      inf: { M: Minf, V: Vinf, govM: gMi.id, govV: gVi.id, d: dSap, VRdc: vrdc(kSap, rhoSap, dSap), VRdcmin: vrdcmin(kSap, dSap), mu: fInf.mu, w: fInf.w, As: fInf.As, Asmin: fInf.Asmin },
      sup: { M: Msup, V: Vsup, govM: gMs.id, govV: gVs.id, d: dSap, VRdc: vrdc(kSap, rhoSap, dSap), VRdcmin: vrdcmin(kSap, dSap), mu: fSup.mu, w: fSup.w, As: fSup.As, Asmin: fSup.Asmin }
    };
    var ASTsap = sap.inf.V > Math.max(sap.inf.VRdc, sap.inf.VRdcmin) ? sap.inf.V / (dSap * 0.9 * fyd * 1.73) * 1e4 : null;

    var AS1req = Math.max(pb.As, pb.Asmin, sap.sup.As, sap.sup.Asmin);
    var AS4req = Math.max(sap.inf.As, sap.inf.Asmin);

    // Fendilhação
    var K0 = 1 - sin(inp.phiA);
    var Mcqp = K0 * H1 * H1 / 2 * H1 / 3 * gA + psi2 * K0 * q * H1 * H1 / 2;
    var hT = dBase + cob, b = 1, As_ = AS1p * 1e-4, n = Es / bt.Ec;
    var Mcr = bt.fctm * 1e3 * b * hT * hT / 6;
    var secao = function (nn) {
      var x = (Math.sqrt(As_) * Math.sqrt(nn) * Math.sqrt(As_ * nn + 2 * b * dBase) - As_ * nn) / b;
      return { x: x, I: b * x * x * x / 3 + As_ * nn * Math.pow(dBase - x, 2) };
    };
    var s1 = secao(n);
    var sc = Mcqp * 1e-3 / s1.I * s1.x;
    var flu = sc < 0.45 * bt.fck ? 'primária' : 'secundária';
    var nEf = flu === 'primária' ? 15 : 18;
    var s2 = secao(nEf);
    var ss = nEf * Mcqp * 1e-3 / s2.I * (dBase - s2.x);
    var Act = ((b * hT * hT / 2 + n * As_ * cob) / (b * hT + n * As_)) * b;
    var hcef = Math.min(2.5 * (hT - dBase), (hT - s2.x) / 3, hT / 2);
    var Acef = b * hcef, rhoEf = As_ / Acef;
    var srmax = 3.4 * cob * 1000 + 0.8 * 0.5 * 0.425 * inp.phiEq / rhoEf;
    var eps = Math.max((ss * 1e3 - 0.4 * bt.fctm * 1e3 / rhoEf * (1 + n * rhoEf)) / (Es * 1e6), 0.6 * ss * 1e3 / (Es * 1e6));
    var wk = srmax * eps;
    var AsminF = 0.4 * 1 * bt.fctm * Act / (0.8 * fyk) * 1e4;
    var fend = { K0: K0, Mcqp: Mcqp, Mcr: Mcr, fissura: Mcr < Mcqp, x1: s1.x, I1: s1.I, sc: sc, flu: flu, nEf: nEf, x2: s2.x, I2: s2.I, ss: ss, ssOK: ss < 0.8 * fyk, scOK: sc < 0.45 * bt.fck, Act: Act, hcef: hcef, rhoEf: rhoEf, srmax: srmax, eps: eps, wk: wk, wkOK: wk < inp.wmax, AsminF: AsminF, AsminFOK: AsminF < AS1p };

    R.arm = {
      bt: bt, fcd: fcd, fyd: fyd, kPar: kPar, kSap: kSap, rhoPar: rhoPar, rhoSap: rhoSap, par: par, sap: sap,
      AS1: { req: AS1req, prov: AS1p }, AS2: { req: AS1p / 4, prov: AS2p }, AS3: { req: AS1p / 4, prov: AS3p }, AS4: { req: AS4req, prov: AS4p },
      ASTpar: ASTpar, ASTsap: ASTsap, disp: { As: ASdp, MRd: MRdD, x: xDisp, H: Hdisp }, lb: lb, fbd: fbd,
      Smin: Math.max(2, inp.dg / 10 + 0.5), Smax: Math.min(30, 2 * D * 100), fend: fend
    };
    return R;
  }

  return { calcular: calcular, sismo: sismo, asProv: asProv, BETAO: BETAO, ANEXO_F: ANEXO_F };
})();
if (typeof module !== 'undefined') module.exports = MurosCalc;

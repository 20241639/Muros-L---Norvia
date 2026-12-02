/* Relatório de cálculo NRV: um modelo comum e três saídas (HTML, DOCX, PDF). */
var NRVReport = (function () {
  var BLUE = '#014B96', BLUE_HEX = '014B96', INK = '15202E', MUTED = '5A6779', LINE = 'D5DDE8', SOFT = 'E9F0F8', OKC = '17803D', KOC = 'C62828';
  var nf = function (v, d) { if (v === null || v === undefined || !isFinite(v)) return '—'; d = d === undefined ? 2 : d; return v.toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var ok = function (b) { return b ? 'OK' : 'KO'; };
  var bar = function (b) { return 'Ø' + b.d + ' // ' + nf(b.s, b.s % 1 ? 1 : 0); };

  var NORMAS = [
    ['NP EN 1990:2009', 'Eurocódigo 0: Bases para o projeto de estruturas'],
    ['NP EN 1991-1-1:2009', 'Eurocódigo 1: Ações em estruturas. Parte 1-1: Ações gerais (pesos volúmicos, pesos próprios, sobrecargas)'],
    ['NP EN 1992-1-1:2010', 'Eurocódigo 2: Projeto de estruturas de betão. Parte 1-1: Regras gerais e regras para edifícios'],
    ['NP EN 1997-1:2010', 'Eurocódigo 7: Projeto geotécnico. Parte 1: Regras gerais (Abordagem de Cálculo 1, Anexo D)'],
    ['NP EN 1998-1:2010', 'Eurocódigo 8: Projeto de estruturas para resistência aos sismos. Parte 1: Regras gerais, ações sísmicas e regras para edifícios (com Anexo Nacional)'],
    ['NP EN 1998-5:2010', 'Eurocódigo 8: Projeto de estruturas para resistência aos sismos. Parte 5: Fundações, estruturas de suporte e aspetos geotécnicos (Anexos E e F)']
  ];
  var PRESSUPOSTOS = [
    ['Modelo e geometria', [
      ['Modelo', 'Muro em L de betão armado, por metro de desenvolvimento, em estado plano de deformação. Pesos próprios com γ do betão indicado nos dados.'],
      ['Altura de cálculo', 'H = H1 + H2 + (C + E)·tan β, medida na vertical do calcanhar (paramento virtual).'],
      ['Solo sobre a sapata', 'O aterro sobre o calcanhar é considerado parte do bloco estabilizante (pesos W1 a W4 do muro e Ws1 a Ws3 do solo).'],
      ['Base inclinada', 'Com inclinação α da base, as forças são projetadas: Hd = H·cos α − V·sin α e Vd = V·cos α + H·sin α.'],
      ['Nível freático', 'Quando indicado ao nível da fundação, usa-se γ\' = γ − 10 kN/m³ no termo de peso da capacidade de carga. Não se consideram impulsos hidrostáticos sobre o muro.'],
      ['Sobrecarga', 'Sobrecarga uniforme q sobre o terrapleno, tratada como ação variável.']
    ]],
    ['Situação persistente (EC7, Abordagem de Cálculo 1)', [
      ['Combinação 1', 'A1 + M1 + R1: γG = 1,35; γQ = 1,50; γφ\' = 1,00; γcu = 1,00.'],
      ['Combinação 2', 'A2 + M2 + R1: γG = 1,00; γQ = 1,30; γφ\' = 1,25; γcu = 1,40.'],
      ['Parâmetros de cálculo', 'φ\'d = atan(tan φ\'k / γφ\'); cu,d = cu,k / γcu; c\'d = c\'k / γφ\'.'],
      ['Impulso ativo', 'Rankine com terrapleno inclinado β (Ka função de β e φ\'d). Ia = ½·Ka·γ·H², aplicado a H/3; Iaq = Ka·q·H, aplicado a H/2. Componente vertical aplicada na vertical do calcanhar.'],
      ['Impulso passivo', 'Opcional. Kp = (1 + sin φ\'d)/(1 − sin φ\'d); considera-se metade de ½·Kp·γ·(H2 + C3)².'],
      ['Excentricidade', 'Momentos em relação ao centro da base; e = M/V ≤ B/6 (base totalmente comprimida).'],
      ['Tensões no solo', 'Distribuição linear: σ = V/B·(1 ± 6e/B).'],
      ['Deslizamento não drenado', 'Hd ≤ cu,d·B\', com B\' = B − 2e.'],
      ['Deslizamento drenado', 'Hd ≤ Vd·tan δd, com δ = φ\' (sapata betonada contra o terreno) ou δ = 2/3·φ\' (sapata pré-fabricada).'],
      ['Capacidade de carga não drenada', 'EC7, Anexo D: qr = (π + 2)·cu,d·bc·ic + q, com q = γ·H2 e ic = ½·(1 + √(1 − H/(A\'·cu,d))).'],
      ['Capacidade de carga drenada', 'EC7, Anexo D: Nq, Nc e Nγ = 2·(Nq − 1)·tan φ\'d; fatores de inclinação da carga com m = 2 (sapata contínua); área efetiva B\' = B − 2e.'],
      ['Derrubamento (EQU)', 'Momentos em relação à aresta exterior O da biqueira. Ações estabilizantes × 0,9 (pesos e passivo); ações instabilizantes Ia × 1,1 e Iaq × 1,5, com impulsos calculados com os parâmetros da combinação 2.']
    ]],
    ['Situação sísmica (EC8-1 e EC8-5)', [
      ['Ação sísmica', 'agR por zona do Anexo Nacional (ação tipo 1 e tipo 2) e município; ag = γI·agR. Uma ação sem zona atribuída é tomada como nula.'],
      ['Coeficiente de importância', 'Tipo 1: γI = 0,65 / 1,00 / 1,45 / 1,95. Tipo 2: 0,75 / 1,00 / 1,25 / 1,50 (Continente e Madeira) ou 0,85 / 1,00 / 1,15 / 1,35 (Açores), para as classes I a IV.'],
      ['Solo', 'Smáx por tipo de terreno: A 1,00; B 1,35; C 1,60; D 2,00; E 1,80. S = Smáx para ag ≤ 1 m/s², S = 1,0 para ag ≥ 4 m/s², com interpolação linear entre ambos.'],
      ['Coeficientes sísmicos', 'EC8-5, 7.3.2.2: kh = α·S/r, com α = ag/g e r = 2,0, 1,5 ou 1,0 consoante o deslocamento admissível dr. kv = ±0,5·kh. Governa a ação tipo com maior kh. Analisam-se +kv e −kv.'],
      ['Impulso sísmico', 'Mononobe-Okabe (EC8-5, Anexo E), com φ\'d = atan(tan φ\'/1,1), δ = β e θ = atan(kh/(1 ± kv)). Se φ\' − β − θ < 0 usa-se a expressão E.3, com aviso.'],
      ['Aplicação dos impulsos', 'Eae = ½·KAE·γ·(1 ± kv)·H². A parcela estática é aplicada a H/3 e o incremento sísmico ΔEae a H/2. Sobrecarga: ψ2·q·H·KAE·(1 ± kv), aplicada a H/2.'],
      ['Forças de inércia', 'kh·W aplicada no centro de gravidade de cada parcela do muro e do solo; forças verticais W·(1 ± kv).'],
      ['Deslizamento', 'Solo coesivo: VEd ≤ cu/1,15·B\'. Solo friccional: VEd ≤ NEd·tan φ\'d. Mostram-se os dois casos.'],
      ['Resistência passiva e dente', 'Opcionais e desligados por defeito. Kpe pela expressão E.4 com δ = 0; Ep = f·½·Kpe·γ·(1 ± kv)·h², com h = H2 + hf menos a profundidade desprezada; o dente acrescenta a altura C3.'],
      ['Capacidade de carga (EC7)', 'EC7, Anexo D com q\' = γ·(H2 + hf) e c\'d = c\'/1,1, fatores de inclinação e área efetiva.'],
      ['Capacidade de carga (EC8-5)', 'EC8-5, Anexo F, para solo coerente ou incoerente (escolha do utilizador), com os parâmetros do Quadro F.1, Nmáx por tipo de solo e ρ = γ/10 (t/m³). Indica-se qual dos critérios governa através do fator λ.'],
      ['Derrubamento e excentricidade', 'Momentos em relação à aresta O; excentricidade limitada a e ≤ B/3.']
    ]],
    ['Betão armado (EC2)', [
      ['Materiais', 'fcd = fck/1,5; aço A500 com fyd = 500/1,15 = 434,8 MPa; Es = 210 GPa. Propriedades do betão pelo Quadro 3.1.'],
      ['Esforços no paramento', 'Envolvente de 1,35·G + 1,5·Q e das situações sísmicas (+kv e −kv), em quatro secções (H1/4 a H1). Impulsos com Ka obtido com γφ\' = 1,1.'],
      ['Esforços na sapata', 'Envolvente de dois cenários STR: 1,35·G + 1,5·Q, e peso favorável (γG = 1,0, sem sobrecarga sobre o calcanhar) com os impulsos majorados por 1,35 e 1,5. Tensões lineares no terreno, com descolamento quando e > B/6. Biqueira (AS4, armadura inferior) e calcanhar (AS1, armadura superior); indica-se o cenário que governa.'],
      ['Flexão', 'Retângulo simplificado: ω = (1 − √(1 − 2,42·μ))/1,21; As,min = 0,26·fctm/fyk·b·d.'],
      ['Esforço transverso', 'Sem armadura específica se VEd ≤ VRd,c = 0,18/1,5·k·(100·ρl·fck)^(1/3)·b·d, com mínimo VRd,c,min = 0,035·k^1,5·√fck·b·d.'],
      ['Armaduras secundárias', 'AS2 (face exterior do paramento) e AS3 (distribuição) iguais a 1/4 de AS1.'],
      ['Fendilhação', 'Combinação quase-permanente com K0 = 1 − sin φ\' e ψ2·q. Coeficiente de homogeneização n = 15 ou 18 consoante σc ≤ 0,45·fck. sr,máx = 3,4·c + 0,425·k1·k2·φ/ρp,eff (k1 = 0,8; k2 = 0,5); wk ≤ wmáx; As,min = 0,4·fctm·Act/(0,8·fyk).'],
      ['Recobrimento', 'O recobrimento indicado nos dados define a altura útil d e o termo c de sr,máx.'],
      ['Amarração', 'lb = φ/4·fyd/fbd, com fbd = 2,25·η1·η2·fctk,0,05/1,5 (η1 = η2 = 1).'],
      ['Dispensa de armadura', 'AS1 completa até à altura em que o momento resistente da armadura reduzida é suficiente, acrescida de lb.'],
      ['Espaçamentos', 'Mínimo: máx(2 cm; dg/10 + 0,5 cm). Máximo: mín(30 cm; 2·espessura).']
    ]]
  ];
  // ---------------- Modelo ----------------
  function build(I, R, f, meta, MUN, opts) {
    var S = [], g = R.geo;
    var on = function (k) { return !opts || opts[k] !== false; };
    var onv = function (g, k) { return on(k) && on(g + '.' + k); };
    var fora = [];
    var all = [];
    // Resumo
    var resumo = [];
    R.est.forEach(function (r) {
      var nm = 'AC1 ' + r.cb.nome;
      if (!on(r.cb.nome.toLowerCase())) { fora.push('estático ' + nm); return; }
      [['Deslizamento não drenado', r.desNd, 'vDesNd'], ['Deslizamento drenado', r.desD, 'vDesD'], ['Capacidade de carga não drenada', r.capNd, 'vCapNd'], ['Capacidade de carga drenada', r.capD, 'vCapD']].forEach(function (it) {
        if (!onv(r.cb.nome.toLowerCase(), it[2])) return;
        var o = it[1].Ed < it[1].Rd; all.push(o);
        resumo.push([nm, it[0], nf(it[1].Ed), nf(it[1].Rd), nf(it[1].Rd / it[1].Ed), ok(o)]);
      });
    });
    var equOK = R.equ.Ed < R.equ.Rd;
    if (on('equ')) { all.push(equOK); resumo.push(['EQU', 'Derrubamento', nf(R.equ.Ed), nf(R.equ.Rd), nf(R.equ.Rd / R.equ.Ed), ok(equOK)]); } else fora.push('derrubamento EQU');
    var semSismo = R.sis.kh === 0, gov = { v: Infinity, n: '' };
    if (!semSismo) R.sisCasos.forEach(function (c) {
      var nm = 'Sismo kv ' + (c.kv >= 0 ? '+' : '−');
      var gk = c.kv >= 0 ? 'kvp' : 'kvm', onS = function (k) { return onv(gk, k); };
      if (!on(gk)) { fora.push('sísmico ' + nm.slice(6)); return; }
      var F = c.anexoF[f.tipoF], e7 = c.capEC7, fsE = e7.Rd / e7.Ed;
      var rows = [['Deslizamento, solo coesivo', c.desCoes, 'vSDesC'], ['Deslizamento, resistência atrítica', c.desAtr, 'vSDesA']];
      rows.forEach(function (it) { if (!onS(it[2])) return; var o = it[1].Ed <= it[1].Rd; all.push(o); resumo.push([nm, it[0], nf(it[1].Ed), nf(it[1].Rd), nf(it[1].Rd / it[1].Ed), ok(o)]); });
      if (onS('vSAnF')) {
        all.push(F.ok);
        if (F.lambda < gov.v) gov = { v: F.lambda, n: 'EC8-5 Anexo F' };
        resumo.push([nm, 'Capacidade de carga, EC8-5 Anexo F (' + f.tipoF + ')', 'critério ' + nf(F.K, 3), '≤ 0', 'λ ' + nf(F.lambda), ok(F.ok)]);
      }
      if (onS('vSEC7')) {
        all.push(e7.Ed <= e7.Rd);
        if (fsE < gov.v) gov = { v: fsE, n: 'EC7 Anexo D' };
        resumo.push([nm, 'Capacidade de carga, EC7 Anexo D', nf(e7.Ed), nf(e7.Rd), nf(fsE), ok(e7.Ed <= e7.Rd)]);
      }
      var oM = c.Msd <= c.Mrd;
      if (onS('vSDer')) { all.push(oM); resumo.push([nm, 'Derrubamento', nf(c.Msd), nf(c.Mrd), nf(c.Mrd / c.Msd), ok(oM)]); }
      if (onS('vSExc')) { all.push(c.edOK); resumo.push([nm, 'Excentricidade ed ≤ B/3', nf(c.ed), nf(g.Base / 3), '', ok(c.edOK)]); }
    });
    var VN = { vDesNd: 'deslizamento não drenado', vDesD: 'deslizamento drenado', vCapNd: 'capacidade de carga não drenada', vCapD: 'capacidade de carga drenada', vSDesC: 'deslizamento coesivo', vSDesA: 'deslizamento atrítico', vSAnF: 'capacidade de carga pelo Anexo F', vSEC7: 'capacidade de carga pelo EC7 Anexo D', vSDer: 'derrubamento', vSExc: 'excentricidade' };
    [['c1', 'C1', ['vDesNd', 'vDesD', 'vCapNd', 'vCapD']], ['c2', 'C2', ['vDesNd', 'vDesD', 'vCapNd', 'vCapD']]].concat(semSismo ? [] : [['kvp', 'sismo kv +', ['vSDesC', 'vSDesA', 'vSAnF', 'vSEC7', 'vSDer', 'vSExc']], ['kvm', 'sismo kv −', ['vSDesC', 'vSDesA', 'vSAnF', 'vSEC7', 'vSDer', 'vSExc']]]).forEach(function (g) {
      if (!on(g[0])) return;
      var off = g[2].filter(function (k) { return !onv(g[0], k); });
      if (off.length) fora.push(g[1] + ': ' + off.map(function (k) { return VN[k]; }).join(', '));
    });
    var A = R.arm;
    var armOK = [A.AS1, A.AS2, A.AS3, A.AS4].every(function (a) { return a.prov >= a.req; }) && A.fend.wkOK;
    var nKO = all.filter(function (x) { return !x; }).length;
    if (!on('armAdot')) armOK = true;
    var sisOn = !semSismo && (on('kvp') || on('kvm'));

    S.push({ title: 'Resumo', blocks: [
      { t: 'verdict', ok: nKO === 0 && armOK, text: nKO === 0 ? 'Todas as verificações de estabilidade cumprem.' : nKO + (nKO === 1 ? ' verificação de estabilidade não cumpre.' : ' verificações de estabilidade não cumprem.') },
      fora.length ? { t: 'note', text: 'Não incluídas neste relatório (por opção): ' + fora.join(', ') + '.' } : null,
      resumo.length ? { t: 'table', head: ['Situação', 'Verificação', 'Ed', 'Rd', 'FS', ''], rows: resumo, num: [2, 3, 4], status: 5, widths: [14, 42, 12, 12, 10, 10] } : null,
      semSismo ? { t: 'p', text: 'Sem ação sísmica aplicável no local.' } : (!sisOn || !isFinite(gov.v)) ? null : { t: 'note', text: 'Capacidade de carga sísmica: governa ' + gov.n + ' (fator mínimo ' + nf(gov.v) + '). O Anexo F é expresso pelo fator λ que multiplica NEd, VEd e MEd até o critério atingir 0 (λ ≥ 1 cumpre).' },
      { k: 'armAdot', t: 'table', head: ['Armadura', 'Necessária (cm²/m)', 'Adotada', 'Área (cm²/m)', ''], num: [1, 3], status: 4, widths: [34, 20, 18, 18, 10], rows: [
        ['AS1 paramento, principal', nf(A.AS1.req), bar(I.AS1), nf(A.AS1.prov), ok(A.AS1.prov >= A.AS1.req)],
        ['AS2 paramento, face exterior', nf(A.AS2.req), bar(I.AS2), nf(A.AS2.prov), ok(A.AS2.prov >= A.AS2.req)],
        ['AS3 distribuição', nf(A.AS3.req), bar(I.AS3), nf(A.AS3.prov), ok(A.AS3.prov >= A.AS3.req)],
        ['AS4 sapata', nf(A.AS4.req), bar(I.AS4), nf(A.AS4.prov), ok(A.AS4.prov >= A.AS4.req)],
        ['Abertura de fendas wk (mm)', nf(A.fend.wk, 3), '≤ ' + nf(I.wmax), '', ok(A.fend.wkOK)]] }
    ].filter(Boolean), k0: 'resumo' });

    // Gráficos
    S.push({ title: 'Gráficos', blocks: [
      { k: 'grSig', t: 'h', text: 'Tensões no solo' },
      { k: 'grSig', t: 'img', key: 'sig', caption: 'Distribuição linear das tensões sob a base, da biqueira (O) ao calcanhar, nas combinações estáticas e sísmicas.' },
      { k: 'grPar', t: 'h', text: 'Esforços no paramento' },
      { k: 'grPar', t: 'img', key: 'par', caption: 'Envolvente de cálculo de MEd e VEd ao longo da altura do paramento, a partir do topo.' }
    ] });

    // Dados
    var fund = I.fundacao === 'betao' ? 'Betão moldado no local (δ = φ\')' : 'Pré-fabricada de baixa rugosidade (δ = 2/3 φ\')';
    var cls = ['I', 'II', 'III', 'IV'][I.classe];
    S.push({ k0: 'dados', title: 'Dados', blocks: [
      { k: 'seccao', t: 'h', text: 'Secção transversal' },
      { k: 'seccao', t: 'img', key: 'seccao', caption: 'Secção do muro à escala, com os impulsos de cálculo da combinação 1.' },
      { t: 'h', text: 'Solos' },
      { t: 'kv', rows: [['φ\' aterro', nf(I.phiA, 1) + '°'], ['γ aterro', nf(I.gA, 1) + ' kN/m³'], ['φ\' fundação', nf(I.phiF, 1) + '°'], ['γ fundação', nf(I.gF, 1) + ' kN/m³'], ['cu', nf(I.cu, 1) + ' kPa'], ['c\'', nf(I.cl, 1) + ' kPa'], ['Fundação', fund], ['Nível freático na fundação', I.nf ? 'Sim' : 'Não']] },
      { t: 'h', text: 'Geometria' },
      { t: 'kv', rows: [['H1 altura do paramento', nf(I.H1) + ' m'], ['H2 espessura da sapata', nf(I.H2) + ' m'], ['A biqueira', nf(I.A) + ' m'], ['B base do paramento', nf(I.B) + ' m'], ['C calcanhar', nf(I.C) + ' m'], ['D topo do paramento', nf(I.D) + ' m'], ['α base', nf(I.alfa, 1) + '°'], ['β terreno', nf(I.beta, 1) + '°'], ['Dente C1 / C2 / C3', nf(I.C1) + ' / ' + nf(I.C2) + ' / ' + nf(I.C3) + ' m'], ['γ betão', nf(I.gc, 1) + ' kN/m³'], ['Largura da base B', nf(g.Base, 3) + ' m'], ['Altura de cálculo H', nf(g.H, 3) + ' m'], ['C mínimo (cunha)', nf(g.Cmin, 3) + ' m, ' + g.cunha.toLowerCase()]] },
      { t: 'h', text: 'Ações' },
      { t: 'kv', rows: [['Sobrecarga q', nf(I.q, 1) + ' kN/m²'], ['ψ2 (sismo)', nf(I.psi2)], ['hf terras à frente (sismo)', nf(I.hf) + ' m'], ['Impulso passivo (½)', I.passivo ? 'Considerado' : 'Não considerado'], ['Sismo: passivo Ep;d / dente', (I.sEp ? 'Sim' : 'Não') + ' / ' + (I.sDente ? 'Sim' : 'Não') + ' (fração ' + nf((I.epFrac === undefined ? 0.5 : I.epFrac) * 100, 0) + ' %, ignorar ' + nf(I.hIgn || 0) + ' m)'],
        ['Local', MUN[I.municipio][0]], ['Classe de importância', cls], ['Tipo de terreno', I.terreno], ['Deslocamento admissível dr', nf(I.dr, 0) + ' mm']] },
      { t: 'h', text: 'Materiais' },
      { t: 'kv', rows: [['Betão', I.betao], ['Aço', 'A500'], ['Classe de exposição', f.expo], ['Recobrimento', nf(I.cob, 3) + ' m'], ['wmáx', nf(I.wmax) + ' mm'], ['Ø equivalente', nf(I.phiEq, 0) + ' mm'], ['Ø máx. do agregado', nf(I.dg, 0) + ' mm']] }
    ] });

    // EC7
    var nomes = { W1: 'W1 sapata', W2: 'W2 paramento (retângulo)', W3: 'W3 paramento (triângulo)', W4: 'W4 dente', Ws1: 'Wsolo1 terras sobre o calcanhar', Ws2: 'Wsolo2 talude', Ws3: 'Wsolo3 terras sobre o tardoz' };
    var ec7 = [{ k: 'ec7any', t: 'p', text: 'EN 1997-1, Abordagem de Cálculo 1. Impulsos ativos de Rankine; capacidade de carga pelo Anexo D. Braços positivos para o lado da biqueira, em relação ao centro da base; O é a aresta exterior da biqueira.' },
      { k: 'pesos', t: 'table', head: ['Peso próprio', 'Valor (kN/m)', 'Braço ao centro (m)', 'Braço a O (m)'], num: [1, 2, 3], widths: [40, 20, 20, 20], rows: Object.keys(R.W).map(function (k) { return [nomes[k], nf(R.W[k]), nf(R.nW[k], 3), nf(R.xO[k], 3)]; }) }];
    R.est.forEach(function (r) {
      var cb = r.cb, u = r.capNd, d = r.capD, kk = cb.nome.toLowerCase();
      ec7.push({ k: kk, kd: kk + 'D', t: 'h', text: 'Combinação ' + cb.nome.slice(1) + ' (' + cb.sub + ')' });
      ec7.push({ k: kk, kd: kk + 'D', t: 'kv', rows: [['γφ\' / γcu', nf(cb.gphi) + ' / ' + nf(cb.gcu)], ['γG desf. / γQ', nf(cb.gG) + ' / ' + nf(cb.gQ)], ['φ\'d aterro', nf(r.phiAd) + '°'], ['Ka', nf(r.Ka, 4)], ['Kp', nf(r.Kp, 3)], ['Ia,d', nf(r.Ia) + ' kN/m'], ['Iaq,d', nf(r.Iaq) + ' kN/m'], ['Ip,d (½)', nf(r.Ip) + ' kN/m'],
        ['Hd', nf(r.Hd) + ' kN/m'], ['Vd', nf(r.Vd) + ' kN/m'], ['Md (centro da base)', nf(r.Md) + ' kN·m/m'], ['ed', nf(r.ed, 3) + ' m (' + (r.excOK ? '≤' : '>') + ' B/6)'], ['B\'', nf(r.Bl, 3) + ' m'], ['σ máx / mín', nf(r.sigMax, 1) + ' / ' + nf(r.sigMin, 1) + ' kPa'],
        ['cu,d', nf(r.cud) + ' kPa'], ['δd', nf(r.deltad) + '°'], ['ic / bc (não drenado)', nf(u.ic, 4) + ' / ' + nf(u.bc, 3)], ['qr não drenado', nf(u.qr, 1) + ' kPa'],
        ['Nq / Nγ / Nc', nf(d.Nq, 2) + ' / ' + nf(d.Ng, 2) + ' / ' + nf(d.Nc, 2)], ['iq / iγ / ic', nf(d.iq, 3) + ' / ' + nf(d.ig, 3) + ' / ' + nf(d.ic, 3)], ['γ\' / c\'d', nf(d.gEf, 1) + ' kN/m³ / ' + nf(d.c) + ' kPa'], ['q\'r,d drenado', nf(d.qr, 1) + ' kPa']] });
      ec7.push({ k: kk, kd: kk + 'D', t: 'table', head: ['Verificação', 'Ed', 'Rd', 'FS', ''], num: [1, 2, 3], status: 4, widths: [46, 16, 16, 12, 10], rk: ['vDesNd', 'vDesD', 'vCapNd', 'vCapD'].map(function (q) { return kk + '.' + q; }), rows: [
        ['Deslizamento não drenado: Hd ≤ cu,d·B\'', nf(r.desNd.Ed), nf(r.desNd.Rd), nf(r.desNd.Rd / r.desNd.Ed), ok(r.desNd.Ed < r.desNd.Rd)],
        ['Deslizamento drenado: Hd ≤ Vd·tan δd', nf(r.desD.Ed), nf(r.desD.Rd), nf(r.desD.Rd / r.desD.Ed), ok(r.desD.Ed < r.desD.Rd)],
        ['Capacidade de carga não drenada', nf(u.Ed), nf(u.Rd), nf(u.Rd / u.Ed), ok(u.Ed < u.Rd)],
        ['Capacidade de carga drenada', nf(d.Ed), nf(d.Rd), nf(d.Rd / d.Ed), ok(d.Ed < d.Rd)]] });
    });
    ec7.push({ k: 'equ', k2: 'equD', t: 'h', text: 'Derrubamento (EQU)' });
    ec7.push({ k: 'equ', k2: 'equD', t: 'p', text: 'Momentos em relação a O. Pesos ×0,9; impulso ativo ×1,1 e sobrecarga ×1,5, com os impulsos da combinação 2.' });
    ec7.push({ k: 'equ', k2: 'equD', t: 'table', head: ['Verificação', 'Mdst,d', 'Mstb,d', 'FS', ''], num: [1, 2, 3], status: 4, widths: [46, 16, 16, 12, 10], rows: [['Mdst,d ≤ Mstb,d (kN·m/m)', nf(R.equ.Ed), nf(R.equ.Rd), nf(R.equ.Rd / R.equ.Ed), ok(equOK)]] });
    S.push({ title: 'Verificação estática (EC7)', blocks: ec7 });

    // EC8
    var s = R.sis, t1 = s.tipos[0], t2 = s.tipos[1];
    var col = function (t, k, d) { return t.aplicavel ? nf(t[k], d) : '—'; };
    var ec8 = [{ k: 'sisany', t: 'p', text: 'EN 1998-1 com Anexo Nacional PT e EN 1998-5, método pseudo-estático com impulsos de Mononobe-Okabe (γφ\' = 1,1; γcu = 1,15).' },
      { k: 'acao', t: 'table', head: ['Parâmetro', 'Ação tipo 1', 'Ação tipo 2'], num: [1, 2], widths: [50, 25, 25], rows: [
        ['Zona sísmica', t1.zona ? '1.' + t1.zona : 'não definida', t2.zona ? '2.' + t2.zona : 'não definida'], ['agR (m/s²)', col(t1, 'agR'), col(t2, 'agR')], ['γI', col(t1, 'gI'), col(t2, 'gI')], ['ag (m/s²)', col(t1, 'ag', 3), col(t2, 'ag', 3)],
        ['Smáx / S', t1.aplicavel ? nf(t1.Smax) + ' / ' + nf(t1.S, 3) : '—', t2.aplicavel ? nf(t2.Smax) + ' / ' + nf(t2.S, 3) : '—'], ['α = ag/g', col(t1, 'alfa', 4), col(t2, 'alfa', 4)], ['r', col(t1, 'r', 1), col(t2, 'r', 1)], ['kh', col(t1, 'kh', 4), col(t2, 'kh', 4)], ['kv', col(t1, 'kv', 3), col(t2, 'kv', 3)]] },
      { k: 'acao', t: 'kv', rows: [['kh de cálculo', nf(s.kh, 4)], ['kv de cálculo', '±' + nf(s.kv, 3)], ['Ação que governa', 'Tipo ' + s.gov.tipo], ['Local', MUN[I.municipio][0]]] }];
    if (!semSismo) {
      var im = R.sisImp, cp = R.sisCasos[0], cm = R.sisCasos[1];
      ec8.push({ k: 'impulsos', t: 'h', text: 'Impulsos' });
      ec8.push({ k: 'impulsos', t: 'table', head: ['Grandeza', 'kv +', 'kv −'], num: [1, 2], widths: [50, 25, 25], rows: [['φ\'d aterro (°)', nf(im.phiAd), nf(im.phiAd)], ['Ka estático', nf(im.ka, 4), nf(im.ka, 4)], ['θ (°)', nf(cp.theta, 3), nf(cm.theta, 3)], ['KAE', nf(cp.Kae, 4), nf(cm.Kae, 4)], ['IAE,d (kN/m)', nf(cp.Iae), nf(cm.Iae)], ['ΔIAE,d a H/2 (kN/m)', nf(cp.dIae), nf(cm.dIae)], ['ψ2·q (kN/m)', nf(cp.Iq), nf(cm.Iq)]] });
      ec8.push({ k: 'impulsos', t: 'kv', rows: [['Muro: área / xG / yG', nf(R.cg.muro.A, 3) + ' m² / ' + nf(R.cg.muro.x, 3) + ' / ' + nf(R.cg.muro.y, 3) + ' m'], ['Terras: área / xG / yG', nf(R.cg.solo.A, 3) + ' m² / ' + nf(R.cg.solo.x, 3) + ' / ' + nf(R.cg.solo.y, 3) + ' m']] });
      R.sisCasos.forEach(function (c) {
        var sg = c.kv >= 0 ? '+' : '−', kk = c.kv >= 0 ? 'kvp' : 'kvm';
        ec8.push({ k: kk, kd: kk + 'D', t: 'h', text: 'Esforços e verificações, kv = ' + sg + nf(Math.abs(c.kv), 3) });
        ec8.push({ k: kk, kd: kk + 'D', t: 'table', head: ['Ação', 'Horizontal (kN/m)', 'y (m)', 'Vertical (kN/m)', 'x ao centro (m)'], num: [1, 2, 3, 4], widths: [32, 18, 14, 18, 18], rows: c.F.map(function (q) { return [q.n, nf(q.h), nf(q.y, 3), nf(q.v), nf(q.x, 3)]; }) });
        ec8.push({ k: kk, kd: kk + 'D', t: 'kv', rows: [['VEd', nf(c.Ved) + ' kN/m'], ['NEd', nf(c.Ned) + ' kN/m'], ['MEd', nf(c.Med) + ' kN·m/m'], ['ed', nf(c.ed, 3) + ' m'], ['B\'', nf(c.Bl, 3) + ' m'], ['σ máx / mín', nf(c.sigMax, 1) + ' / ' + nf(c.sigMin, 1) + ' kPa']] });
        var e7 = c.capEC7;
        ec8.push({ k: kk, kd: kk + 'D', t: 'table', head: ['Verificação', 'Ed', 'Rd', 'FS', ''], num: [1, 2, 3], status: 4, widths: [46, 16, 16, 12, 10], rk: ['vSDesC', 'vSDesA', 'vSEC7', 'vSDer', 'vSExc'].map(function (q) { return kk + '.' + q; }), rows: [
          ['Deslizamento, solo coesivo: VEd ≤ cu,d·B\'', nf(c.desCoes.Ed), nf(c.desCoes.Rd), nf(c.desCoes.Rd / c.desCoes.Ed), ok(c.desCoes.Ed <= c.desCoes.Rd)],
          ['Deslizamento, atrítico: VEd ≤ NEd·tan φ\'d', nf(c.desAtr.Ed), nf(c.desAtr.Rd), nf(c.desAtr.Rd / c.desAtr.Ed), ok(c.desAtr.Ed <= c.desAtr.Rd)],
          ['Capacidade de carga EC7 Anexo D (q\' = ' + nf(e7.q, 1) + ' kPa)', nf(e7.Ed), nf(e7.Rd), nf(e7.Rd / e7.Ed), ok(e7.Ed <= e7.Rd)],
          ['Derrubamento (momentos em O)', nf(c.Msd), nf(c.Mrd), nf(c.Mrd / c.Msd), ok(c.Msd <= c.Mrd)],
          ['Excentricidade ed ≤ B/3', nf(c.ed, 3), nf(g.Base / 3, 3), '', ok(c.edOK)]] });
        var o = c.opcoes, fs = function (v) { return nf(v / c.Ved); };
        ec8.push({ k: kk, kd: kk + 'D', k2: 'opcoesDesl', t: 'table', head: ['Deslizamento sísmico', 'Sem opções', '+ Ep;d', '+ dente', '+ ambos'], num: [1, 2, 3, 4], widths: [36, 16, 16, 16, 16], rk: [null, kk + '.vSDesC', kk + '.vSDesA'], rows: [
          ['Ep;d adicionado (kN/m), Kpe = ' + nf(c.Kpe, 3), '0,00', nf(c.ep.Ep), nf(c.ep.EpDente), nf(c.ep.EpAmbos)],
          ['FS deslizamento coesivo', fs(o.folha.coes), fs(o.ep.coes), fs(o.dente.coes), fs(o.ambos.coes)],
          ['FS deslizamento atrítico', fs(o.folha.atr), fs(o.ep.atr), fs(o.dente.atr), fs(o.ambos.atr)]] });
        ec8.push({ k: kk, kd: kk + 'D', k2: 'anexoF', k4: kk + '.vSAnF', t: 'table', head: ['EC8-5 Anexo F', 'Nmáx', 'F', 'N', 'V', 'M', 'Critério', 'λ', ''], num: [1, 2, 3, 4, 5, 6, 7], status: 8, widths: [19, 11, 9, 9, 9, 9, 13, 11, 10], rows: ['coerente', 'incoerente'].map(function (tp) { var F = c.anexoF[tp]; return [tp + (tp === f.tipoF ? ' *' : ''), nf(F.Nmax, 1), nf(F.F, 3), nf(F.N, 3), nf(F.V, 3), nf(F.M, 3), nf(F.K, 3), nf(F.lambda, 3), ok(F.ok)]; }) });
      });
      var ep0 = R.sisCasos[0].ep;
      ec8.push({ k: 'opcoesDesl', k3: 'kvany', k4: 'vSDesAny', t: 'note', text: 'Deslizamento sísmico: Ep;d = fração × ½·Kpe·γ·(1 ± kv)·h², Kpe de Mononobe-Okabe passivo (EN 1998-5, E.4); fração ' + nf(ep0.frac * 100, 0) + ' %, h = ' + nf(ep0.h0) + ' m sem dente e ' + nf(ep0.h0 + I.C3) + ' m com dente. Opções consideradas nas verificações: ' + ((I.sEp || I.sDente) ? [I.sEp ? 'passivo Ep;d' : '', I.sDente ? 'dente' : ''].filter(Boolean).join(' e ') : 'nenhuma') + '.' });
      ec8.push({ k: 'anexoF', k3: 'kvany', k4: 'vSAnFAny', t: 'note', text: '* Tipo de solo adotado no Anexo F.' + (isFinite(gov.v) ? ' Capacidade de carga sísmica: governa ' + gov.n + ' (fator mínimo ' + nf(gov.v) + ').' : '') });
    }
    S.push({ title: 'Verificação sísmica (EC8)', blocks: ec8 });

    // EC2
    var sp = A.sap, F = A.fend;
    S.push({ title: 'Armaduras (EC2)', blocks: [
      { k: 'armDes', t: 'h', text: 'Desenho das armaduras' },
      { k: 'armDes', t: 'img', key: 'reb', caption: 'Corte do muro com as armaduras adotadas (à escala). A vermelho, as armaduras que não cumprem.' },
      { k: 'armEsf', t: 'kv', rows: [['fck', nf(A.bt.fck, 0) + ' MPa'], ['fctm', nf(A.bt.fctm, 1) + ' MPa'], ['Ecm', nf(A.bt.Ec, 0) + ' GPa'], ['fyd', nf(A.fyd / 1000, 1) + ' MPa'], ['k paramento / sapata', nf(A.kPar, 3) + ' / ' + nf(A.kSap, 3)]] },
      { k: 'armEsf', t: 'h', text: 'Paramento' },
      { k: 'armEsf', t: 'p', text: 'x medido a partir do topo do paramento. Envolvente de 1,35·G + 1,5·Q e das duas combinações sísmicas.' },
      { k: 'armEsf', t: 'table', head: ['x (m)', 'MEd (kN·m)', 'VEd (kN)', 'VRd,c', 'VRd,c,min', 'd (m)', 'μ', 'As (cm²/m)', 'As,min'], num: [0, 1, 2, 3, 4, 5, 6, 7, 8], widths: [10, 12, 11, 11, 12, 10, 10, 13, 11],
        rows: A.par.map(function (p) { return [nf(p.x, 3), nf(p.M), nf(p.V), nf(p.VRdc, 1), nf(p.VRdcmin, 1), nf(p.d, 3), nf(p.mu, 4), nf(p.As), nf(p.Asmin)]; }) },
      { k: 'armEsf', t: 'h', text: 'Sapata' },
      { k: 'armEsf', t: 'p', text: 'Envolvente de dois cenários STR: 1,35·G + 1,5·Q, e G favorável (γG = 1,0, sem sobrecarga sobre o calcanhar) com os impulsos majorados por 1,35 e 1,5. Reação linear do terreno, com descolamento quando e > B/6. Esforços na secção do eixo do paramento.' },
      { k: 'armEsf', t: 'table', head: ['Cenário', 'V (kN/m)', 'M (kN·m/m)', 'e (m)', 'σ biqueira (kPa)', 'σ calcanhar (kPa)', 'M biqueira', 'M calcanhar'], num: [1, 2, 3, 4, 5, 6, 7], widths: [24, 10, 11, 9, 12, 12, 11, 11],
        rows: sp.cenarios.map(function (c) { return [c.id === 'fav' ? 'G favorável + impulsos' : '1,35·G + 1,5·Q', nf(c.V, 1), nf(c.M, 1), nf(c.e, 3), nf(c.sT, 1), nf(c.sH, 1), nf(c.Minf), nf(c.Msup)]; }) },
      { k: 'armEsf', t: 'table', head: ['Armadura', 'MEd (kN·m)', 'Governa M', 'VEd (kN)', 'Governa V', 'VRd,c', 'd (m)', 'As (cm²/m)', 'As,min'], num: [1, 3, 5, 6, 7, 8], widths: [16, 11, 14, 10, 14, 9, 8, 10, 8],
        rows: [['Inferior (AS4)', sp.inf], ['Superior (AS1)', sp.sup]].map(function (r) { var p = r[1], g = function (id) { return id === 'fav' ? 'G favorável' : '1,35G+1,5Q'; }; return [r[0], nf(p.M), g(p.govM), nf(p.V), g(p.govV), nf(Math.max(p.VRdc, p.VRdcmin), 1), nf(p.d, 3), nf(p.As), nf(p.Asmin)]; }) },
      { k: 'armAdot', t: 'h', text: 'Armaduras adotadas' },
      { k: 'armAdot', t: 'table', head: ['Armadura', 'Necessária (cm²/m)', 'Adotada', 'Área (cm²/m)', ''], num: [1, 3], status: 4, widths: [34, 20, 18, 18, 10], rows: [
        ['AS1 paramento, principal', nf(A.AS1.req), bar(I.AS1), nf(A.AS1.prov), ok(A.AS1.prov >= A.AS1.req)],
        ['AS2 paramento, face exterior', nf(A.AS2.req), bar(I.AS2), nf(A.AS2.prov), ok(A.AS2.prov >= A.AS2.req)],
        ['AS3 distribuição', nf(A.AS3.req), bar(I.AS3), nf(A.AS3.prov), ok(A.AS3.prov >= A.AS3.req)],
        ['AS4 sapata', nf(A.AS4.req), bar(I.AS4), nf(A.AS4.prov), ok(A.AS4.prov >= A.AS4.req)]] },
      { k: 'armAdot', t: 'kv', rows: [['Esforço transverso, paramento', A.ASTpar === null ? 'Não necessária' : nf(A.ASTpar) + ' cm²/m'], ['Esforço transverso, sapata', A.ASTsap === null ? 'Não necessária' : nf(A.ASTsap) + ' cm²/m'],
        ['Armadura reduzida (dispensa)', bar(I.ASd) + ', MRd = ' + nf(A.disp.MRd) + ' kN·m'], ['AS1 completa até', nf(A.disp.H, 1) + ' m acima da base'], ['Comprimento de amarração lb', nf(A.lb, 1) + ' m (fbd ' + nf(A.fbd) + ' MPa)'], ['Espaçamento mín. / máx.', nf(A.Smin, 1) + ' / ' + nf(A.Smax, 1) + ' cm']] },
      { k: 'fend', t: 'h', text: 'Controlo da fendilhação (AS1, base do paramento)' },
      { k: 'fend', t: 'kv', rows: [['K0 = 1 − sin φ\'', nf(F.K0, 4)], ['Mcqp', nf(F.Mcqp) + ' kN·m'], ['Mcr', nf(F.Mcr) + ' kN·m'], ['σc', nf(F.sc) + ' MPa (' + (F.scOK ? '≤' : '>') + ' 0,45 fck)'], ['Fluência', F.flu + ', n = ' + F.nEf], ['σs', nf(F.ss, 1) + ' MPa'], ['hc,eff', nf(F.hcef, 4) + ' m'], ['ρp,eff', nf(F.rhoEf, 4)], ['sr,max', nf(F.srmax, 1) + ' mm'], ['εsm − εcm', nf(F.eps * 1000, 4) + ' ‰'], ['wk', nf(F.wk, 3) + ' mm (' + (F.wkOK ? 'OK' : 'KO') + ', wmáx ' + nf(I.wmax) + ')'], ['As,min fendilhação', nf(F.AsminF) + ' cm² (' + (F.AsminFOK ? 'OK' : 'KO') + ')']] }
    ] });

    var pb = [];
    PRESSUPOSTOS.forEach(function (grp) { pb.push({ t: 'h', text: grp[0] }); pb.push({ t: 'table', head: ['Aspeto', 'Pressuposto'], widths: [26, 74], rows: grp[1] }); });
    pb.push({ t: 'h', text: 'Normas e Eurocódigos' });
    pb.push({ t: 'table', head: ['Norma', 'Título'], widths: [26, 74], rows: NORMAS });
    S.push({ k0: 'press', title: 'Pressupostos de cálculo e normas', blocks: pb });
    var ec7on = (on('c1') && on('c1D')) || (on('c2') && on('c2D')) || on('equ') || on('pesos'), kvon = (on('kvp') && on('kvpD')) || (on('kvm') && on('kvmD'));
    var sisOnAny = on('acao') || on('impulsos') || kvon;
    S = S.map(function (sec) {
      if (sec.k0 && sec.k0 !== 'dados' && !on(sec.k0)) return null;
      var bl = sec.blocks.filter(function (b) {
        if (b.k === 'ec7any') return ec7on;
        if (b.k === 'sisany') return sisOnAny;
        if (b.k3 === 'kvany' && !kvon) return false;
        if (b.k && !on(b.k)) return false;
        if (b.k2 && !on(b.k2)) return false;
        if (b.kd && !on(b.kd)) return false;
        if (b.k4 === 'vSDesAny') return ['kvp', 'kvm'].some(function (g) { return on(g) && (onv(g, 'vSDesC') || onv(g, 'vSDesA')); });
        if (b.k4 === 'vSAnFAny') return ['kvp', 'kvm'].some(function (g) { return on(g) && onv(g, 'vSAnF'); });
        if (b.k4 && !on(b.k4)) return false;
        return true;
      }).map(function (b) {
        if (!b.rk) return b;
        var okr = function (q) { return on(q) && on(q.split('.').pop()); };
        var rows = b.rows.filter(function (r, i) { return !b.rk[i] || okr(b.rk[i]); });
        var keyed = b.rows.filter(function (r, i) { return b.rk[i] && okr(b.rk[i]); }).length;
        return keyed ? Object.assign({}, b, { rows: rows }) : null;
      }).filter(Boolean);
      if (sec.k0 === 'dados') bl = bl.filter(function (b) { return b.k === 'seccao' || on('dados'); });
      return bl.length ? { title: sec.title, blocks: bl } : null;
    }).filter(Boolean);
    return { meta: meta, ok: nKO === 0 && armOK, nKO: nKO, sections: S };
  }

  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  function metaRows(m) {
    return [['Obra', m.obra], ['Cliente', m.cliente], ['Elemento', m.elemento], ['Referência', m.ref], ['Autor', m.autor], ['Verificado', m.verif], ['Data', m.data], ['Revisão', m.rev]].filter(function (r) { return r[1]; });
  }

  // ---------------- HTML ----------------
  function toHTML(M, logo, figs, glyph) {
    var m = M.meta, h = [];
    h.push('<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc('Relatório de cálculo · ' + (m.obra || 'Muro de suporte')) + '</title><style>' +
      '@page{size:A4;margin:16mm 14mm}*{box-sizing:border-box}body{margin:0;background:#eef2f7;color:#15202e;font:10.5pt/1.45 "Segoe UI",Arial,sans-serif}' +
      '.page{max-width:210mm;margin:16px auto;background:#fff;padding:14mm;box-shadow:0 1px 4px rgba(1,75,150,.15)}' +
      '.capa{height:269mm;position:relative;display:flex;flex-direction:column;align-items:center}.lk{display:flex;align-items:center}.lk img{display:block}.lk .t{border-left:2px solid #014B96;font-weight:700;letter-spacing:.14em;color:#014B96;line-height:1.35}.lk .t span{color:#5a6779}' +
      '.band{margin:-14mm -14mm 0;align-self:stretch;background:#014B96;height:62mm;display:flex;align-items:center;padding:0 14mm;gap:6.35mm;color:#fff;border-bottom:2.1mm solid;border-image:linear-gradient(90deg,#4f8fd0 0 70%,#b9d3ee 70%) 1}.band img{width:30.4mm;height:30.4mm;display:block}.band b{font:800 58pt/1 Arial,sans-serif}.band .t{border-left:2px solid #fff;padding-left:5.6mm;font:700 12.5pt/1.75 Arial,sans-serif;letter-spacing:.2em}' +
      '.capa .fig0{margin-top:14mm;text-align:center}.capa .fig0 svg{width:150mm;max-width:100%;height:auto}' +
      '.capa .id{position:absolute;left:10mm;right:10mm;bottom:22mm;border-top:1px solid #014B96;padding-top:4mm;display:flex;justify-content:space-between;align-items:flex-end;gap:16px}.capa .id b{font:700 19pt Arial,sans-serif;color:#15202e}.capa .id .s{font-size:10pt;color:#5a6779;margin-top:2px}.capa .id .r{text-align:right;font-size:9.5pt;color:#5a6779;line-height:1.6}' +
      '.acc{position:absolute;left:-14mm;right:-14mm;bottom:-14mm;height:6px;background:linear-gradient(90deg,#014B96 0 70%,#4f8fd0 70% 85%,#b9d3ee 85%)}' +
      '.hd{display:flex;align-items:center;padding-bottom:8px;border-bottom:2px solid #014B96;break-before:page;margin-top:0}.hd .lk{gap:9px}.hd .lk img{width:34px;height:34px}.hd .lk .t{font-size:7.5pt;padding-left:8px}.hd .r{margin-left:auto;text-align:right;color:#5a6779;font-size:8.5pt}.page{position:relative}' +
      'table{width:100%;border-collapse:collapse;margin:6px 0 12px;font-size:9.5pt}th{background:#014B96;color:#fff;text-align:left;font-weight:600;padding:5px 6px}td{padding:4px 6px;border-bottom:1px solid #d5dde8;vertical-align:top}tr:nth-child(even) td{background:#f5f8fc}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}' +
      'table.kv td:nth-child(odd){color:#5a6779;width:22%}table.kv td:nth-child(even){width:28%}table.meta td:first-child{width:22%;color:#5a6779}' +
      '.st-ok{color:#17803d;font-weight:700}.st-ko{color:#c62828;font-weight:700}' +
      'h2{font:700 13pt Arial,sans-serif;color:#014B96;border-bottom:1px solid #d5dde8;padding-bottom:4px;margin:22px 0 8px;break-after:avoid}h3{font:700 10.5pt Arial,sans-serif;margin:14px 0 4px;break-after:avoid}' +
      '.verdict{padding:9px 12px;border-radius:4px;font-weight:600;margin:8px 0}.verdict.ok{background:#e5f4ea;color:#17803d}.verdict.ko{background:#fbe8e8;color:#c62828}' +
      '.note{border-left:3px solid #014B96;background:#e9f0f8;padding:7px 10px;margin:6px 0 12px;font-size:9.5pt}.fig{text-align:center;margin:6px 0 12px}.fig svg{max-width:100%;height:auto}.fig.wide svg{width:130mm;max-width:100%}.cap{font-size:8.5pt;color:#5a6779}' +
      '.ft{margin-top:24px;border-top:1px solid #d5dde8;padding-top:6px;font-size:8pt;color:#5a6779;display:flex;justify-content:space-between}' +
      '@media print{body{background:#fff}.page{margin:0;box-shadow:none;padding:0;max-width:none}}' +
      '</style></head><body><div class="page">');
    var lkH = function () { return '<div class="lk"><img src="' + logo + '" alt="NRV"><div class="t">CONSULTORES<br><span>DE ENGENHARIA</span></div></div>'; };
    var cov = figs.capa || figs.seccao;
    h.push('<div class="capa"><div class="band"><img src="' + (glyph || logo) + '" alt="NRV"><b>NRV</b><div class="t">CONSULTORES<br>DE ENGENHARIA</div></div>' + (cov ? '<div class="fig0">' + cov.svg + '</div>' : '') +
      '<div class="id"><div><b>' + esc(m.obra || 'Muro de suporte em consola') + '</b><div class="s">Muro de suporte · Relatório de cálculo</div></div><div class="r">' + esc([m.ref, m.rev ? 'Rev. ' + m.rev : ''].filter(Boolean).join(' · ')) + '<br>' + esc(m.data || '') + '</div></div></div>');
    var mr = metaRows(m);
    h.push('<div class="hd">' + lkH() + '<div class="r">' + esc(m.obra || 'Muro de suporte em consola') + '<br>' + esc(['Relatório de cálculo', m.ref, m.rev ? 'Rev. ' + m.rev : '', m.data].filter(Boolean).join(' · ')) + '</div></div>');
    if (mr.length) h.push('<h2>Identificação</h2><table class="meta">' + mr.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>');
    M.sections.forEach(function (sec, si) {
      h.push('<h2>' + (si + 1) + '. ' + esc(sec.title) + '</h2>');
      sec.blocks.forEach(function (b) {
        if (b.t === 'h') h.push('<h3>' + esc(b.text) + '</h3>');
        else if (b.t === 'p') h.push('<p>' + esc(b.text) + '</p>');
        else if (b.t === 'note') h.push('<div class="note">' + esc(b.text) + '</div>');
        else if (b.t === 'verdict') h.push('<div class="verdict ' + (b.ok ? 'ok' : 'ko') + '">' + esc(b.text) + '</div>');
        else if (b.t === 'img') h.push('<div class="fig' + (b.key === 'seccao' ? '' : ' wide') + '">' + figs[b.key].svg + '<div class="cap">' + esc(b.caption) + '</div></div>');
        else if (b.t === 'kv') {
          var rows = b.rows, out = '';
          for (var i = 0; i < rows.length; i += 2) { var a = rows[i], c = rows[i + 1]; out += '<tr><td>' + esc(a[0]) + '</td><td>' + esc(a[1]) + '</td><td>' + (c ? esc(c[0]) : '') + '</td><td>' + (c ? esc(c[1]) : '') + '</td></tr>'; }
          h.push('<table class="kv">' + out + '</table>');
        } else if (b.t === 'table') {
          var num = b.num || [];
          var th = '<tr>' + b.head.map(function (x, i) { return '<th' + (num.indexOf(i) >= 0 ? ' class="n"' : '') + '>' + esc(x) + '</th>'; }).join('') + '</tr>';
          var tr = b.rows.map(function (r) { return '<tr>' + r.map(function (x, i) { var cl = []; if (num.indexOf(i) >= 0) cl.push('n'); if (i === b.status) cl.push(x === 'OK' ? 'st-ok' : 'st-ko'); return '<td' + (cl.length ? ' class="' + cl.join(' ') + '"' : '') + '>' + esc(x) + '</td>'; }).join('') + '</tr>'; }).join('');
          h.push('<table>' + th + tr + '</table>');
        }
      });
    });
    h.push('<div class="ft"><span>NRV Consultores de Engenharia · ' + esc(m.obra || 'Muro de suporte em consola') + '</span><span>Gerado em ' + esc(m.gerado) + '</span></div></div></body></html>');
    return h.join('\n');
  }

  // ---------------- DOCX (WordprocessingML, zip sem compressão) ----------------
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    });
    var cs = central.reduce(function (s, p) { return s + p.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
    var all = parts.concat(central, [new Uint8Array(end.buffer)]);
    var tot = all.reduce(function (s, p) { return s + p.length; }, 0), out = new Uint8Array(tot), p = 0;
    all.forEach(function (a) { out.set(a, p); p += a.length; });
    return out;
  }
  var x = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  function run(text, o) {
    o = o || {};
    var pr = '';
    if (o.b) pr += '<w:b/>'; if (o.color) pr += '<w:color w:val="' + o.color + '"/>'; if (o.sz) pr += '<w:sz w:val="' + o.sz + '"/><w:szCs w:val="' + o.sz + '"/>';
    return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + x(text) + '</w:t></w:r>';
  }
  function para(content, o) {
    o = o || {};
    var pr = '';
    if (o.style) pr += '<w:pStyle w:val="' + o.style + '"/>';
    if (o.keep) pr += '<w:keepNext/>';
    if (o.shade) pr += '<w:pBdr><w:left w:val="single" w:sz="18" w:space="6" w:color="' + (o.border || BLUE_HEX) + '"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>';
    if (o.align) pr += '<w:jc w:val="' + o.align + '"/>';
    if (o.after !== undefined) pr += '<w:spacing w:after="' + o.after + '" w:before="' + (o.before || 0) + '"/>';
    return '<w:p>' + (pr ? '<w:pPr>' + pr + '</w:pPr>' : '') + content + '</w:p>';
  }
  function cell(text, o) {
    o = o || {};
    var pr = '<w:tcW w:w="' + o.w + '" w:type="pct"/>' + (o.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fill + '"/>' : '');
    return '<w:tc><w:tcPr>' + pr + '</w:tcPr>' + para(run(text, { b: o.b, color: o.color, sz: 17 }), { align: o.align, after: 0 }) + '</w:tc>';
  }
  function table(head, rows, widths, num, status, kvMode) {
    num = num || [];
    var tw = widths.reduce(function (s, v) { return s + v; }, 0);
    var W = widths.map(function (v) { return Math.round(v / tw * 5000); });
    var t = '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:bottom w:val="single" w:sz="4" w:color="' + LINE + '"/><w:insideH w:val="single" w:sz="4" w:color="' + LINE + '"/></w:tblBorders><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' +
      W.map(function (w) { return '<w:gridCol w:w="' + Math.round(w * 9638 / 5000) + '"/>'; }).join('') + '</w:tblGrid>';
    if (head) t += '<w:tr><w:trPr><w:tblHeader/></w:trPr>' + head.map(function (h, i) { return cell(h, { w: W[i], fill: BLUE_HEX, color: 'FFFFFF', b: true, align: num.indexOf(i) >= 0 ? 'right' : 'left' }); }).join('') + '</w:tr>';
    rows.forEach(function (r, ri) {
      t += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + r.map(function (v, i) {
        var o = { w: W[i], align: num.indexOf(i) >= 0 ? 'right' : 'left', fill: ri % 2 ? 'F5F8FC' : null };
        if (i === status) { o.b = true; o.color = v === 'OK' ? OKC : KOC; }
        if (kvMode && i % 2 === 0) o.color = MUTED;
        return cell(v, o);
      }).join('') + '</w:tr>';
    });
    return t + '</w:tbl>' + para('', { after: 80 });
  }
  function drawing(rid, id, cxEmu, cyEmu, name) {
    return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cxEmu + '" cy="' + cyEmu + '"/><wp:docPr id="' + id + '" name="' + name + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:nvPicPr><pic:cNvPr id="' + id + '" name="' + name + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cxEmu + '" cy="' + cyEmu + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
  }
  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  function toDOCX(M, logoPng, figs, glyphPng) {
    var m = M.meta, b = [];
    var nb = '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
    var lock = function (emu, sz, rid, id) {
      return '<w:tbl><w:tblPr><w:tblW w:w="' + (Math.round(emu / 635 + 200) + 3300) + '" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/>' + nb + '<w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="' + Math.round(emu / 635 + 200) + '"/><w:gridCol w:w="3300"/></w:tblGrid><w:tr>' +
        '<w:tc><w:tcPr><w:tcW w:w="' + Math.round(emu / 635 + 200) + '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + para(drawing(rid, id, emu, emu, 'NRV'), { after: 0 }) + '</w:tc>' +
        '<w:tc><w:tcPr><w:tcW w:w="3300" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' +
        '<w:p><w:pPr><w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="' + BLUE_HEX + '"/></w:pBdr><w:spacing w:after="0"/></w:pPr>' + run('CONSULTORES', { b: true, color: BLUE_HEX, sz: sz }) + '</w:p>' +
        '<w:p><w:pPr><w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="' + BLUE_HEX + '"/></w:pBdr><w:spacing w:after="0"/></w:pPr>' + run('DE ENGENHARIA', { b: true, color: MUTED, sz: sz }) + '</w:p></w:tc></w:tr></w:tbl>';
    };
    if (figs.barra) {
      var bw = 7560310, bh = Math.round(bw * figs.barra.ratio);
      b.push('<w:p><w:pPr><w:spacing w:after="0" w:before="0"/></w:pPr><w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="' + bw + '" cy="' + bh + '"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="4" name="barra"/><wp:cNvGraphicFramePr/>' +
        '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="4" name="barra"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdFig_barra"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + bw + '" cy="' + bh + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>');
      b.push(para('', { after: 1500 }));
    } else { b.push(para('', { after: 300 })); b.push(lock(612000, 26, 'rIdLogoDoc', 2)); }
    var cov = figs.capa || figs.seccao, covKey = figs.capa ? 'capa' : 'seccao';
    if (cov) { var cwE = 5400000, chE = Math.round(cwE * cov.ratio); if (chE > 5400000) { chE = 5400000; cwE = Math.round(chE / cov.ratio); } b.push(para(drawing('rIdFig_' + covKey, 3, cwE, chE, 'capa'), { align: 'center', after: 0, before: 360 })); }
    b.push(para('', { after: 600 }));
    b.push('<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="8" w:color="' + BLUE_HEX + '"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblCellMar><w:top w:w="160" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="6400"/><w:gridCol w:w="3238"/></w:tblGrid><w:tr>' +
      '<w:tc><w:tcPr><w:tcW w:w="6400" w:type="dxa"/></w:tcPr>' + para(run(m.obra || 'Muro de suporte em consola', { b: true, color: INK, sz: 38 }), { after: 20 }) + para(run('Muro de suporte · Relatório de cálculo', { color: MUTED, sz: 20 }), { after: 0 }) + '</w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="3238" w:type="dxa"/><w:vAlign w:val="bottom"/></w:tcPr>' + para(run([m.ref, m.rev ? 'Rev. ' + m.rev : ''].filter(Boolean).join(' · '), { color: MUTED, sz: 19 }), { align: 'right', after: 20 }) + para(run(m.data || '', { color: MUTED, sz: 19 }), { align: 'right', after: 0 }) + '</w:tc></w:tr></w:tbl>');
    b.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    var mr = metaRows(m);
    if (mr.length) { b.push(para(run('Identificação'), { style: 'Heading1', keep: true })); b.push(table(null, mr, [25, 75], [], -1, true)); }
    var img = 10;
    M.sections.forEach(function (sec, si) {
      b.push(para(run((si + 1) + '. ' + sec.title), { style: 'Heading1', keep: true }));
      sec.blocks.forEach(function (bl) {
        if (bl.t === 'h') b.push(para(run(bl.text), { style: 'Heading2', keep: true }));
        else if (bl.t === 'p') b.push(para(run(bl.text)));
        else if (bl.t === 'note') b.push(para(run(bl.text, { sz: 19 }), { shade: SOFT }));
        else if (bl.t === 'verdict') b.push(para(run(bl.text, { b: true, color: bl.ok ? OKC : KOC }), { shade: bl.ok ? 'E5F4EA' : 'FBE8E8', border: bl.ok ? OKC : KOC }));
        else if (bl.t === 'img') {
          var fg = figs[bl.key], cx = bl.key === 'seccao' ? 5400000 : 5000000, cy = Math.round(cx * fg.ratio);
          b.push(para(drawing('rIdFig_' + bl.key, img++, cx, cy, bl.key), { align: 'center', after: 40 }));
          b.push(para(run(bl.caption, { color: MUTED, sz: 16 }), { align: 'center' }));
        } else if (bl.t === 'kv') {
          var rows = [];
          for (var i = 0; i < bl.rows.length; i += 2) { var a = bl.rows[i], c = bl.rows[i + 1] || ['', '']; rows.push([a[0], a[1], c[0], c[1]]); }
          b.push(table(null, rows, [22, 28, 22, 28], [], -1, true));
        } else if (bl.t === 'table') b.push(table(bl.head, bl.rows, bl.widths || bl.head.map(function () { return 1; }), bl.num, bl.status));
      });
    });
    var sect = '<w:sectPr><w:headerReference w:type="default" r:id="rIdHdr"/><w:footerReference w:type="default" r:id="rIdFtr"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1700" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="510" w:gutter="0"/><w:titlePg/></w:sectPr>';
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + b.join('') + sect + '</w:body></w:document>';
    var hdrTbl = '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:bottom w:val="single" w:sz="8" w:color="' + BLUE_HEX + '"/></w:tblBorders><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="700"/><w:gridCol w:w="4500"/><w:gridCol w:w="4438"/></w:tblGrid><w:tr>' +
      '<w:tc><w:tcPr><w:tcW w:w="700" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + para(drawing('rIdLogo', 1, 380000, 380000, 'NRV'), { after: 60 }) + '</w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + '<w:p><w:pPr><w:pBdr><w:left w:val="single" w:sz="8" w:space="6" w:color="' + BLUE_HEX + '"/></w:pBdr><w:spacing w:after="0"/></w:pPr>' + run('CONSULTORES', { b: true, color: BLUE_HEX, sz: 14 }) + '</w:p><w:p><w:pPr><w:pBdr><w:left w:val="single" w:sz="8" w:space="6" w:color="' + BLUE_HEX + '"/></w:pBdr><w:spacing w:after="60"/></w:pPr>' + run('DE ENGENHARIA', { b: true, color: MUTED, sz: 14 }) + '</w:p></w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="4438" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + para(run(m.obra || 'Muro de suporte em consola', { color: MUTED, sz: 16 }), { align: 'right', after: 0 }) + para(run(['Relatório de cálculo', m.ref, m.rev ? 'Rev. ' + m.rev : '', m.data].filter(Boolean).join(' · '), { color: MUTED, sz: 16 }), { align: 'right', after: 60 }) + '</w:tc></w:tr></w:tbl>';
    var hdr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ' + NS + '>' + hdrTbl + para('', { after: 0 }) + '</w:hdr>';
    var fld = function (code) { return '<w:r><w:rPr><w:color w:val="' + MUTED + '"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="' + MUTED + '"/><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> ' + code + ' </w:instrText></w:r><w:r><w:rPr><w:color w:val="' + MUTED + '"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="' + MUTED + '"/><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:color w:val="' + MUTED + '"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>'; };
    var rp = '<w:rPr><w:color w:val="' + MUTED + '"/><w:sz w:val="16"/></w:rPr>';
    var fldMinus1 = function () { return '<w:r>' + rp + '<w:fldChar w:fldCharType="begin"/></w:r><w:r>' + rp + '<w:instrText xml:space="preserve"> = </w:instrText></w:r>' + fld('NUMPAGES') + '<w:r>' + rp + '<w:instrText xml:space="preserve"> - 1 </w:instrText></w:r><w:r>' + rp + '<w:fldChar w:fldCharType="separate"/></w:r><w:r>' + rp + '<w:t>1</w:t></w:r><w:r>' + rp + '<w:fldChar w:fldCharType="end"/></w:r>'; };
    var ftr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="' + LINE + '"/></w:pBdr><w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs></w:pPr>' +
      run('NRV Consultores de Engenharia · ' + (m.obra || 'Muro de suporte em consola'), { color: MUTED, sz: 16 }) + '<w:r><w:tab/></w:r>' + run('Página ', { color: MUTED, sz: 16 }) + fld('PAGE') + run(' de ', { color: MUTED, sz: 16 }) + fld('NUMPAGES') + '</w:p></w:ftr>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:color w:val="' + INK + '"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="pt-PT"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="' + LINE + '"/></w:pBdr><w:spacing w:before="320" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="' + BLUE_HEX + '"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="60"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>' +
      '</w:styles>';
    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + x('Relatório de cálculo · ' + (m.obra || 'Muro de suporte')) + '</dc:title><dc:creator>' + x(m.autor || 'NRV Consultores de Engenharia') + '</dc:creator></cp:coreProperties>' },
      { name: 'word/document.xml', data: doc },
      { name: 'word/styles.xml', data: styles },
      { name: 'word/header1.xml', data: hdr },
      { name: 'word/footer1.xml', data: ftr },
      { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rIdLogoDoc" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>' + (glyphPng ? '<Relationship Id="rIdGlyph" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/glyph.png"/>' : '') + Object.keys(figs).map(function (k) { return '<Relationship Id="rIdFig_' + k + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/fig_' + k + '.png"/>'; }).join('') + '</Relationships>' },
      { name: 'word/_rels/header1.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/></Relationships>' },
      { name: 'word/media/logo.png', data: logoPng },
    ].concat(Object.keys(figs).map(function (k) { return { name: 'word/media/fig_' + k + '.png', data: figs[k].bytes }; }), glyphPng ? [{ name: 'word/media/glyph.png', data: glyphPng }] : []);
    return zip(files);
  }

  // ---------------- PDF (jsPDF + AutoTable) ----------------
  function toPDF(M, jsPDF, fonts, logoDataUrl, figs, glyphDataUrl) {
    var m = M.meta;
    var doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    doc.addFileToVFS('nrv-r.ttf', fonts.r); doc.addFont('nrv-r.ttf', 'NRV', 'normal');
    doc.addFileToVFS('nrv-b.ttf', fonts.b); doc.addFont('nrv-b.ttf', 'NRV', 'bold');
    doc.setFont('NRV', 'normal');
    var PW = 210, ML = 14, MR = 14, CW = PW - ML - MR, TOP = 30, BOT = 18;
    var blue = [1, 75, 150], ink = [21, 32, 46], muted = [90, 103, 121], line = [213, 221, 232];
    var y = TOP;
    var lockup = function (x, yTop, size, center) {
      // ícone + barra + CONSULTORES / DE ENGENHARIA
      doc.setFont('NRV', 'bold'); var fs = size * 0.27 * 2.835; doc.setFontSize(fs);
      var cs = fs * 0.045, tw = Math.max(doc.getTextWidth('CONSULTORES') + cs * 10, doc.getTextWidth('DE ENGENHARIA') + cs * 12);
      var gap = size * 0.28, pad = size * 0.25, W = size + gap + pad + tw;
      var x0 = center ? (PW - W) / 2 : x;
      doc.addImage(logoDataUrl, 'PNG', x0, yTop, size, size, 'nrvmark');
      var xl = x0 + size + gap; doc.setDrawColor.apply(doc, blue); doc.setLineWidth(Math.max(0.35, size * 0.035)); doc.line(xl, yTop + size * 0.12, xl, yTop + size * 0.88);
      doc.setTextColor.apply(doc, blue); doc.text('CONSULTORES', xl + pad, yTop + size * 0.45, { charSpace: cs });
      doc.setTextColor.apply(doc, muted); doc.text('DE ENGENHARIA', xl + pad, yTop + size * 0.78, { charSpace: cs });
    };
    var header = function () {
      lockup(ML, 8.5, 10.5, false);
      doc.setFont('NRV', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, muted);
      doc.text(m.obra || 'Muro de suporte em consola', PW - MR, 12.8, { align: 'right' });
      doc.text(['Relatório de cálculo', m.ref, m.rev ? 'Rev. ' + m.rev : '', m.data].filter(Boolean).join(' · '), PW - MR, 17, { align: 'right' });
      doc.setFillColor.apply(doc, blue); doc.rect(ML, 22.2, CW, 0.5, 'F');
    };
    var ensure = function (h) { if (y + h > 297 - BOT) { doc.addPage(); y = TOP; } };
    var text = function (t, o) {
      o = o || {};
      doc.setFont('NRV', o.b ? 'bold' : 'normal'); doc.setFontSize(o.size || 9.5); doc.setTextColor.apply(doc, o.color || ink);
      var lines = doc.splitTextToSize(t, o.w || CW);
      var lh = (o.size || 9.5) * 0.43;
      ensure(lines.length * lh + 1);
      doc.text(lines, o.x || ML, y + lh * 0.8);
      y += lines.length * lh + (o.after === undefined ? 2 : o.after);
    };
    var tableOpts = function (extra) {
      return Object.assign({
        startY: y, margin: { left: ML, right: MR, top: TOP, bottom: BOT }, theme: 'plain',
        styles: { font: 'NRV', fontSize: 8, cellPadding: { top: 1.2, bottom: 1.2, left: 1.6, right: 1.6 }, textColor: ink, lineColor: line, lineWidth: { bottom: 0.2 } },
        headStyles: { fillColor: blue, textColor: 255, fontStyle: 'bold', lineWidth: 0 },
        alternateRowStyles: { fillColor: [245, 248, 252] }
      }, extra);
    };
    // ---- Capa (B1: logótipo, desenho da secção, identificação da obra) ----
    // barra azul: ícone invertido + NRV | CONSULTORES / DE ENGENHARIA (1 pt = 1 px da proposta 1A)
    var BH = 62.1, pt = 210 / 595;
    doc.setFillColor.apply(doc, blue); doc.rect(0, 0, PW, BH, 'F');
    doc.setFillColor(79, 143, 208); doc.rect(0, BH, PW * 0.7, 2.1, 'F');
    doc.setFillColor(185, 211, 238); doc.rect(PW * 0.7, BH, PW * 0.3, 2.1, 'F');
    var isz = 86 * pt, ix = 40 * pt, cy = BH / 2;
    doc.addImage(glyphDataUrl || logoDataUrl, 'PNG', ix, cy - isz / 2, isz, isz, 'nrvinv');
    doc.setFont('NRV', 'bold'); doc.setFontSize(58); doc.setTextColor(255, 255, 255);
    var nx = ix + isz + 18 * pt; doc.text('NRV', nx, cy + 58 * 0.716 * pt / 2);
    var dx = nx + doc.getTextWidth('NRV') + 18 * pt;
    doc.setFillColor(255, 255, 255); doc.rect(dx, cy - 22 * pt, 2 * pt, 44 * pt, 'F');
    doc.setFontSize(12.5); var lc = 2.5 * pt;
    doc.text('CONSULTORES', dx + 18 * pt, cy - 5.5 * pt, { charSpace: lc });
    doc.text('DE ENGENHARIA', dx + 18 * pt, cy + 16.5 * pt, { charSpace: lc });
    var cover = figs.capa || figs.seccao;
    if (cover) { var cw = 150, chh = cw * cover.ratio; if (chh > 148) { chh = 148; cw = chh / cover.ratio; } doc.addImage(cover.dataUrl, 'PNG', (PW - cw) / 2, 78, cw, chh, 'fig_capa'); }
    var yb = 297 - 62;
    doc.setDrawColor.apply(doc, blue); doc.setLineWidth(0.35); doc.line(24, yb, PW - 24, yb);
    doc.setFont('NRV', 'bold'); doc.setFontSize(19); doc.setTextColor.apply(doc, ink);
    var ttl = doc.splitTextToSize(m.obra || 'Muro de suporte em consola', 112); doc.text(ttl, 24, yb + 10);
    doc.setFont('NRV', 'normal'); doc.setFontSize(10); doc.setTextColor.apply(doc, muted);
    doc.text('Muro de suporte · Relatório de cálculo', 24, yb + 10 + ttl.length * 7 - 1);
    doc.setFontSize(9.5);
    doc.text([[m.ref, m.rev ? 'Rev. ' + m.rev : ''].filter(Boolean).join(' · '), m.data || ''].filter(Boolean), PW - 24, yb + 8, { align: 'right', lineHeightFactor: 1.6 });
    doc.addPage(); y = TOP;
    var mr = metaRows(m);
    if (mr.length) {
      doc.setFont('NRV', 'bold'); doc.setFontSize(13); doc.setTextColor.apply(doc, blue); doc.text('Identificação', ML, y + 5);
      doc.setDrawColor.apply(doc, line); doc.setLineWidth(0.3); doc.line(ML, y + 7.5, PW - MR, y + 7.5); y += 11;
      doc.autoTable(tableOpts({ body: mr, columnStyles: { 0: { textColor: muted, cellWidth: 40 } }, alternateRowStyles: {} })); y = doc.lastAutoTable.finalY + 6;
    }
    var imgH = function (bl) { return bl && bl.t === 'img' && figs[bl.key] ? (bl.key === 'seccao' ? 120 : 122) * figs[bl.key].ratio : 0; };
    M.sections.forEach(function (sec, si) {
      var b0 = sec.blocks[0], b1 = sec.blocks[1];
      ensure(20 + (b0 && b0.t === 'h' && imgH(b1) ? 16 + imgH(b1) : imgH(b0) ? 8 + imgH(b0) : 0));
      y += 3;
      doc.setFont('NRV', 'bold'); doc.setFontSize(13); doc.setTextColor.apply(doc, blue); doc.text((si + 1) + '. ' + sec.title, ML, y + 5);
      doc.setDrawColor.apply(doc, line); doc.setLineWidth(0.3); doc.line(ML, y + 7.5, PW - MR, y + 7.5); y += 11;
      sec.blocks.forEach(function (b, bi) {
        var nx = sec.blocks[bi + 1];
        if (b.t === 'h') { ensure(imgH(nx) ? 16 + imgH(nx) : nx && (nx.t === 'table' || nx.t === 'kv') ? 30 : 14); y += 1.5; text(b.text, { b: true, size: 10.5, after: 1.5 }); }
        else if (b.t === 'p') text(b.text);
        else if (b.t === 'note' || b.t === 'verdict') {
          doc.setFontSize(b.t === 'verdict' ? 10 : 8.8);
          doc.setFont('NRV', b.t === 'verdict' ? 'bold' : 'normal');
          var lines = doc.splitTextToSize(b.text, CW - 8), h = lines.length * (b.t === 'verdict' ? 4.3 : 3.8) + 4;
          ensure(h + 2);
          var bg = b.t === 'verdict' ? (b.ok ? [229, 244, 234] : [251, 232, 232]) : [233, 240, 248];
          var bc = b.t === 'verdict' ? (b.ok ? [23, 128, 61] : [198, 40, 40]) : blue;
          doc.setFillColor.apply(doc, bg); doc.rect(ML, y, CW, h, 'F'); doc.setFillColor.apply(doc, bc); doc.rect(ML, y, 1, h, 'F');
          doc.setTextColor.apply(doc, b.t === 'verdict' ? bc : ink);
          doc.text(lines, ML + 4, y + 4.6); y += h + 3;
        } else if (b.t === 'img') {
          var fg = figs[b.key], w = b.key === 'seccao' ? 120 : 122, h2 = w * fg.ratio;
          ensure(h2 + 8);
          doc.addImage(fg.dataUrl, 'PNG', ML + (CW - w) / 2, y, w, h2, 'fig_' + b.key); y += h2 + 1;
          doc.setFontSize(7.5); doc.setTextColor.apply(doc, muted); doc.text(b.caption, PW / 2, y + 3, { align: 'center' }); y += 7;
        } else if (b.t === 'kv') {
          var rows = [];
          for (var i = 0; i < b.rows.length; i += 2) { var a = b.rows[i], c = b.rows[i + 1] || ['', '']; rows.push([a[0], a[1], c[0], c[1]]); }
          doc.autoTable(tableOpts({ body: rows, columnStyles: { 0: { textColor: muted, cellWidth: CW * 0.22 }, 1: { cellWidth: CW * 0.28 }, 2: { textColor: muted, cellWidth: CW * 0.22 }, 3: { cellWidth: CW * 0.28 } } }));
          y = doc.lastAutoTable.finalY + 4;
        } else if (b.t === 'table') {
          ensure(Math.min(8 + b.rows.length * 5.2, 40));
          var num = b.num || [], cs = {}, tw = (b.widths || b.head.map(function () { return 1; })).reduce(function (s, v) { return s + v; }, 0);
          b.head.forEach(function (_, i) { cs[i] = { halign: num.indexOf(i) >= 0 ? 'right' : 'left', cellWidth: b.widths ? CW * b.widths[i] / tw : 'auto' }; });
          doc.autoTable(tableOpts({ head: [b.head], body: b.rows, columnStyles: cs,
            didParseCell: function (d) {
              if (d.section === 'head') d.cell.styles.halign = num.indexOf(d.column.index) >= 0 ? 'right' : 'left';
              if (d.section === 'body' && d.column.index === b.status) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.textColor = d.cell.raw === 'OK' ? [23, 128, 61] : [198, 40, 40]; }
            } }));
          y = doc.lastAutoTable.finalY + 4;
        }
      });
    });
    var n = doc.getNumberOfPages();
    for (var p = 2; p <= n; p++) {
      doc.setPage(p);
      header();
      doc.setDrawColor.apply(doc, line); doc.setLineWidth(0.3); doc.line(ML, 297 - 12, PW - MR, 297 - 12);
      doc.setFont('NRV', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, muted);
      doc.text('NRV Consultores de Engenharia · ' + (m.obra || 'Muro de suporte em consola') + ' · gerado em ' + m.gerado, ML, 297 - 8);
      doc.text('Página ' + (p - 1) + ' de ' + (n - 1), PW - MR, 297 - 8, { align: 'right' });
    }
    return doc.output('arraybuffer');
  }

  return { NORMAS: NORMAS, PRESSUPOSTOS: PRESSUPOSTOS, build: build, toHTML: toHTML, toDOCX: toDOCX, toPDF: toPDF };
})();
if (typeof module !== 'undefined') module.exports = NRVReport;

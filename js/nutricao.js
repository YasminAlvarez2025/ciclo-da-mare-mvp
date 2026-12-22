/*
 * Ciclo da Maré — regras de negócio:
 *  1. necessidades nutricionais da família
 *  2. pontuação de risco
 *  3. "problema da dieta": kit de menor custo que atende às necessidades
 *     (programação linear, resolvida pelo método simplex)
 */
(function (root) {
  'use strict';
  var D = root.CMDados || (typeof require !== 'undefined' ? require('./dados.js') : null);
  var NUTS = ['energia', 'proteina', 'ferro', 'calcio', 'vitaminaC'];

  // ---------- 1. Necessidades diárias aproximadas por pessoa ----------
  function necessidadeDiaria(p) {
    var i = p.idade, F = p.sexo === 'F', n;
    if (i <= 3) n = { energia: 1000, proteina: 13, ferro: 7, calcio: 700, vitaminaC: 15 };
    else if (i <= 8) n = { energia: 1400, proteina: 19, ferro: 10, calcio: 1000, vitaminaC: 25 };
    else if (i <= 13) n = { energia: F ? 1700 : 1900, proteina: 34, ferro: 8, calcio: 1300, vitaminaC: 45 };
    else if (i <= 18) n = { energia: F ? 2000 : 2500, proteina: F ? 46 : 52, ferro: F ? 15 : 11, calcio: 1300, vitaminaC: F ? 65 : 75 };
    else if (i <= 59) n = { energia: F ? 2000 : 2400, proteina: F ? 46 : 56, ferro: F ? 18 : 8, calcio: 1000, vitaminaC: F ? 75 : 90 };
    else n = { energia: F ? 1800 : 2000, proteina: F ? 46 : 56, ferro: 8, calcio: 1200, vitaminaC: F ? 75 : 90 };
    if (p.gestante) { n.energia += 300; n.proteina = 71; n.ferro = 27; n.vitaminaC = 85; }
    if (p.anemia) n.ferro *= 1.5;          // reforço alimentar; o tratamento é com o médico
    if (p.baixoPeso) n.energia *= 1.15;
    return n;
  }

  // Meta mensal do kit = soma das necessidades x 30 dias x cobertura (o kit complementa a alimentação)
  function metaKit(familia, cobertura) {
    var meta = {}; NUTS.forEach(function (k) { meta[k] = 0; });
    familia.membros.forEach(function (p) {
      var d = necessidadeDiaria(p);
      NUTS.forEach(function (k) { meta[k] += d[k] * 30 * cobertura; });
    });
    return meta;
  }

  // ---------- 2. Pontuação de risco (regra de exemplo, ajustável) ----------
  function risco(familia, pontos) {
    var pts = 0, motivos = [];
    var av = familia.avaliacao;
    if (!av) return { nivel: 'Não avaliado', pontos: 0, motivos: ['Avaliação ainda não feita'] };
    var c = av.consumo || {};
    var ponto = pontos.filter(function (p) { return p.id === c.pontoId; })[0];
    if (ponto && c.vezesSemana > 0) {
      if (ponto.zona === 'risco') { pts += Math.min(10, c.vezesSemana * 2); motivos.push('Come ' + c.especie.toLowerCase() + ' de zona de risco (' + ponto.nome + ') ' + c.vezesSemana + 'x por semana'); }
      else if (ponto.zona === 'atencao') { pts += c.vezesSemana; motivos.push('Come pescado de ponto em atenção (' + ponto.nome + ')'); }
    }
    var tria = (av.tria || []).filter(Boolean).length;
    if (tria === 2) { pts += 3; motivos.push('Insegurança alimentar (2 respostas "sim" na triagem)'); }
    else if (tria === 1) { pts += 2; motivos.push('Risco de insegurança alimentar (triagem)'); }
    familia.membros.forEach(function (p) {
      if (p.idade < 5) { pts += 2; motivos.push(p.nome + ': criança menor de 5 anos'); }
      if (p.gestante) { pts += 2; motivos.push(p.nome + ': gestante'); }
      if (p.anemia) { pts += 2; motivos.push(p.nome + ': anemia'); }
      if (p.baixoPeso) { pts += 2; motivos.push(p.nome + ': baixo peso'); }
    });
    var nivel = pts >= 8 ? 'Alto' : pts >= 4 ? 'Médio' : 'Baixo';
    return { nivel: nivel, pontos: pts, motivos: motivos };
  }

  // ---------- 3. Simplex ----------
  // Resolve: minimizar c·x  sujeito a  G x >= h,  x >= 0.
  // Usa o problema DUAL (maximizar h·y sujeito a Gᵀy <= c, y >= 0), que começa viável porque c >= 0.
  // A solução x do problema original sai dos custos reduzidos das folgas do dual.
  function simplexMin(c, G, h) {
    var n = c.length, m = G.length, cols = m + n, i, j, r;
    var T = [], base = [];
    for (j = 0; j < n; j++) {
      var row = new Array(cols + 1).fill(0);
      for (i = 0; i < m; i++) row[i] = G[i][j];
      row[m + j] = 1; row[cols] = c[j];
      T.push(row); base.push(m + j);
    }
    var obj = new Array(cols + 1).fill(0);
    for (i = 0; i < m; i++) obj[i] = -h[i];
    var EPS = 1e-9;
    for (var it = 0; it < 5000; it++) {
      var e = -1;
      for (j = 0; j < cols; j++) if (obj[j] < -EPS) { e = j; break; } // regra de Bland
      if (e < 0) break;
      var s = -1, best = Infinity;
      for (r = 0; r < n; r++) {
        if (T[r][e] > EPS) {
          var q = T[r][cols] / T[r][e];
          if (q < best - EPS || (Math.abs(q - best) <= EPS && base[r] < base[s])) { best = q; s = r; }
        }
      }
      if (s < 0) return null; // dual ilimitado => problema original sem solução
      var pv = T[s][e];
      for (j = 0; j <= cols; j++) T[s][j] /= pv;
      for (r = 0; r < n; r++) if (r !== s && Math.abs(T[r][e]) > EPS) {
        var f = T[r][e]; for (j = 0; j <= cols; j++) T[r][j] -= f * T[s][j];
      }
      var fo = obj[e]; for (j = 0; j <= cols; j++) obj[j] -= fo * T[s][j];
      base[s] = e;
    }
    var x = []; for (j = 0; j < n; j++) x.push(Math.max(0, obj[m + j]));
    return { x: x, custo: obj[cols] };
  }

  // Monta o kit: quais alimentos e quanto, pelo menor custo
  // estoquePescado = { Sururu: kg, Tainha: kg, ... } apenas de lotes aprovados
  function montarKit(familia, estoquePescado, cobertura, pescadoMinPorPessoa) {
    var meta = metaKit(familia, cobertura);
    var pessoas = familia.membros.length;
    var alimentos = D.ALIMENTOS.map(function (a) {
      var max = a.maxPorPessoa * pessoas;
      if (a.origem === 'pescado') max = Math.min(max, (estoquePescado && estoquePescado[a.especie]) || 0);
      var min = Math.min(max, (a.minPorPessoa || 0) * pessoas);
      return { a: a, max: max, min: min };
    }).filter(function (o) { return o.max > 0; });

    var c = alimentos.map(function (o) { return o.a.preco; });
    var G = [], h = [];
    NUTS.forEach(function (k) { G.push(alimentos.map(function (o) { return o.a.nut[k]; })); h.push(meta[k]); });
    alimentos.forEach(function (o, j) { // limites máximos: -x_j >= -max
      G.push(alimentos.map(function (_, jj) { return jj === j ? -1 : 0; })); h.push(-o.max);
      if (o.min > 0) { G.push(alimentos.map(function (_, jj) { return jj === j ? 1 : 0; })); h.push(o.min); }
    });

    // Mínimo de pescado da comunidade (soma de todas as espécies com estoque aprovado)
    var idxPescado = [], estoqueTotal = 0;
    alimentos.forEach(function (o, j) { if (o.a.origem === 'pescado') { idxPescado.push(j); estoqueTotal += o.max; } });
    var minPescado = Math.min(estoqueTotal, (pescadoMinPorPessoa == null ? 0.4 : pescadoMinPorPessoa) * pessoas);
    if (idxPescado.length && minPescado > 0) {
      G.push(alimentos.map(function (_, j) { return idxPescado.indexOf(j) >= 0 ? 1 : 0; })); h.push(minPescado);
    }

    var sol = simplexMin(c, G, h);
    var viavel = !!sol;
    var x;
    if (!sol) {
      // Sem solução que cubra tudo: usa o máximo permitido de cada item, como alerta para a nutricionista
      x = alimentos.map(function (o) { return o.max; });
    } else x = sol.x;

    var itens = [];
    alimentos.forEach(function (o, j) {
      var q = x[j];
      if (q < 0.05) return;
      var arred = Math.min(Math.max(o.max, o.min), Math.ceil(q / o.a.passo - 1e-6) * o.a.passo);
      if (arred <= 0) return;
      itens.push({ alimentoId: o.a.id, qtd: Math.round(arred * 100) / 100 });
    });
    return avaliarKit(familia, itens, cobertura, viavel);
  }

  function alimento(id) { return D.ALIMENTOS.filter(function (a) { return a.id === id; })[0]; }

  // Calcula custo e cobertura de uma lista de itens (usado também quando a nutricionista ajusta)
  function avaliarKit(familia, itens, cobertura, viavel) {
    var meta = metaKit(familia, cobertura), total = {}, custo = 0, custoPescado = 0;
    NUTS.forEach(function (k) { total[k] = 0; });
    itens.forEach(function (it) {
      var a = alimento(it.alimentoId);
      NUTS.forEach(function (k) { total[k] += a.nut[k] * it.qtd; });
      custo += a.preco * it.qtd;
      if (a.origem === 'pescado') custoPescado += a.preco * it.qtd;
    });
    var cob = {};
    NUTS.forEach(function (k) { cob[k] = meta[k] > 0 ? Math.round(total[k] / meta[k] * 100) : 100; });
    return { itens: itens, custo: Math.round(custo * 100) / 100, custoPescado: Math.round(custoPescado * 100) / 100,
      cobertura: cob, meta: meta, viavel: viavel !== false };
  }

  root.CMNutricao = { NUTS: NUTS, necessidadeDiaria: necessidadeDiaria, metaKit: metaKit, risco: risco,
    simplexMin: simplexMin, montarKit: montarKit, avaliarKit: avaliarKit, alimento: alimento };
  if (typeof module !== 'undefined') module.exports = root.CMNutricao;
})(typeof window !== 'undefined' ? window : globalThis);

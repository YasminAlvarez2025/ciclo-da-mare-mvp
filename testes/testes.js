// Testes das regras de negócio. Rodar com:  node testes/testes.js
var assert = require('assert');
var D = require('../js/dados.js');
var N = require('../js/nutricao.js');

var ok = 0;
function teste(nome, fn) { fn(); ok++; console.log('ok -', nome); }

teste('simplex resolve um problema pequeno conhecido', function () {
  // min 2a + 3b  s.a.  a + b >= 4,  a + 3b >= 6  => ótimo a=3, b=1, custo 9
  var s = N.simplexMin([2, 3], [[1, 1], [1, 3]], [4, 6]);
  assert(Math.abs(s.x[0] - 3) < 1e-6 && Math.abs(s.x[1] - 1) < 1e-6, JSON.stringify(s));
  assert(Math.abs(s.custo - 9) < 1e-6);
});

teste('simplex respeita limite máximo', function () {
  // min a + 5b s.a. a + b >= 10, a <= 4  => a=4, b=6, custo 34
  var s = N.simplexMin([1, 5], [[1, 1], [-1, 0]], [10, -4]);
  assert(Math.abs(s.x[0] - 4) < 1e-6 && Math.abs(s.x[1] - 6) < 1e-6, JSON.stringify(s));
});

teste('simplex detecta problema sem solução', function () {
  // a >= 5 e a <= 2
  assert.strictEqual(N.simplexMin([1], [[1], [-1]], [5, -2]), null);
});

var dados = D.exemplo();
var silva = dados.familias[0];

teste('risco da Família Silva é Alto', function () {
  var r = N.risco(silva, dados.pontos);
  assert.strictEqual(r.nivel, 'Alto');
  assert(r.motivos.some(function (t) { return t.indexOf('Pina Sul') >= 0; }));
});

teste('família sem avaliação fica "Não avaliado"', function () {
  assert.strictEqual(N.risco(dados.familias[2], dados.pontos).nivel, 'Não avaliado');
});

teste('kit da Família Silva cobre 100% (da meta de 40%) de todos os nutrientes', function () {
  var k = N.montarKit(silva, { Sururu: 18, Tainha: 12 }, 0.4);
  assert(k.viavel);
  N.NUTS.forEach(function (n) { assert(k.cobertura[n] >= 100, n + ' = ' + k.cobertura[n]); });
  assert(k.custo > 0);
  console.log('   custo R$', k.custo.toFixed(2), k.itens.map(function (i) { return i.alimentoId + ':' + i.qtd; }).join(' '));
});

teste('sem pescado em estoque, o kit não inclui pescado', function () {
  var k = N.montarKit(silva, {}, 0.4);
  assert(!k.itens.some(function (i) { return ['sururu', 'tainha', 'marisco'].indexOf(i.alimentoId) >= 0; }));
});

teste('kit respeita o limite por pessoa', function () {
  var k = N.montarKit(silva, { Sururu: 100 }, 0.4);
  k.itens.forEach(function (i) {
    var a = N.alimento(i.alimentoId);
    assert(i.qtd <= a.maxPorPessoa * silva.membros.length + 1e-9, i.alimentoId);
  });
});

teste('todas as famílias de exemplo têm kit viável', function () {
  dados.familias.forEach(function (f) {
    var k = N.montarKit(f, { Sururu: 18, Tainha: 12 }, 0.4);
    assert(k.viavel, f.nome);
  });
});

console.log('\n' + ok + ' testes passaram.');

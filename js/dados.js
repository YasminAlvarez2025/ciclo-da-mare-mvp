/*
 * Ciclo da Maré — dados de referência e dados de exemplo.
 *
 * ATENÇÃO: os valores nutricionais são aproximados (base: Tabela TACO/Unicamp)
 * e as necessidades por idade são simplificadas a partir das recomendações
 * de ingestão diária. Servem para demonstrar o MVP; devem ser revisados por
 * nutricionista antes de qualquer uso real.
 */
(function (root) {
  'use strict';

  // Nutrientes acompanhados pelo sistema
  var NUTRIENTES = [
    { id: 'energia', nome: 'Energia', unidade: 'kcal' },
    { id: 'proteina', nome: 'Proteína', unidade: 'g' },
    { id: 'ferro', nome: 'Ferro', unidade: 'mg' },
    { id: 'calcio', nome: 'Cálcio', unidade: 'mg' },
    { id: 'vitaminaC', nome: 'Vitamina C', unidade: 'mg' }
  ];

  // Alimentos que podem entrar no kit.
  // nut = nutrientes por UNIDADE (kg, dúzia ou maço). preco em R$ por unidade.
  // maxPorPessoa / minPorPessoa = limites mensais por pessoa (variedade e quantidades realistas).
  // Pescado tem mínimo do GRUPO (config.pescadoMinPorPessoa): quando há lote aprovado,
  // o kit compra da comunidade, que é o objetivo do programa.
  var ALIMENTOS = [
    { id: 'feijao', nome: 'Feijão carioca', unidade: 'kg', passo: 0.5, preco: 8.0, maxPorPessoa: 1.5, minPorPessoa: 0.5, origem: 'Agricultura familiar',
      motivo: 'Ferro e proteína', nut: { energia: 3290, proteina: 200, ferro: 80, calcio: 1230, vitaminaC: 0 } },
    { id: 'arroz', nome: 'Arroz', unidade: 'kg', passo: 1, preco: 6.0, maxPorPessoa: 4, minPorPessoa: 1, origem: 'Compra pública',
      motivo: 'Energia', nut: { energia: 3580, proteina: 72, ferro: 7, calcio: 40, vitaminaC: 0 } },
    { id: 'fuba', nome: 'Flocão de milho (enriquecido)', unidade: 'kg', passo: 0.5, preco: 5.0, maxPorPessoa: 1.5, origem: 'Compra pública',
      motivo: 'Energia e ferro (farinha enriquecida)', nut: { energia: 3600, proteina: 72, ferro: 42, calcio: 10, vitaminaC: 0 } },
    { id: 'ovos', nome: 'Ovos', unidade: 'dúzia', passo: 1, preco: 10.0, maxPorPessoa: 2, minPorPessoa: 0.5, origem: 'Agricultura familiar',
      motivo: 'Proteína de baixo custo', nut: { energia: 858, proteina: 78, ferro: 9.6, calcio: 252, vitaminaC: 0 } },
    { id: 'frango', nome: 'Frango', unidade: 'kg', passo: 0.5, preco: 14.0, maxPorPessoa: 1.5, origem: 'Compra pública',
      motivo: 'Proteína', nut: { energia: 1200, proteina: 210, ferro: 4, calcio: 80, vitaminaC: 0 } },
    { id: 'leite', nome: 'Leite em pó', unidade: 'kg', passo: 0.4, preco: 40.0, maxPorPessoa: 1.2, origem: 'Compra pública',
      motivo: 'Cálcio, principalmente para crianças', nut: { energia: 4970, proteina: 254, ferro: 5, calcio: 8900, vitaminaC: 0 } },
    { id: 'laranja', nome: 'Laranja', unidade: 'kg', passo: 1, preco: 4.0, maxPorPessoa: 3, origem: 'Agricultura familiar',
      motivo: 'Vitamina C ajuda a absorver o ferro', nut: { energia: 370, proteina: 10, ferro: 1, calcio: 220, vitaminaC: 530 } },
    { id: 'banana', nome: 'Banana', unidade: 'kg', passo: 1, preco: 5.0, maxPorPessoa: 3, origem: 'Agricultura familiar',
      motivo: 'Energia e vitaminas', nut: { energia: 980, proteina: 13, ferro: 4, calcio: 80, vitaminaC: 210 } },
    { id: 'couve', nome: 'Couve e folhas verde-escuras', unidade: 'maço', passo: 1, preco: 3.0, maxPorPessoa: 4, origem: 'Agricultura familiar',
      motivo: 'Cálcio, ferro e vitamina C', nut: { energia: 54, proteina: 5.8, ferro: 1, calcio: 262, vitaminaC: 192 } },
    // Pescados: só entram se houver lote APROVADO com saldo. Vêm da própria comunidade (PAA).
    { id: 'sururu', nome: 'Sururu', unidade: 'kg', passo: 0.5, preco: 25.0, maxPorPessoa: 0.8, origem: 'pescado', especie: 'Sururu',
      motivo: 'Ferro e zinco', nut: { energia: 860, proteina: 120, ferro: 60, calcio: 600, vitaminaC: 0 } },
    { id: 'tainha', nome: 'Tainha', unidade: 'kg', passo: 0.5, preco: 18.0, maxPorPessoa: 0.8, origem: 'pescado', especie: 'Tainha',
      motivo: 'Proteína e ômega-3', nut: { energia: 1200, proteina: 200, ferro: 8, calcio: 300, vitaminaC: 0 } },
    { id: 'marisco', nome: 'Marisco', unidade: 'kg', passo: 0.5, preco: 22.0, maxPorPessoa: 0.8, origem: 'pescado', especie: 'Marisco',
      motivo: 'Proteína e ferro', nut: { energia: 750, proteina: 110, ferro: 30, calcio: 500, vitaminaC: 0 } }
  ];

  // Pontos de pesca do estuário (coordenadas do mapa esquemático, não geográficas)
  var PONTOS = [
    { id: 'ilha-norte', nome: 'Ilha de Deus Norte', zona: 'seguro', x: 330, y: 120, obs: 'Última análise sem alterações.' },
    { id: 'ilha-sul', nome: 'Ilha de Deus Sul', zona: 'seguro', x: 360, y: 190, obs: 'Monitoramento trimestral.' },
    { id: 'jordao', nome: 'Rio Jordão', zona: 'atencao', x: 470, y: 230, obs: 'Aguardando resultado de análise.' },
    { id: 'pina-sul', nome: 'Pina Sul', zona: 'risco', x: 200, y: 250, obs: 'Contaminação elevada em sedimento.' },
    { id: 'capibaribe', nome: 'Capibaribe (centro)', zona: 'risco', x: 140, y: 110, obs: 'Esgoto sem tratamento e metais em sedimento.' },
    { id: 'tejipio', nome: 'Tejipió', zona: 'atencao', x: 520, y: 120, obs: 'Lixo e esgoto relatados por pescadores.' }
  ];

  // Preço pago ao pescador por kg (PAA) e bônus para zona segura
  var PRECO_PAA = { Sururu: 16, Tainha: 14, Marisco: 15 };
  var BONUS_ZONA_SEGURA = 0.10;
  var LIMITE_PAA_ANUAL = 15000; // por unidade familiar, Decreto 11.802/2023

  function m(nome, idade, sexo, extra) {
    var o = { nome: nome, idade: idade, sexo: sexo, gestante: false, anemia: false, baixoPeso: false };
    for (var k in (extra || {})) o[k] = extra[k];
    return o;
  }

  function exemplo() {
    return {
      versao: 1,
      config: { cobertura: 0.4, tetoPorPessoa: 120, pescadoMinPorPessoa: 0.4 },
      pontos: JSON.parse(JSON.stringify(PONTOS)),
      familias: [
        { id: 'silva', nome: 'Família Silva', comunidade: 'Ilha de Deus', endereco: 'Rua da Maré, 12', etapa: 3,
          pescador: { nome: 'Antônio Silva', caf: true },
          membros: [m('Josefa', 38, 'F', { anemia: true }), m('Antônio', 41, 'M'), m('Ana', 9, 'F', { baixoPeso: true }), m('Pedro', 6, 'M'), m('Luísa', 2, 'F')],
          avaliacao: { data: '2026-12-14', tria: [true, true], consumo: { especie: 'Sururu', pontoId: 'pina-sul', vezesSemana: 4 } },
          ultimaVisita: '2026-12-14' },
        { id: 'araujo', nome: 'Família Araújo', comunidade: 'Ilha de Deus', endereco: 'Travessa do Mangue, 3', etapa: 3,
          pescador: { nome: 'Cícera Araújo', caf: true },
          membros: [m('Cícera', 45, 'F'), m('Gabriel', 12, 'M', { anemia: true }), m('Rafael', 17, 'M'), m('Bia', 7, 'F'), m('Seu Zé', 70, 'M')],
          avaliacao: { data: '2026-12-10', tria: [true, false], consumo: { especie: 'Marisco', pontoId: 'jordao', vezesSemana: 3 } },
          ultimaVisita: '2026-12-10' },
        { id: 'santos', nome: 'Família Santos', comunidade: 'Pina', endereco: 'Rua Belmino, 88', etapa: 2,
          pescador: { nome: 'José Santos', caf: true },
          membros: [m('Rita', 33, 'F', { gestante: true }), m('José', 36, 'M'), m('Davi', 4, 'M')],
          avaliacao: null, ultimaVisita: '2026-11-09' },
        { id: 'oliveira', nome: 'Família Oliveira', comunidade: 'Ilha de Deus', endereco: 'Rua da Ponte, 5', etapa: 4,
          pescador: { nome: 'Marta Oliveira', caf: true },
          membros: [m('Marta', 40, 'F'), m('Caio', 15, 'M', { baixoPeso: true }), m('Lia', 11, 'F'), m('Jorge', 44, 'M')],
          avaliacao: { data: '2026-12-18', tria: [true, false], consumo: { especie: 'Sururu', pontoId: 'ilha-norte', vezesSemana: 3 } },
          exames: { data: '2026-12-19', obs: 'Hemograma sem alterações.' },
          ultimaVisita: '2026-12-18' },
        { id: 'lima', nome: 'Família Lima', comunidade: 'Ilha de Deus', endereco: 'Beco da Esperança, 1', etapa: 1,
          pescador: { nome: 'Severino Lima', caf: false },
          membros: [m('Severino', 67, 'M'), m('Lúcia', 64, 'F')],
          avaliacao: null, ultimaVisita: '2026-12-20' },
        { id: 'costa', nome: 'Família Costa', comunidade: 'Brasília Teimosa', endereco: 'Av. Brasília Formosa, 240', etapa: 5,
          pescador: { nome: 'Raimundo Costa', caf: true },
          membros: [m('Raimundo', 50, 'M'), m('Graça', 47, 'F'), m('Tiago', 19, 'M'), m('Duda', 14, 'F'), m('Nina', 8, 'F'), m('Leo', 5, 'M')],
          avaliacao: { data: '2026-11-20', tria: [true, false], consumo: { especie: 'Tainha', pontoId: 'ilha-sul', vezesSemana: 2 } },
          exames: { data: '2026-11-25', obs: 'Sem alterações.' },
          kit: { aprovadoEm: '2026-11-28', entregue: false, custo: 576,
            itens: [{ alimentoId: 'feijao', qtd: 9 }, { alimentoId: 'arroz', qtd: 10 }, { alimentoId: 'fuba', qtd: 9 }, { alimentoId: 'ovos', qtd: 3 },
              { alimentoId: 'leite', qtd: 7.2 }, { alimentoId: 'laranja', qtd: 9 }, { alimentoId: 'tainha', qtd: 2.5 }],
            lotes: [{ alimentoId: 'tainha', loteId: 'l459', kg: 2.5 }] },
          ultimaVisita: '2026-12-16' }
      ],
      lotes: [
        { id: 'l456', codigo: 'Lote 456', especie: 'Sururu', pesoKg: 18, saldoKg: 18, pontoId: 'ilha-norte', pescador: 'Marta Oliveira', familiaId: 'oliveira', data: '2026-12-15', status: 'aprovado', valorPago: 316.8 },
        { id: 'l459', codigo: 'Lote 459', especie: 'Tainha', pesoKg: 12, saldoKg: 9.5, pontoId: 'ilha-sul', pescador: 'Raimundo Costa', familiaId: 'costa', data: '2026-12-17', status: 'aprovado', valorPago: 184.8 },
        { id: 'l457', codigo: 'Lote 457', especie: 'Tainha', pesoKg: 9, saldoKg: 9, pontoId: 'jordao', pescador: 'José Santos', familiaId: 'santos', data: '2026-12-18', status: 'analise' },
        { id: 'l458', codigo: 'Lote 458', especie: 'Marisco', pesoKg: 12, saldoKg: 0, pontoId: 'pina-sul', pescador: 'Antônio Silva', familiaId: 'silva', data: '2026-12-18', status: 'reprovado', motivo: 'Ponto em zona de risco' }
      ],
      seqLote: 460
    };
  }

  root.CMDados = {
    NUTRIENTES: NUTRIENTES, ALIMENTOS: ALIMENTOS, PRECO_PAA: PRECO_PAA,
    BONUS_ZONA_SEGURA: BONUS_ZONA_SEGURA, LIMITE_PAA_ANUAL: LIMITE_PAA_ANUAL, exemplo: exemplo
  };
  if (typeof module !== 'undefined') module.exports = root.CMDados;
})(typeof window !== 'undefined' ? window : globalThis);

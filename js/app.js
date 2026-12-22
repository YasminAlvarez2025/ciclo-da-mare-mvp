/*
 * Ciclo da Maré — aplicação (telas, navegação e armazenamento).
 * Os dados ficam no navegador (localStorage). Nada é enviado para servidor.
 */
(function () {
  'use strict';
  var D = window.CMDados, N = window.CMNutricao;
  var CHAVE = 'cicloDaMare.v1';
  var S = null;                // estado completo do sistema
  var tela = document.getElementById('tela');
  var ETAPAS = ['', 'Cadastro', 'Avaliação', 'Exames', 'Prescrição', 'Kit mensal'];
  var ORDEM_RISCO = { 'Alto': 0, 'Médio': 1, 'Não avaliado': 2, 'Baixo': 3 };

  // ---------------------------------------------------------------- armazenamento
  function carregar() {
    try {
      var t = localStorage.getItem(CHAVE);
      if (t) { S = JSON.parse(t); if (S && S.versao === 1) return; }
    } catch (e) { /* sem acesso ao armazenamento: usa dados de exemplo */ }
    S = D.exemplo();
  }
  function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { /* ignora */ } }

  // ---------------------------------------------------------------- utilidades
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function fmtData(iso) { if (!iso) return '—'; var p = iso.split('-'); return Number(p[2]) + ' ' + MESES[Number(p[1]) - 1]; }
  function hoje() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function somaDias(iso, n) { var p = iso.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function diasDesde(iso) { if (!iso) return 999; var p = iso.split('-'); return Math.floor((new Date() - new Date(+p[0], +p[1] - 1, +p[2])) / 864e5); }
  function reais(v) { return (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function num(v, casas) { return (v || 0).toLocaleString('pt-BR', { maximumFractionDigits: casas == null ? 1 : casas }); }
  function semAcento(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function slug(t) { return semAcento(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'familia'; }
  function fam(id) { return S.familias.filter(function (f) { return f.id === id; })[0]; }
  function ponto(id) { return S.pontos.filter(function (p) { return p.id === id; })[0]; }
  function riscoDe(f) { return N.risco(f, S.pontos); }
  function zonaNome(z) { return { seguro: 'Seguro', atencao: 'Atenção', risco: 'Risco' }[z] || z; }
  function statusLote(s) { return { analise: 'Em análise', aprovado: 'Aprovado', reprovado: 'Reprovado' }[s] || s; }
  function etqRisco(nivel) { return '<span class="etq ' + esc(nivel.split(' ')[0]) + '">' + esc(nivel) + '</span>'; }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200);
  }
  function ir(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  function estoquePescado() {
    var e = {};
    S.lotes.forEach(function (l) { if (l.status === 'aprovado' && l.saldoKg > 0) e[l.especie] = (e[l.especie] || 0) + l.saldoKg; });
    return e;
  }
  function atraso(f) {
    if (f.kit && f.kit.entregue && f.proximaReavaliacao && f.proximaReavaliacao <= hoje()) return 'Reavaliação vencida desde ' + fmtData(f.proximaReavaliacao);
    if (f.etapa === 2 && diasDesde(f.ultimaVisita) > 30) return 'Avaliação atrasada há ' + diasDesde(f.ultimaVisita) + ' dias';
    return '';
  }
  function proximaAcao(f) {
    if (f.etapa === 1) return { texto: 'Completar cadastro', href: '#/cadastro/' + f.id };
    if (f.etapa === 2) return { texto: 'Fazer avaliação', href: '#/avaliacao/' + f.id };
    if (f.etapa === 3) return { texto: 'Registrar exames', href: '#/familias/' + f.id };
    if (f.etapa === 4) return { texto: S.perfil === 'nutricionista' ? 'Revisar prescrição' : 'Ver prescrição', href: '#/prescricoes/' + f.id };
    if (f.kit && !f.kit.entregue) return { texto: 'Confirmar entrega do kit', href: '#/kits' };
    if (atraso(f)) return { texto: 'Fazer reavaliação', href: '#/avaliacao/' + f.id };
    return { texto: 'Ver ficha', href: '#/familias/' + f.id };
  }
  function ordenarPorPrioridade(lista) {
    return lista.slice().sort(function (a, b) {
      var ra = ORDEM_RISCO[riscoDe(a).nivel], rb = ORDEM_RISCO[riscoDe(b).nivel];
      if (!!atraso(a) !== !!atraso(b)) return atraso(a) ? -1 : 1;
      return ra - rb || diasDesde(b.ultimaVisita) - diasDesde(a.ultimaVisita);
    });
  }
  function passosHTML(n) { var h = '<div class="passos" aria-hidden="true">'; for (var i = 1; i <= 5; i++) h += '<span class="' + (i <= n ? 'on' : '') + '"></span>'; return h + '</div>'; }

  // ---------------------------------------------------------------- ícones e menu
  var IC = {
    inicio: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    familias: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2.5.6 4 2.8 4 6',
    avaliacao: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
    prescricoes: 'M12 7c-3-2-8-1-8 5s3 9 5 9c1 0 2-.5 3-.5s2 .5 3 .5c2 0 5-3 5-9s-5-7-8-5zM12 7c0-2 1-4 3-4',
    exames: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9',
    kits: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
    lotes: 'M3 12c3-4 7-6 11-6 3 0 5 3 7 6-2 3-4 6-7 6-4 0-8-2-11-6zM3 12l-1-3M3 12l-1 3M16 10.5v.5',
    mapa: 'M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    indicadores: 'M5 20V12M10 20V6M15 20v-9M20 20V4',
    config: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2'
  };
  function icone(n, t) { return '<svg width="' + (t || 20) + '" height="' + (t || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[n] + '"/></svg>'; }
  var MENU = [['inicio', 'Início'], ['familias', 'Famílias'], ['avaliacao', 'Avaliação'], ['prescricoes', 'Prescrições'], ['kits', 'Kits mensais'], ['lotes', 'Lotes de pescado'], ['mapa', 'Mapa de pesca'], ['indicadores', 'Indicadores']];
  function desenharMenu(atual) {
    var alias = { cadastro: 'familias' };
    atual = alias[atual] || atual;
    document.getElementById('menu').innerHTML = MENU.map(function (m) {
      return '<a href="#/' + m[0] + '" class="' + (m[0] === atual ? 'ativo' : '') + '"' + (m[0] === atual ? ' aria-current="page"' : '') + '>' + icone(m[0]) + m[1] + '</a>';
    }).join('');
    document.getElementById('menu-config').innerHTML = '<a href="#/config" class="' + (atual === 'config' ? 'ativo' : '') + '">' + icone('config') + 'Configurações</a>';
  }

  // ---------------------------------------------------------------- mapa
  function mapaSVG(grande) {
    var cores = { seguro: '#2F6A3A', atencao: '#A35F00', risco: '#B3261E' };
    var simb = { seguro: '✓', atencao: '?', risco: '!' };
    var desc = S.pontos.map(function (p) { return p.nome + ': ' + zonaNome(p.zona); }).join('; ');
    var h = '<svg viewBox="0 0 600 360" role="img" aria-label="Mapa esquemático do estuário. ' + esc(desc) + '">' +
      '<path d="M0 290C90 250 150 310 250 270S420 200 600 230V360H0z" fill="#BFDCE6"/>' +
      '<path d="M60 0C110 80 90 150 200 230M330 0C320 80 380 140 360 250M600 90C540 110 500 160 480 240" stroke="#A9CFDC" stroke-width="16" fill="none" stroke-linecap="round"/>' +
      '<text x="520" y="335" font-size="20" font-weight="700" fill="#1C2B22">Recife</text>';
    S.pontos.forEach(function (p) {
      h += '<g class="ponto-mapa" data-acao="ver-ponto" data-id="' + esc(p.id) + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="15" fill="' + cores[p.zona] + '" stroke="#fff" stroke-width="3"/>' +
        '<text x="' + p.x + '" y="' + (p.y + 5) + '" font-size="15" font-weight="700" fill="#fff" text-anchor="middle">' + simb[p.zona] + '</text>';
      if (grande) h += '<text x="' + p.x + '" y="' + (p.y + 34) + '" font-size="13" font-weight="600" fill="#1C2B22" text-anchor="middle">' + esc(p.nome) + '</text>';
      h += '</g>';
    });
    return h + '</svg>';
  }
  var LEGENDA = '<div class="legenda"><span><b style="color:#2F6A3A">✓ Seguro</b></span><span><b style="color:#8A5000">? Atenção</b></span><span><b style="color:#B3261E">! Risco</b></span></div>';

  // ================================================================ TELAS
  var TELAS = {};

  // ---------------------------------------------------------------- Início
  TELAS.inicio = function () {
    var cont = [0, 0, 0, 0, 0, 0];
    S.familias.forEach(function (f) { cont[f.etapa]++; });
    var etapaIc = ['', 'familias', 'avaliacao', 'exames', 'prescricoes', 'kits'];
    var etapas = '';
    for (var i = 1; i <= 5; i++) etapas += '<a class="etapa' + (i === 1 ? ' ativo' : '') + '" href="#/familias?etapa=' + i + '">' + icone(etapaIc[i], 28) + '<b>' + i + '. ' + ETAPAS[i] + '</b><span class="pequeno">' + cont[i] + (cont[i] === 1 ? ' família' : ' famílias') + '</span></a>';

    var ap = S.lotes.filter(function (l) { return l.status === 'aprovado'; }).length;
    var rp = S.lotes.filter(function (l) { return l.status === 'reprovado'; }).length;
    var an = S.lotes.filter(function (l) { return l.status === 'analise'; }).length;
    var pctAp = ap + rp ? Math.round(ap / (ap + rp) * 100) : 0;
    var entregues = S.familias.filter(function (f) { return f.kit && f.kit.entregue; }).length;
    var aguardando = S.familias.filter(function (f) { return f.kit && !f.kit.entregue; }).length;
    var pago = S.lotes.reduce(function (s, l) { return s + (l.valorPago || 0); }, 0);

    var acoes = ordenarPorPrioridade(S.familias).filter(function (f) { return !(f.etapa === 5 && f.kit && f.kit.entregue && !atraso(f)); }).slice(0, 4).map(function (f) {
      var a = proximaAcao(f), r = riscoDe(f);
      return '<div class="acao"><div class="topo-acao"><span>' + esc(f.nome) + '</span>' + etqRisco(r.nivel) + '</div>' +
        '<span class="pequeno mudo">' + esc(f.comunidade) + ' · etapa ' + f.etapa + ': ' + ETAPAS[f.etapa] + (atraso(f) ? ' · <b style="color:#6A3C00">' + esc(atraso(f)) + '</b>' : '') + '</span>' +
        '<a class="btn sec peq" style="align-self:flex-start" href="' + a.href + '">' + esc(a.texto) + '</a></div>';
    }).join('');

    var alertas = '';
    S.pontos.filter(function (p) { return p.zona === 'risco'; }).forEach(function (p) {
      var bloq = S.lotes.filter(function (l) { return l.pontoId === p.id && l.status === 'reprovado'; }).length;
      var expostas = S.familias.filter(function (f) { return f.avaliacao && f.avaliacao.consumo && f.avaliacao.consumo.pontoId === p.id; }).length;
      alertas += '<a class="alerta risco" href="#/mapa"><strong>! Ponto em zona de risco: ' + esc(p.nome) + '</strong>' + esc(p.obs || '') + (bloq ? ' ' + bloq + ' lote(s) bloqueado(s).' : '') + (expostas ? ' ' + expostas + ' família(s) comem pescado daqui.' : '') + '</a>';
    });
    var atrasadas = S.familias.filter(atraso);
    if (atrasadas.length) alertas += '<a class="alerta atencao" href="#/familias"><strong>' + atrasadas.length + ' família(s) com visita atrasada</strong>' + esc(atrasadas.map(function (f) { return f.nome.replace('Família ', ''); }).join(', ')) + ' — abrir lista</a>';
    if (an) alertas += '<a class="alerta atencao" href="#/lotes"><strong>' + an + ' lote(s) aguardando análise</strong>Registre o resultado para liberar os kits.</a>';
    if (!alertas) alertas = '<div class="alerta ok"><strong>Nenhum alerta agora</strong>Tudo em dia.</div>';

    var porRisco = { 'Alto': 0, 'Médio': 0, 'Baixo': 0, 'Não avaliado': 0 };
    S.familias.forEach(function (f) { porRisco[riscoDe(f).nivel]++; });
    var tot = S.familias.length || 1;
    var barrasRisco = Object.keys(porRisco).map(function (k) {
      return '<div class="barra"><span>' + k + '</span><span class="trilho"><span class="preench' + (k === 'Alto' ? ' baixo' : '') + '" style="width:' + Math.round(porRisco[k] / tot * 100) + '%;' + (k === 'Alto' ? 'background:#B3261E' : k === 'Médio' ? 'background:#C98A1B' : k === 'Não avaliado' ? 'background:#9AA39C' : '') + '"></span></span><b>' + porRisco[k] + '</b></div>';
    }).join('');

    return '<div class="colunas"><div class="col-principal">' +
      '<section class="hero"><img src="assets/pescador-manguezal.jpg" alt=""><div class="hero-texto"><h1>Olá, ' + (S.perfil === 'nutricionista' ? 'Nutricionista' : S.perfil === 'gestor' ? 'Gestor(a)' : 'Agente') + '!</h1><p>Acompanhe a saúde, alimentação e segurança do pescado da comunidade.</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px"><a class="btn" href="#/cadastro/nova">+ Nova família</a><button class="btn sec" data-acao="receber-pescado">Receber pescado</button></div></div></section>' +
      '<div><p class="pequeno mudo" style="margin:0 0 10px">Famílias em cada etapa — toque para ver quem está esperando</p><div class="etapas">' + etapas + '</div></div>' +
      '<div class="grade-kpi">' +
      '<div class="cartao kpi"><span class="mudo">Famílias acompanhadas</span><strong>' + S.familias.length + '</strong><span class="pequeno mudo">' + porRisco['Alto'] + ' com risco alto</span></div>' +
      '<div class="cartao kpi"><span class="mudo">Lotes aprovados</span><strong>' + pctAp + '%</strong><span class="pequeno mudo">' + an + ' em análise</span></div>' +
      '<div class="cartao kpi"><span class="mudo">Kits</span><strong>' + entregues + '</strong><span class="pequeno mudo">entregues · ' + aguardando + ' aguardando entrega</span></div>' +
      '<div class="cartao kpi"><span class="mudo">Pago a pescadores (PAA)</span><strong style="font-size:26px">' + reais(pago) + '</strong><span class="pequeno mudo">lotes aprovados</span></div>' +
      '</div>' +
      '<div class="colunas"><section class="cartao pad mapa" style="flex:1 1 320px;display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between"><h2 style="font-size:17px">Mapa de Pesca</h2><a href="#/mapa">Ver mapa →</a></div>' + mapaSVG(false) + LEGENDA + '</section>' +
      '<section class="cartao pad" style="flex:1 1 320px;display:flex;flex-direction:column;gap:12px"><h2 style="font-size:17px">Risco das famílias</h2><p class="pequeno mudo" style="margin:0">Calculado a partir da avaliação: exposição a pescado contaminado, insegurança alimentar e condições de saúde.</p>' + barrasRisco + '</section></div>' +
      '</div><aside class="col-lateral">' +
      '<section class="cartao pad"><h2 style="font-size:17px;margin-bottom:12px">Próximas ações</h2><div class="lista-acao">' + (acoes || '<p class="mudo">Nada pendente.</p>') + '</div><a class="btn" style="width:100%;margin-top:12px;border-radius:99px" href="#/familias">Ver todas as famílias →</a></section>' +
      '<section class="cartao pad"><h2 style="font-size:17px;margin-bottom:12px">Alertas</h2><div class="lista-acao">' + alertas + '</div></section>' +
      '</aside></div>';
  };

  // ---------------------------------------------------------------- Famílias
  TELAS.familias = function (id, q) {
    var etapa = q.etapa ? Number(q.etapa) : 0, filtroRisco = q.risco || '', busca = semAcento(q.busca || '');
    var lista = ordenarPorPrioridade(S.familias).filter(function (f) {
      if (etapa && f.etapa !== etapa) return false;
      if (filtroRisco && riscoDe(f).nivel !== filtroRisco) return false;
      if (busca && semAcento([f.nome, f.comunidade, f.endereco, f.pescador && f.pescador.nome].join(' ')).indexOf(busca) < 0) return false;
      return true;
    });
    var sel = (id && fam(id)) || lista[0];
    function link(extra) {
      var p = []; var o = { etapa: etapa || '', risco: filtroRisco, busca: q.busca || '' };
      for (var k in extra) o[k] = extra[k];
      for (k in o) if (o[k]) p.push(k + '=' + encodeURIComponent(o[k]));
      return '#/familias' + (p.length ? '?' + p.join('&') : '');
    }
    var cont = [S.familias.length, 0, 0, 0, 0, 0];
    S.familias.forEach(function (f) { cont[f.etapa]++; });
    var chips = '<a class="chip' + (!etapa ? ' ativo' : '') + '" href="' + link({ etapa: '' }) + '"' + (!etapa ? ' aria-current="true"' : '') + '>Todas <span>' + cont[0] + '</span></a>';
    for (var i = 1; i <= 5; i++) chips += '<a class="chip' + (etapa === i ? ' ativo' : '') + '" href="' + link({ etapa: i }) + '"' + (etapa === i ? ' aria-current="true"' : '') + '>' + ETAPAS[i] + ' <span>' + cont[i] + '</span></a>';

    var linhas = lista.map(function (f) {
      var r = riscoDe(f), at = atraso(f);
      return '<tr class="' + (sel && sel.id === f.id ? 'sel' : '') + '"><td><a class="nome-link" href="' + link({}) .replace('#/familias', '#/familias/' + f.id) + '">' + esc(f.nome) + '</a><div class="pequeno mudo">' + f.membros.length + ' pessoas</div></td>' +
        '<td>' + esc(f.comunidade) + '</td><td>' + passosHTML(f.etapa) + '<span class="pequeno">' + f.etapa + '. ' + ETAPAS[f.etapa] + '</span></td>' +
        '<td>' + etqRisco(r.nivel) + '</td><td' + (at ? ' style="color:#6A3C00;font-weight:600"' : '') + '>' + fmtData(f.ultimaVisita) + (at ? '<div class="pequeno">' + esc(at) + '</div>' : '') + '</td></tr>';
    }).join('');

    return '<div class="linha-titulo"><div class="titulo"><h1>Famílias</h1><p>' + S.familias.length + ' famílias acompanhadas</p></div><a class="btn" href="#/cadastro/nova">+ Cadastrar família</a></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center"><div class="chips" role="group" aria-label="Filtrar por etapa">' + chips + '</div>' +
      '<label for="f-risco" class="sr">Filtrar por risco</label><select id="f-risco" data-muda="filtro-risco" style="max-width:200px;border-radius:99px">' +
      ['', 'Alto', 'Médio', 'Baixo', 'Não avaliado'].map(function (v) { return '<option value="' + v + '"' + (v === filtroRisco ? ' selected' : '') + '>' + (v ? 'Risco: ' + v : 'Todos os riscos') + '</option>'; }).join('') + '</select>' +
      (q.busca ? '<span class="chip">Busca: ' + esc(q.busca) + ' <a href="' + link({ busca: '' }) + '" aria-label="Limpar busca">✕</a></span>' : '') + '</div>' +
      '<div class="colunas"><section class="cartao col-principal" style="gap:0;overflow:hidden"><h2 class="sr">Lista de famílias</h2>' +
      (lista.length ? '<div class="tabela-rolagem"><table style="min-width:640px"><thead><tr><th>Família</th><th>Comunidade</th><th>Etapa</th><th>Risco</th><th>Última visita</th></tr></thead><tbody>' + linhas + '</tbody></table></div>' : '<div class="vazio">Nenhuma família com esses filtros.</div>') +
      '<p class="pequeno mudo" style="margin:0;padding:14px 18px">Mostrando ' + lista.length + ' de ' + S.familias.length + ' · ordenado por atraso e risco</p></section>' +
      '<aside class="col-lateral">' + (sel ? fichaFamilia(sel) : '') + '</aside></div>';
  };

  function fichaFamilia(f) {
    var r = riscoDe(f), a = proximaAcao(f), av = f.avaliacao;
    var consumo = 'Ainda não informado.';
    if (av && av.consumo) {
      var p = ponto(av.consumo.pontoId);
      consumo = av.consumo.vezesSemana > 0 ? esc(av.consumo.especie) + (p ? ' de ' + esc(p.nome) : '') + ', ' + av.consumo.vezesSemana + ' vez(es) por semana.' + (p ? ' <span class="etq ' + p.zona + '">' + zonaNome(p.zona) + '</span>' : '') : 'Não come pescado no momento.';
    }
    var membros = f.membros.map(function (m) {
      var notas = [];
      if (m.idade < 5) notas.push('menor de 5 anos');
      if (m.gestante) notas.push('gestante');
      if (m.anemia) notas.push('anemia');
      if (m.baixoPeso) notas.push('baixo peso');
      return '<div style="display:flex;justify-content:space-between;gap:10px;font-size:14px"><span>' + esc(m.nome) + ', ' + m.idade + '</span><span style="text-align:right;' + (notas.length ? 'color:#8C1D18;font-weight:600' : 'color:#56655B') + '">' + (notas.join(' · ') || 'sem alertas') + '</span></div>';
    }).join('');
    var etapas = '';
    for (var i = 1; i <= 5; i++) {
      var feito = i < f.etapa || (i === 5 && f.kit && f.kit.entregue), agora = i === f.etapa && !feito;
      etapas += '<div style="display:flex;align-items:center;gap:10px;font-size:14px"><span style="width:24px;height:24px;border-radius:99px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;' +
        (feito ? 'background:#2F6A3A;color:#fff' : agora ? 'background:#E7F2E1;color:#1F4A2A;border:1px solid #2F6A3A' : 'border:1px solid #D6D2C4;color:#56655B') + '">' + (feito ? '✓' : i) + '</span><span style="flex:1">' + ETAPAS[i] + '</span><span class="pequeno mudo">' + (feito ? 'concluída' : agora ? 'agora' : '') + '</span></div>';
    }
    var extra = '';
    if (f.etapa === 3) {
      extra = '<form data-form="exames" data-id="' + esc(f.id) + '" class="caixa-cinza" style="display:flex;flex-direction:column;gap:10px"><span class="rotulo">Registrar exames</span>' +
        '<p class="pequeno mudo" style="margin:0">Hemograma para todos. Para quem tem risco alto de exposição, encaminhar também para exame toxicológico.</p>' +
        '<label class="campo">Data<input type="date" name="data" value="' + hoje() + '" required></label>' +
        '<label class="campo">Resultado / observações<textarea name="obs" required placeholder="Ex.: hemoglobina de Josefa 10,8 g/dL; encaminhada ao toxicológico"></textarea></label>' +
        '<button class="btn" type="submit">Salvar exames e enviar para prescrição</button></form>';
    }
    if (f.kit) {
      extra += '<div class="caixa-cinza pequeno"><span class="rotulo">Kit mensal</span><div>' + f.kit.itens.length + ' itens · ' + reais(f.kit.custo) + ' · aprovado em ' + fmtData(f.kit.aprovadoEm) + '</div><div>' + (f.kit.entregue ? 'Entregue em ' + fmtData(f.kit.dataEntrega) + ' · reavaliação em ' + fmtData(f.proximaReavaliacao) : '<b>Aguardando entrega</b>') + '</div></div>';
    }
    return '<section class="cartao ficha" aria-labelledby="ficha-nome">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h2 id="ficha-nome" style="font-size:20px;color:#1E4D35">' + esc(f.nome) + '</h2><p class="pequeno mudo" style="margin:4px 0 0">' + esc(f.comunidade) + ' · ' + f.membros.length + ' pessoas' + (f.endereco ? ' · ' + esc(f.endereco) : '') + '</p></div>' + etqRisco(r.nivel) + '</div>' +
      (f.pescador && f.pescador.nome ? '<div class="pequeno">Pescador(a): <b>' + esc(f.pescador.nome) + '</b> ' + (f.pescador.caf ? '<span class="etq ok">CAF ativo · pode vender ao PAA</span>' : '<span class="etq neutro">sem CAF</span>') + '</div>' : '') +
      (r.motivos.length && av ? '<div><span class="rotulo">Por que esse risco</span><ul style="margin:6px 0 0;padding-left:18px;font-size:14px">' + r.motivos.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="caixa-cinza"><span class="rotulo">Consumo de pescado</span><div style="font-size:14px;margin-top:4px">' + consumo + '</div></div>' +
      '<div style="display:flex;flex-direction:column;gap:8px"><span class="rotulo">Quem mora na casa</span>' + membros + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px"><span class="rotulo">Etapas</span>' + etapas + '</div>' + extra +
      (f.etapa !== 3 ? '<a class="btn" href="' + a.href + '">' + esc(a.texto) + '</a>' : '') +
      '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px"><a href="#/cadastro/' + esc(f.id) + '" class="pequeno">Editar cadastro</a>' + (av ? '<a href="#/avaliacao/' + esc(f.id) + '" class="pequeno">Refazer avaliação</a>' : '') + '</div></section>';
  }

  // ---------------------------------------------------------------- Cadastro
  function linhaMembro(m) {
    m = m || { nome: '', idade: '', sexo: 'F' };
    return '<tr data-membro><td><label class="sr">Nome</label><input type="text" name="m-nome" value="' + esc(m.nome) + '" required></td>' +
      '<td><label class="sr">Idade</label><input type="number" name="m-idade" min="0" max="120" value="' + esc(m.idade) + '" required></td>' +
      '<td><label class="sr">Sexo</label><select name="m-sexo"><option value="F"' + (m.sexo === 'F' ? ' selected' : '') + '>Feminino</option><option value="M"' + (m.sexo === 'M' ? ' selected' : '') + '>Masculino</option></select></td>' +
      '<td><button type="button" class="btn link" data-acao="remover-membro">Remover</button></td></tr>';
  }
  TELAS.cadastro = function (id) {
    var f = id && id !== 'nova' ? fam(id) : null;
    var v = f || { nome: '', comunidade: 'Ilha de Deus', endereco: '', pescador: { nome: '', caf: false }, membros: [] };
    var comunidades = ['Ilha de Deus', 'Pina', 'Brasília Teimosa', 'Coque', 'Outra'];
    return '<div class="titulo"><h1>' + (f ? 'Editar cadastro' : 'Cadastrar família') + '</h1><p>Etapa 1 de 5 · depois do cadastro vem a avaliação alimentar.</p></div>' +
      '<form class="cartao pad" data-form="cadastro" data-id="' + esc(f ? f.id : '') + '" style="display:flex;flex-direction:column;gap:18px;max-width:900px">' +
      '<div class="grade-form"><label class="campo">Nome da família<input type="text" name="nome" value="' + esc(v.nome) + '" placeholder="Família Souza" required></label>' +
      '<label class="campo">Comunidade<select name="comunidade">' + comunidades.map(function (c) { return '<option' + (c === v.comunidade ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo">Endereço<input type="text" name="endereco" value="' + esc(v.endereco) + '"></label></div>' +
      '<fieldset><legend>Pesca</legend><div class="grade-form"><label class="campo">Quem pesca ou marisca na família<input type="text" name="pescador" value="' + esc(v.pescador && v.pescador.nome) + '" placeholder="Deixe vazio se ninguém pesca"></label>' +
      '<label class="check"><input type="checkbox" name="caf"' + (v.pescador && v.pescador.caf ? ' checked' : '') + '> Tem CAF (pode vender pescado ao PAA)</label></div></fieldset>' +
      '<fieldset><legend>Quem mora na casa</legend><div class="tabela-rolagem"><table><thead><tr><th>Nome</th><th>Idade</th><th>Sexo</th><th></th></tr></thead><tbody id="membros">' +
      (v.membros.length ? v.membros.map(linhaMembro).join('') : linhaMembro()) + '</tbody></table></div>' +
      '<button type="button" class="btn sec peq" style="margin-top:10px" data-acao="adicionar-membro">+ Adicionar pessoa</button></fieldset>' +
      '<p class="pequeno mudo" style="margin:0">Condições de saúde (gestação, anemia, baixo peso) são registradas na avaliação.</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">Salvar cadastro</button><a class="btn sec" href="#/familias' + (f ? '/' + esc(f.id) : '') + '">Cancelar</a></div></form>';
  };

  // ---------------------------------------------------------------- Avaliação
  TELAS.avaliacao = function (id) {
    if (!id) {
      var pend = ordenarPorPrioridade(S.familias.filter(function (f) { return f.etapa === 2 || atraso(f); }));
      return '<div class="titulo"><h1>Avaliação alimentar</h1><p>Famílias esperando avaliação ou reavaliação.</p></div>' +
        '<section class="cartao" style="overflow:hidden">' + (pend.length ? '<div class="tabela-rolagem"><table><thead><tr><th>Família</th><th>Comunidade</th><th>Situação</th><th></th></tr></thead><tbody>' +
        pend.map(function (f) { return '<tr><td><b>' + esc(f.nome) + '</b></td><td>' + esc(f.comunidade) + '</td><td>' + esc(atraso(f) || 'Aguardando primeira avaliação') + '</td><td><a class="btn peq" href="#/avaliacao/' + esc(f.id) + '">Avaliar</a></td></tr>'; }).join('') +
        '</tbody></table></div>' : '<div class="vazio">Nenhuma avaliação pendente.</div>') + '</section>';
    }
    var f = fam(id);
    if (!f) return '<div class="vazio">Família não encontrada.</div>';
    var av = f.avaliacao || { tria: [false, false], consumo: { especie: 'Sururu', pontoId: '', vezesSemana: 0 } };
    function radio(i, txt) {
      return '<fieldset><legend>' + txt + '</legend><label class="check"><input type="radio" name="tria' + i + '" value="sim"' + (av.tria[i] ? ' checked' : '') + ' required> Sim</label> &nbsp; <label class="check"><input type="radio" name="tria' + i + '" value="nao"' + (f.avaliacao && !av.tria[i] ? ' checked' : '') + '> Não</label></fieldset>';
    }
    var especies = ['Sururu', 'Marisco', 'Tainha', 'Outro peixe', 'Não come pescado'];
    var membros = f.membros.map(function (m, i) {
      return '<tr><td><b>' + esc(m.nome) + '</b>, ' + m.idade + '</td>' +
        '<td>' + (m.sexo === 'F' && m.idade >= 10 && m.idade <= 55 ? '<label class="check"><input type="checkbox" name="gestante' + i + '"' + (m.gestante ? ' checked' : '') + '> Gestante</label>' : '<span class="mudo">—</span>') + '</td>' +
        '<td><label class="check"><input type="checkbox" name="anemia' + i + '"' + (m.anemia ? ' checked' : '') + '> Anemia</label></td>' +
        '<td><label class="check"><input type="checkbox" name="baixoPeso' + i + '"' + (m.baixoPeso ? ' checked' : '') + '> Baixo peso</label></td></tr>';
    }).join('');
    return '<div class="titulo"><h1>Avaliação · ' + esc(f.nome) + '</h1><p>Etapa 2 de 5 · ' + esc(f.comunidade) + ' · ' + f.membros.length + ' pessoas</p></div>' +
      '<form class="cartao pad" data-form="avaliacao" data-id="' + esc(f.id) + '" style="display:flex;flex-direction:column;gap:18px;max-width:900px">' +
      '<div><h2 style="font-size:17px">1. Triagem de insegurança alimentar (TRIA)</h2><p class="pequeno mudo" style="margin:4px 0 10px">Duas perguntas da Escala Brasileira de Insegurança Alimentar. Qualquer "sim" indica risco.</p>' +
      radio(0, 'Nos últimos 3 meses, os alimentos acabaram antes que tivessem dinheiro para comprar mais comida?') + '<div style="height:10px"></div>' +
      radio(1, 'Nos últimos 3 meses, comeram apenas alguns alimentos que ainda tinham porque o dinheiro acabou?') + '</div>' +
      '<div><h2 style="font-size:17px">2. Consumo de pescado</h2><p class="pequeno mudo" style="margin:4px 0 10px">De onde vem o pescado que a família come define o risco de contaminação.</p><div class="grade-form">' +
      '<label class="campo">O que mais come<select name="especie">' + especies.map(function (e) { return '<option' + (e === av.consumo.especie ? ' selected' : '') + '>' + e + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo">De onde vem<select name="pontoId"><option value="">Compra na feira / não sabe</option>' + S.pontos.map(function (p) { return '<option value="' + p.id + '"' + (p.id === av.consumo.pontoId ? ' selected' : '') + '>' + esc(p.nome) + ' (' + zonaNome(p.zona) + ')</option>'; }).join('') + '</select></label>' +
      '<label class="campo">Vezes por semana<input type="number" name="vezes" min="0" max="21" value="' + (av.consumo.vezesSemana || 0) + '"></label></div></div>' +
      '<div><h2 style="font-size:17px">3. Saúde de cada pessoa</h2><p class="pequeno mudo" style="margin:4px 0 10px">Marque o que foi informado ou medido na visita (peso, altura, teste rápido de hemoglobina).</p>' +
      '<div class="tabela-rolagem"><table><thead><tr><th>Pessoa</th><th>Gestação</th><th>Anemia</th><th>Baixo peso</th></tr></thead><tbody>' + membros + '</tbody></table></div></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">Salvar avaliação e calcular risco</button><a class="btn sec" href="#/familias/' + esc(f.id) + '">Cancelar</a></div></form>';
  };

  // ---------------------------------------------------------------- Prescrições
  var rascunhos = {}; // ajustes manuais da nutricionista, por família (não salvos até aprovar)
  function kitDe(f) {
    var cfg = S.config;
    if (rascunhos[f.id]) return N.avaliarKit(f, rascunhos[f.id], cfg.cobertura, true);
    return N.montarKit(f, estoquePescado(), cfg.cobertura, cfg.pescadoMinPorPessoa);
  }
  // Decide de quais lotes sai o pescado: primeiro os da própria família, depois os mais antigos
  function alocarPescado(f, itens) {
    var uso = [], saldo = {};
    S.lotes.forEach(function (l) { saldo[l.id] = l.saldoKg; });
    itens.forEach(function (it) {
      var a = N.alimento(it.alimentoId);
      if (a.origem !== 'pescado') return;
      var falta = it.qtd;
      var lotes = S.lotes.filter(function (l) { return l.status === 'aprovado' && l.especie === a.especie && saldo[l.id] > 0; })
        .sort(function (x, y) { return (y.familiaId === f.id) - (x.familiaId === f.id) || (x.data < y.data ? -1 : 1); });
      lotes.forEach(function (l) {
        if (falta <= 0) return;
        var kg = Math.min(falta, saldo[l.id]); saldo[l.id] -= kg; falta -= kg;
        uso.push({ alimentoId: a.id, loteId: l.id, kg: Math.round(kg * 100) / 100 });
      });
      if (falta > 0.001) uso.push({ alimentoId: a.id, loteId: null, kg: falta });
    });
    return uso;
  }
  TELAS.prescricoes = function (id, q) {
    var aba = q.aba || 'aguardando';
    var fila = ordenarPorPrioridade(S.familias.filter(function (f) { return aba === 'ativas' ? f.etapa === 5 : f.etapa === 4; }));
    var f = (id && fam(id)) || fila[0];
    var nAg = S.familias.filter(function (x) { return x.etapa === 4; }).length, nAt = S.familias.filter(function (x) { return x.etapa === 5; }).length;
    var lista = fila.map(function (x) {
      var r = riscoDe(x), at = f && x.id === f.id;
      return '<a href="#/prescricoes/' + esc(x.id) + '?aba=' + aba + '" style="display:flex;flex-direction:column;gap:4px;padding:14px 18px;border-top:1px solid #ECE9DF;text-decoration:none;color:#1C2B22;' + (at ? 'background:#F1F7EC;border-left:4px solid #2F6A3A' : 'border-left:4px solid transparent') + '"' + (at ? ' aria-current="true"' : '') + '><span style="display:flex;justify-content:space-between;gap:8px"><b>' + esc(x.nome) + '</b>' + etqRisco(r.nivel) + '</span><span class="pequeno mudo">' + esc(r.motivos[0] || '') + '</span></a>';
    }).join('');
    var lado = '<section class="cartao" style="flex:1 1 280px;max-width:320px;overflow:hidden"><div style="padding:16px 18px 12px;display:flex;flex-direction:column;gap:10px"><h2 style="font-size:17px">Prescrições</h2><div class="chips">' +
      '<a class="chip' + (aba === 'aguardando' ? ' ativo' : '') + '" href="#/prescricoes?aba=aguardando">Aguardando <span>' + nAg + '</span></a><a class="chip' + (aba === 'ativas' ? ' ativo' : '') + '" href="#/prescricoes?aba=ativas">Ativas <span>' + nAt + '</span></a></div></div>' +
      (lista || '<div class="vazio">Nenhuma prescrição aqui.</div>') + '</section>';

    var detalhe = '';
    if (!f) detalhe = '<section class="cartao vazio col-principal">Quando uma família terminar a avaliação (e os exames, se precisar), a prescrição aparece aqui.</section>';
    else if (f.etapa === 5 && f.kit) detalhe = detalheKitAprovado(f);
    else if (f.etapa !== 4) detalhe = '<section class="cartao pad col-principal"><h2>' + esc(f.nome) + '</h2><p class="mudo">Esta família está na etapa ' + f.etapa + ' (' + ETAPAS[f.etapa] + '). A prescrição só é feita depois da avaliação e dos exames.</p><a class="btn sec" href="#/familias/' + esc(f.id) + '">Ver família</a></section>';
    else detalhe = detalhePrescricao(f);
    return '<div class="titulo"><h1>Prescrições</h1><p>' + nAg + ' aguardando revisão · ' + nAt + ' kits ativos' + (S.perfil !== 'nutricionista' ? ' · <b>aprovar é com a nutricionista</b> (troque o perfil no topo)' : '') + '</p></div><div class="colunas">' + lado + '<div class="col-principal">' + detalhe + '</div></div>';
  };
  function tabelaNutrientes(kit) {
    return N.NUTS.map(function (k, i) {
      var v = kit.cobertura[k];
      return '<div class="barra"><span>' + D.NUTRIENTES[i].nome + '</span><span class="trilho"><span class="preench' + (v < 100 ? ' baixo' : '') + '" style="width:' + Math.min(v, 125) * 0.8 + '%"></span><span class="meta" aria-hidden="true"></span></span><b style="color:' + (v < 100 ? '#6A3C00' : '#1F4A2A') + '">' + v + '%</b></div>';
    }).join('');
  }
  function origemTexto(f, uso, alimentoId) {
    var a = N.alimento(alimentoId);
    if (a.origem !== 'pescado') return '<span class="mudo">' + esc(a.origem) + '</span>';
    return uso.filter(function (u) { return u.alimentoId === alimentoId; }).map(function (u) {
      if (!u.loteId) return '<span style="color:#8C1D18;font-weight:600">Falta ' + num(u.kg) + ' kg em estoque aprovado</span>';
      var l = S.lotes.filter(function (x) { return x.id === u.loteId; })[0], p = ponto(l.pontoId);
      return '<div style="color:#1F4A2A;font-weight:600">' + esc(l.codigo) + ' · ' + esc(p ? p.nome : '') + ' · ' + num(u.kg) + ' kg' + (l.familiaId === f.id ? ' <span class="etq ok">pescado da própria família</span>' : '') + '</div>';
    }).join('');
  }
  function detalhePrescricao(f) {
    var kit = kitDe(f), uso = alocarPescado(f, kit.itens), r = riscoDe(f);
    var teto = S.config.tetoPorPessoa * f.membros.length;
    var podeAprovar = S.perfil === 'nutricionista';
    var itens = kit.itens.map(function (it) {
      var a = N.alimento(it.alimentoId);
      return '<tr' + (a.origem === 'pescado' ? ' style="background:#F7FBF4"' : '') + '><td><b>' + esc(a.nome) + '</b></td><td style="white-space:nowrap"><label class="sr" for="q-' + a.id + '">Quantidade de ' + esc(a.nome) + '</label><input id="q-' + a.id + '" type="number" min="0" step="' + a.passo + '" value="' + it.qtd + '" data-qtd="' + a.id + '" data-id="' + esc(f.id) + '"' + (podeAprovar ? '' : ' disabled') + '> <span class="pequeno mudo">' + a.unidade + '</span></td><td class="pequeno">' + esc(a.motivo) + '</td><td class="pequeno">' + origemTexto(f, uso, a.id) + '</td><td class="pequeno">' + reais(a.preco * it.qtd) + '</td></tr>';
    }).join('');
    var fora = D.ALIMENTOS.filter(function (a) { return !kit.itens.some(function (i) { return i.alimentoId === a.id; }); });
    var exposicao = f.avaliacao && f.avaliacao.consumo && ponto(f.avaliacao.consumo.pontoId);
    var cartoes = '';
    if (exposicao && exposicao.zona !== 'seguro') cartoes += '<div class="alerta risco"><strong>Exposição: trocar fonte de proteína</strong>Come ' + esc(f.avaliacao.consumo.especie.toLowerCase()) + ' de ' + esc(exposicao.nome) + ' (' + zonaNome(exposicao.zona).toLowerCase() + '). O kit só usa pescado de lotes aprovados.</div>';
    var anem = f.membros.filter(function (m) { return m.anemia || m.baixoPeso; });
    if (anem.length) cartoes += '<div class="caixa-cinza pequeno"><strong style="display:block;font-size:14px">Reforço de ferro e energia</strong>' + esc(anem.map(function (m) { return m.nome + (m.anemia ? ': anemia' : ': baixo peso'); }).join(' · ')) + '</div>';
    var peq = f.membros.filter(function (m) { return m.idade < 5 || m.gestante; });
    if (peq.length) cartoes += '<div class="caixa-cinza pequeno"><strong style="display:block;font-size:14px">Prioridade</strong>' + esc(peq.map(function (m) { return m.nome + (m.gestante ? ' (gestante)' : ' (' + m.idade + ' anos)'); }).join(' · ')) + '</div>';
    return '<section class="cartao pad" style="display:flex;flex-direction:column;gap:18px">' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px"><div><h2 style="font-size:22px;color:#1E4D35">' + esc(f.nome) + '</h2><p class="pequeno mudo" style="margin:4px 0 0">' + esc(f.comunidade) + ' · ' + f.membros.length + ' pessoas · avaliação de ' + fmtData(f.avaliacao && f.avaliacao.data) + ' · risco ' + r.nivel.toLowerCase() + '</p></div><span class="etq Médio">Aguardando revisão</span></div>' +
      (cartoes ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">' + cartoes + '</div>' : '') +
      (!kit.viavel ? '<div class="aviso">Com os limites atuais não dá para cobrir 100% de todos os nutrientes. Ajuste as quantidades ou a meta em Configurações.</div>' : '') +
      '<div><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px"><span class="rotulo">Kit sugerido para o mês</span><span class="pequeno mudo">' + (rascunhos[f.id] ? 'Ajustado manualmente · <button class="btn link" data-acao="recalcular" data-id="' + esc(f.id) + '">voltar ao cálculo automático</button>' : 'Combinação de menor custo que atende às necessidades (programação linear)') + '</span></div>' +
      '<div class="tabela-rolagem" style="border:1px solid #ECE9DF;border-radius:12px"><table style="min-width:700px"><thead><tr><th>Alimento</th><th>Quantidade</th><th>Por quê</th><th>Origem</th><th>Valor</th></tr></thead><tbody>' + itens + '</tbody></table></div>' +
      (podeAprovar && fora.length ? '<div style="display:flex;gap:8px;margin-top:10px;max-width:420px"><label for="add-alimento" class="sr">Adicionar alimento</label><select id="add-alimento">' + fora.map(function (a) { return '<option value="' + a.id + '">' + esc(a.nome) + '</option>'; }).join('') + '</select><button class="btn sec peq" data-acao="add-alimento" data-id="' + esc(f.id) + '">Adicionar</button></div>' : '') + '</div>' +
      '<div class="colunas"><div style="flex:2 1 320px;display:flex;flex-direction:column;gap:10px"><span class="rotulo">Quanto o kit cobre da meta da família</span>' + tabelaNutrientes(kit) +
      '<span class="pequeno mudo">A linha marca 100% da meta. Meta do kit = ' + Math.round(S.config.cobertura * 100) + '% da necessidade mensal (o kit complementa a alimentação da casa).</span></div>' +
      '<div class="caixa-cinza" style="flex:1 1 200px;background:#F1F7EC;display:flex;flex-direction:column;gap:6px"><span class="rotulo">Custo do kit</span><strong style="font-size:28px;color:#1E4D35">' + reais(kit.custo) + '</strong><span class="pequeno">' + (kit.custo <= teto ? reais(teto - kit.custo) + ' abaixo do teto da família (' + reais(teto) + ')' : '<b style="color:#8C1D18">' + reais(kit.custo - teto) + ' acima do teto (' + reais(teto) + ')</b>') + '</span><span class="pequeno">' + reais(kit.custoPescado) + ' em pescado da comunidade</span></div></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;border-top:1px solid #ECE9DF;padding-top:16px">' +
      '<button class="btn" data-acao="aprovar-kit" data-id="' + esc(f.id) + '"' + (podeAprovar ? '' : ' disabled title="Somente a nutricionista aprova"') + '>Aprovar e enviar para montagem</button>' +
      '<button class="btn link" data-acao="nova-avaliacao" data-id="' + esc(f.id) + '">Pedir nova avaliação</button>' +
      '<span class="pequeno mudo" style="margin-left:auto">Responsável: ' + esc(S.config.nutricionista || '[Nome · CRN] — preencha em Configurações') + '</span></div></section>';
  }
  function detalheKitAprovado(f) {
    var uso = f.kit.lotes || [];
    var itens = f.kit.itens.map(function (it) {
      var a = N.alimento(it.alimentoId);
      return '<tr><td><b>' + esc(a.nome) + '</b></td><td>' + num(it.qtd) + ' ' + a.unidade + '</td><td class="pequeno">' + origemTexto(f, uso, a.id) + '</td></tr>';
    }).join('');
    return '<section class="cartao pad" style="display:flex;flex-direction:column;gap:16px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><h2 style="font-size:22px;color:#1E4D35">' + esc(f.nome) + '</h2><p class="pequeno mudo" style="margin:4px 0 0">Aprovado em ' + fmtData(f.kit.aprovadoEm) + ' · ' + reais(f.kit.custo) + '</p></div><span style="align-self:flex-start" class="etq ' + (f.kit.entregue ? 'ok' : 'Médio') + '">' + (f.kit.entregue ? 'Entregue em ' + fmtData(f.kit.dataEntrega) : 'Aguardando entrega') + '</span></div>' +
      '<div class="tabela-rolagem"><table><thead><tr><th>Alimento</th><th>Quantidade</th><th>Origem</th></tr></thead><tbody>' + itens + '</tbody></table></div>' +
      (!f.kit.entregue ? '<a class="btn" href="#/kits" style="align-self:flex-start">Ir para entregas</a>' : '') + '</section>';
  }

  // ---------------------------------------------------------------- Kits
  TELAS.kits = function () {
    var lista = S.familias.filter(function (f) { return f.kit; }).sort(function (a, b) { return (a.kit.entregue - b.kit.entregue) || (a.kit.aprovadoEm < b.kit.aprovadoEm ? -1 : 1); });
    var pend = lista.filter(function (f) { return !f.kit.entregue; }).length;
    var linhas = lista.map(function (f) {
      return '<tr><td><b>' + esc(f.nome) + '</b><div class="pequeno mudo">' + esc(f.comunidade) + ' · ' + f.membros.length + ' pessoas</div></td><td>' +
        '<details><summary>' + f.kit.itens.length + ' itens</summary><ul class="pequeno" style="margin:6px 0 0;padding-left:18px">' + f.kit.itens.map(function (it) { var a = N.alimento(it.alimentoId); return '<li>' + esc(a.nome) + ': ' + num(it.qtd) + ' ' + a.unidade + '</li>'; }).join('') + '</ul></details></td>' +
        '<td>' + reais(f.kit.custo) + '</td><td>' + fmtData(f.kit.aprovadoEm) + '</td>' +
        '<td>' + (f.kit.entregue ? '<span class="etq ok">Entregue ' + fmtData(f.kit.dataEntrega) + '</span>' : '<button class="btn peq" data-acao="entregar" data-id="' + esc(f.id) + '">Confirmar entrega</button>') + '</td></tr>';
    }).join('');
    return '<div class="linha-titulo"><div class="titulo"><h1>Kits mensais</h1><p>' + pend + ' aguardando entrega · ' + (lista.length - pend) + ' entregues</p></div><button class="btn sec" data-acao="imprimir">Imprimir lista de montagem</button></div>' +
      '<section class="cartao" style="overflow:hidden">' + (lista.length ? '<div class="tabela-rolagem"><table style="min-width:640px"><thead><tr><th>Família</th><th>Itens</th><th>Valor</th><th>Aprovado</th><th>Entrega</th></tr></thead><tbody>' + linhas + '</tbody></table></div>' : '<div class="vazio">Nenhum kit aprovado ainda.</div>') +
      '<p class="pequeno mudo" style="margin:0;padding:14px 18px">Ao confirmar a entrega, a reavaliação da família é marcada para daqui a 90 dias.</p></section>';
  };

  // ---------------------------------------------------------------- Lotes
  TELAS.lotes = function () {
    var lotes = S.lotes.slice().sort(function (a, b) { return a.data < b.data ? 1 : -1; });
    var linhas = lotes.map(function (l) {
      var p = ponto(l.pontoId);
      var acoes = l.status === 'analise' ? '<button class="btn peq" data-acao="aprovar-lote" data-id="' + l.id + '">Aprovar</button> <button class="btn perigo peq" data-acao="reprovar-lote" data-id="' + l.id + '">Reprovar</button>'
        : l.status === 'aprovado' ? '<button class="btn sec peq" data-acao="qr" data-id="' + l.id + '">QR code</button>' : '<span class="pequeno mudo">' + esc(l.motivo || '') + '</span>';
      return '<tr><td style="white-space:nowrap"><b>' + esc(l.codigo) + '</b><div class="pequeno mudo">' + fmtData(l.data) + '</div></td><td>' + esc(l.especie) + '</td><td style="white-space:nowrap">' + num(l.pesoKg) + ' kg' + (l.status === 'aprovado' ? '<div class="pequeno mudo">saldo ' + num(l.saldoKg) + ' kg</div>' : '') + '</td>' +
        '<td>' + esc(p ? p.nome : '') + '<div><span class="etq ' + (p ? p.zona : '') + '">' + (p ? zonaNome(p.zona) : '') + '</span></div></td><td>' + esc(l.pescador) + '</td>' +
        '<td><span class="etq ' + l.status + '">' + statusLote(l.status) + '</span>' + (l.valorPago ? '<div class="pequeno mudo">' + reais(l.valorPago) + ' pagos</div>' : '') + '</td><td style="white-space:nowrap">' + acoes + '</td></tr>';
    }).join('');
    var porFamilia = {};
    S.lotes.forEach(function (l) { if (l.valorPago && l.data.slice(0, 4) === hoje().slice(0, 4)) porFamilia[l.pescador] = (porFamilia[l.pescador] || 0) + l.valorPago; });
    var paa = Object.keys(porFamilia).map(function (n) {
      var v = porFamilia[n];
      return '<div class="barra" style="grid-template-columns:120px minmax(0,1fr) 90px" title="' + Math.round(v / D.LIMITE_PAA_ANUAL * 100) + '% do limite anual"><span>' + esc(n) + '</span><span class="trilho"><span class="preench" style="width:' + Math.min(100, v / D.LIMITE_PAA_ANUAL * 100) + '%"></span></span><b>' + reais(v) + '</b></div>';
    }).join('');
    var est = estoquePescado();
    return '<div class="linha-titulo"><div class="titulo"><h1>Lotes de pescado</h1><p>O pescado comprado da comunidade só entra nos kits depois de aprovado.</p></div><button class="btn" data-acao="receber-pescado">+ Receber pescado</button></div>' +
      '<div class="colunas"><section class="cartao col-principal" style="gap:0;overflow:hidden"><div class="tabela-rolagem"><table style="min-width:760px"><thead><tr><th>Lote</th><th>Espécie</th><th>Peso</th><th>Ponto de captura</th><th>Pescador(a)</th><th>Situação</th><th></th></tr></thead><tbody>' + linhas + '</tbody></table></div></section>' +
      '<aside class="col-lateral"><section class="cartao pad" style="display:flex;flex-direction:column;gap:10px"><h2 style="font-size:17px">Estoque aprovado</h2>' +
      (Object.keys(est).length ? Object.keys(est).map(function (k) { return '<div style="display:flex;justify-content:space-between"><span>' + esc(k) + '</span><b>' + num(est[k]) + ' kg</b></div>'; }).join('') : '<p class="mudo" style="margin:0">Sem estoque aprovado.</p>') + '</section>' +
      '<section class="cartao pad" style="display:flex;flex-direction:column;gap:10px"><h2 style="font-size:17px">PAA no ano, por pescador(a)</h2><p class="pequeno mudo" style="margin:0">Limite: ' + reais(D.LIMITE_PAA_ANUAL) + ' por família/ano. Zona segura recebe +' + Math.round(D.BONUS_ZONA_SEGURA * 100) + '% no preço.</p>' + (paa || '<p class="mudo" style="margin:0">Nenhum pagamento ainda.</p>') + '</section>' +
      '<section class="cartao pad pequeno mudo">Regras: lote de ponto em <b>zona de risco</b> é reprovado na hora. Os demais ficam em análise até o laboratório ou a inspeção sanitária registrar o resultado. Lote reprovado marca o ponto como zona de risco no mapa.</section></aside></div>';
  };

  function dialogoReceber() {
    var pescadores = S.familias.filter(function (f) { return f.pescador && f.pescador.nome; });
    var dlg = document.getElementById('dialogo');
    dlg.innerHTML = '<form data-form="receber" style="display:flex;flex-direction:column;gap:14px"><h2 style="font-size:20px">Receber pescado</h2>' +
      '<label class="campo">Pescador(a)<select name="familiaId" required>' + pescadores.map(function (f) { return '<option value="' + f.id + '">' + esc(f.pescador.nome) + ' · ' + esc(f.nome) + (f.pescador.caf ? '' : ' (sem CAF)') + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo">Espécie<select name="especie"><option>Sururu</option><option>Marisco</option><option>Tainha</option></select></label>' +
      '<label class="campo">Peso (kg)<input type="number" name="peso" min="0.5" step="0.5" required></label>' +
      '<label class="campo">Ponto de captura<select name="pontoId" required>' + S.pontos.map(function (p) { return '<option value="' + p.id + '">' + esc(p.nome) + ' (' + zonaNome(p.zona) + ')</option>'; }).join('') + '</select></label>' +
      '<div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" type="submit">Registrar lote</button></div></form>';
    dlg.showModal();
  }

  // ---------------------------------------------------------------- Mapa
  TELAS.mapa = function (id) {
    var lista = S.pontos.map(function (p) {
      var nl = S.lotes.filter(function (l) { return l.pontoId === p.id; }).length;
      var nf = S.familias.filter(function (f) { return f.avaliacao && f.avaliacao.consumo && f.avaliacao.consumo.pontoId === p.id; }).length;
      return '<tr' + (id === p.id ? ' class="sel"' : '') + ' id="ponto-' + p.id + '"><td><b>' + esc(p.nome) + '</b><div class="pequeno mudo">' + esc(p.obs || '') + '</div></td>' +
        '<td><label class="sr" for="z-' + p.id + '">Situação de ' + esc(p.nome) + '</label><select id="z-' + p.id + '" data-muda="zona" data-id="' + p.id + '" style="min-width:130px">' + ['seguro', 'atencao', 'risco'].map(function (z) { return '<option value="' + z + '"' + (z === p.zona ? ' selected' : '') + '>' + zonaNome(z) + '</option>'; }).join('') + '</select></td>' +
        '<td>' + nl + '</td><td>' + nf + '</td></tr>';
    }).join('');
    return '<div class="titulo"><h1>Mapa de pesca</h1><p>Situação de cada ponto do estuário. Toque num ponto para ver os detalhes.</p></div>' +
      '<div style="display:flex;flex-direction:column;gap:20px"><section class="cartao pad mapa" style="display:flex;flex-direction:column;gap:12px;max-width:1000px">' + mapaSVG(true) + LEGENDA + '<p class="pequeno mudo" style="margin:0">Mapa esquemático para demonstração. Numa versão real, os pontos teriam coordenadas GPS e dados de monitoramento da CPRH e de laboratórios parceiros.</p></section>' +
      '<section class="cartao" style="overflow:hidden;max-width:1000px"><div class="tabela-rolagem"><table style="min-width:560px"><thead><tr><th>Ponto</th><th>Situação</th><th>Lotes recebidos</th><th>Famílias que comem daqui</th></tr></thead><tbody>' + lista + '</tbody></table></div></section></div>';
  };

  // ---------------------------------------------------------------- Indicadores
  TELAS.indicadores = function () {
    var fs = S.familias, n = fs.length || 1;
    var aval = fs.filter(function (f) { return f.avaliacao; });
    var insan = aval.filter(function (f) { return f.avaliacao.tria.some(Boolean); }).length;
    var expostas = aval.filter(function (f) { var p = f.avaliacao.consumo && ponto(f.avaliacao.consumo.pontoId); return p && p.zona === 'risco' && f.avaliacao.consumo.vezesSemana > 0; }).length;
    var anemia = 0, pessoas = 0, criancas = 0;
    fs.forEach(function (f) { f.membros.forEach(function (m) { pessoas++; if (m.anemia) anemia++; if (m.idade < 5) criancas++; }); });
    var kgComprado = {}, pago = 0;
    S.lotes.forEach(function (l) { if (l.status === 'aprovado') { kgComprado[l.especie] = (kgComprado[l.especie] || 0) + l.pesoKg; pago += l.valorPago || 0; } });
    var gasto = fs.reduce(function (s, f) { return s + (f.kit ? f.kit.custo : 0); }, 0);
    function kpi(v, t, s) { return '<div class="cartao kpi"><span class="mudo">' + t + '</span><strong>' + v + '</strong><span class="pequeno mudo">' + s + '</span></div>'; }
    return '<div class="titulo"><h1>Indicadores</h1><p>Calculados com os dados deste aparelho. Servem para a Secretaria de Saúde acompanhar o programa.</p></div>' +
      '<div class="grade-kpi">' +
      kpi(Math.round(insan / (aval.length || 1) * 100) + '%', 'Insegurança alimentar', insan + ' de ' + aval.length + ' famílias avaliadas (TRIA)') +
      kpi(expostas, 'Famílias expostas', 'comem pescado de zona de risco') +
      kpi(anemia, 'Pessoas com anemia', 'de ' + pessoas + ' acompanhadas · ' + criancas + ' crianças menores de 5') +
      kpi(fs.filter(function (f) { return f.kit && f.kit.entregue; }).length, 'Kits entregues', reais(gasto) + ' em kits aprovados') +
      kpi(reais(pago), 'Renda para pescadores', 'pagos via PAA por lotes aprovados') +
      kpi(Object.keys(kgComprado).reduce(function (s, k) { return s + kgComprado[k]; }, 0) + ' kg', 'Pescado comprado', Object.keys(kgComprado).map(function (k) { return k + ' ' + num(kgComprado[k]) + ' kg'; }).join(' · ') || '—') +
      '</div>' +
      '<section class="cartao pad" style="display:flex;flex-direction:column;gap:10px;max-width:720px"><h2 style="font-size:17px">Famílias por etapa</h2>' +
      [1, 2, 3, 4, 5].map(function (i) { var c = fs.filter(function (f) { return f.etapa === i; }).length; return '<div class="barra"><span>' + ETAPAS[i] + '</span><span class="trilho"><span class="preench" style="width:' + Math.round(c / n * 100) + '%"></span></span><b>' + c + '</b></div>'; }).join('') + '</section>' +
      '<p class="pequeno mudo">Para avaliar o impacto, reavalie as famílias a cada 3 meses e compare insegurança alimentar, anemia e peso das crianças antes e depois.</p>';
  };

  // ---------------------------------------------------------------- Configurações
  TELAS.config = function () {
    var c = S.config;
    return '<div class="titulo"><h1>Configurações</h1><p>Parâmetros do cálculo dos kits e cópia dos dados.</p></div>' +
      '<form class="cartao pad" data-form="config" style="display:flex;flex-direction:column;gap:16px;max-width:760px"><div class="grade-form">' +
      '<label class="campo">Meta do kit (% da necessidade mensal)<input type="number" name="cobertura" min="10" max="100" step="5" value="' + Math.round(c.cobertura * 100) + '"><small>O kit complementa a alimentação da casa.</small></label>' +
      '<label class="campo">Teto de custo por pessoa (R$/mês)<input type="number" name="teto" min="10" step="5" value="' + c.tetoPorPessoa + '"></label>' +
      '<label class="campo">Pescado mínimo por pessoa (kg/mês)<input type="number" name="pescado" min="0" max="0.8" step="0.1" value="' + c.pescadoMinPorPessoa + '"><small>Garante a compra da comunidade quando há estoque aprovado.</small></label>' +
      '<label class="campo">Nutricionista responsável<input type="text" name="nutricionista" value="' + esc(c.nutricionista || '') + '" placeholder="Nome · CRN"></label></div>' +
      '<div><button class="btn" type="submit">Salvar configurações</button></div></form>' +
      '<section class="cartao pad" style="display:flex;flex-direction:column;gap:12px;max-width:760px"><h2 style="font-size:17px">Dados</h2><p class="pequeno mudo" style="margin:0">Os dados ficam só neste navegador. Exporte para fazer cópia ou levar para outro aparelho.</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px"><button class="btn sec" data-acao="exportar">Exportar dados (.json)</button><label class="btn sec" for="importar">Importar dados</label><input type="file" id="importar" accept="application/json" class="sr" data-muda="importar"><button class="btn perigo" data-acao="restaurar">Restaurar dados de exemplo</button></div></section>';
  };

  // ================================================================ AÇÕES
  var ACOES = {
    'adicionar-membro': function () { document.getElementById('membros').insertAdjacentHTML('beforeend', linhaMembro()); },
    'remover-membro': function (el) { var tb = document.getElementById('membros'); if (tb.children.length > 1) el.closest('tr').remove(); else toast('A família precisa de pelo menos uma pessoa.'); },
    'receber-pescado': dialogoReceber,
    'fechar': function () { document.getElementById('dialogo').close(); },
    'ver-ponto': function (el) { ir('#/mapa/' + el.getAttribute('data-id')); },
    'imprimir': function () { window.print(); },
    'recalcular': function (el) { delete rascunhos[el.getAttribute('data-id')]; render(); },
    'add-alimento': function (el) {
      var f = fam(el.getAttribute('data-id')), id = document.getElementById('add-alimento').value, a = N.alimento(id);
      var itens = kitDe(f).itens.slice(); itens.push({ alimentoId: id, qtd: a.passo }); rascunhos[f.id] = itens; render();
    },
    'nova-avaliacao': function (el) {
      var f = fam(el.getAttribute('data-id')); f.etapa = 2; delete rascunhos[f.id]; salvar(); toast('Família devolvida para avaliação.'); ir('#/familias/' + f.id);
    },
    'aprovar-kit': function (el) {
      var f = fam(el.getAttribute('data-id')), kit = kitDe(f);
      if (!kit.itens.length) { toast('O kit está vazio.'); return; }
      var uso = alocarPescado(f, kit.itens);
      if (uso.some(function (u) { return !u.loteId; })) { toast('Falta pescado aprovado em estoque. Ajuste as quantidades.'); return; }
      uso.forEach(function (u) { var l = S.lotes.filter(function (x) { return x.id === u.loteId; })[0]; l.saldoKg = Math.round((l.saldoKg - u.kg) * 100) / 100; });
      f.kit = { itens: kit.itens, custo: kit.custo, aprovadoEm: hoje(), entregue: false, lotes: uso, cobertura: kit.cobertura };
      f.etapa = 5; delete rascunhos[f.id]; salvar();
      toast('Kit aprovado: ' + reais(kit.custo) + '. Enviado para montagem.');
      ir('#/prescricoes/' + f.id + '?aba=ativas');
    },
    'entregar': function (el) {
      var f = fam(el.getAttribute('data-id'));
      f.kit.entregue = true; f.kit.dataEntrega = hoje(); f.ultimaVisita = hoje(); f.proximaReavaliacao = somaDias(hoje(), 90);
      salvar(); toast('Entrega confirmada. Reavaliação em ' + fmtData(f.proximaReavaliacao) + '.'); render();
    },
    'aprovar-lote': function (el) {
      var l = S.lotes.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0], p = ponto(l.pontoId);
      l.status = 'aprovado'; l.saldoKg = l.pesoKg;
      l.valorPago = Math.round(l.pesoKg * D.PRECO_PAA[l.especie] * (p && p.zona === 'seguro' ? 1 + D.BONUS_ZONA_SEGURA : 1) * 100) / 100;
      salvar(); toast(l.codigo + ' aprovado. ' + reais(l.valorPago) + ' para ' + l.pescador + '.'); render();
    },
    'reprovar-lote': function (el) {
      var l = S.lotes.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0], p = ponto(l.pontoId);
      if (!confirm('Reprovar o ' + l.codigo + '? O ponto ' + (p ? p.nome : '') + ' será marcado como zona de risco.')) return;
      l.status = 'reprovado'; l.saldoKg = 0; l.motivo = 'Reprovado na análise';
      if (p) { p.zona = 'risco'; p.obs = l.codigo + ' reprovado em ' + fmtData(hoje()) + '.'; }
      salvar(); toast(l.codigo + ' reprovado. Ponto marcado como zona de risco.'); render();
    },
    'qr': function (el) {
      var l = S.lotes.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0], p = ponto(l.pontoId);
      var texto = 'Ciclo da Maré | ' + l.codigo + ' | ' + l.especie + ' ' + l.pesoKg + ' kg | ' + (p ? p.nome : '') + ' | ' + l.pescador + ' | capturado ' + l.data + ' | ' + statusLote(l.status);
      var dlg = document.getElementById('dialogo');
      dlg.innerHTML = '<div style="display:flex;flex-direction:column;gap:12px"><h2 style="font-size:20px">' + esc(l.codigo) + '</h2><div class="qr" id="qr-area"></div><p class="pequeno" style="margin:0">' + esc(texto) + '</p><p class="pequeno mudo" style="margin:0">Cole este código na embalagem. Quem recebe o kit escaneia e vê a origem.</p><button class="btn" data-acao="fechar">Fechar</button></div>';
      dlg.showModal();
      if (window.qrcode) {
        if (window.qrcode.stringToBytesFuncs && window.qrcode.stringToBytesFuncs['UTF-8']) window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
        var qr = window.qrcode(0, 'M');
        qr.addData(texto); qr.make();
        document.getElementById('qr-area').innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: false });
        var svg = document.querySelector('#qr-area svg'); if (svg) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR code do ' + l.codigo); }
      } else document.getElementById('qr-area').textContent = 'Não foi possível gerar o QR code.';
    },
    'exportar': function () {
      var b = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'ciclo-da-mare-dados-' + hoje() + '.json'; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    },
    'restaurar': function () {
      if (!confirm('Apagar os dados deste aparelho e voltar aos dados de exemplo?')) return;
      var perfil = S.perfil; S = D.exemplo(); S.perfil = perfil; rascunhos = {}; salvar(); toast('Dados de exemplo restaurados.'); ir('#/inicio');
    }
  };

  var FORMS = {
    cadastro: function (form) {
      var id = form.getAttribute('data-id'), f = id ? fam(id) : null, e = form.elements;
      var membros = [];
      form.querySelectorAll('tr[data-membro]').forEach(function (tr, i) {
        var nome = tr.querySelector('[name=m-nome]').value.trim(); if (!nome) return;
        var antigo = f && f.membros[i] && f.membros[i].nome === nome ? f.membros[i] : {};
        membros.push({ nome: nome, idade: Number(tr.querySelector('[name=m-idade]').value) || 0, sexo: tr.querySelector('[name=m-sexo]').value,
          gestante: !!antigo.gestante, anemia: !!antigo.anemia, baixoPeso: !!antigo.baixoPeso });
      });
      if (!f) {
        var novoId = slug(e.nome.value), n = 2; while (fam(novoId)) novoId = slug(e.nome.value) + '-' + n++;
        f = { id: novoId, etapa: 1, avaliacao: null }; S.familias.push(f);
      }
      f.nome = e.nome.value.trim(); f.comunidade = e.comunidade.value; f.endereco = e.endereco.value.trim();
      f.pescador = { nome: e.pescador.value.trim(), caf: e.caf.checked }; f.membros = membros; f.ultimaVisita = hoje();
      if (f.etapa === 1 && membros.length) f.etapa = 2;
      salvar(); toast('Cadastro salvo.' + (f.etapa === 2 && !f.avaliacao ? ' Próximo passo: avaliação.' : ''));
      ir(f.etapa === 2 && !f.avaliacao ? '#/avaliacao/' + f.id : '#/familias/' + f.id);
    },
    avaliacao: function (form) {
      var f = fam(form.getAttribute('data-id')), e = form.elements;
      f.membros.forEach(function (m, i) {
        m.gestante = !!(e['gestante' + i] && e['gestante' + i].checked);
        m.anemia = e['anemia' + i].checked; m.baixoPeso = e['baixoPeso' + i].checked;
      });
      var especie = e.especie.value, nao = especie === 'Não come pescado';
      f.avaliacao = { data: hoje(), tria: [e.tria0.value === 'sim', e.tria1.value === 'sim'],
        consumo: { especie: especie, pontoId: nao ? '' : e.pontoId.value, vezesSemana: nao ? 0 : Number(e.vezes.value) || 0 } };
      f.ultimaVisita = hoje();
      var r = riscoDe(f);
      var precisaExame = r.nivel === 'Alto' || f.membros.some(function (m) { return m.anemia || m.gestante; });
      if (f.kit && f.kit.entregue) { f.kit = null; f.proximaReavaliacao = null; } // reavaliação: novo ciclo
      f.etapa = precisaExame ? 3 : 4; delete rascunhos[f.id];
      salvar(); toast('Risco ' + r.nivel.toLowerCase() + '. ' + (precisaExame ? 'Próximo passo: exames.' : 'Enviada para prescrição.'));
      ir('#/familias/' + f.id);
    },
    exames: function (form) {
      var f = fam(form.getAttribute('data-id'));
      f.exames = { data: form.elements.data.value, obs: form.elements.obs.value.trim() }; f.etapa = 4; f.ultimaVisita = hoje();
      salvar(); toast('Exames registrados. Família enviada para prescrição.'); render();
    },
    receber: function (form) {
      var e = form.elements, f = fam(e.familiaId.value), p = ponto(e.pontoId.value), peso = Number(e.peso.value);
      var l = { id: 'l' + S.seqLote, codigo: 'Lote ' + S.seqLote, especie: e.especie.value, pesoKg: peso, saldoKg: 0, pontoId: p.id,
        pescador: f.pescador.nome, familiaId: f.id, data: hoje(), status: 'analise' };
      S.seqLote++;
      if (p.zona === 'risco') { l.status = 'reprovado'; l.motivo = 'Ponto em zona de risco: não entra nos kits'; }
      S.lotes.push(l); salvar(); document.getElementById('dialogo').close();
      toast(l.status === 'reprovado' ? l.codigo + ' recusado: ' + p.nome + ' está em zona de risco.' : l.codigo + ' registrado. Aguardando análise.');
      ir('#/lotes');
    },
    config: function (form) {
      var e = form.elements;
      S.config.cobertura = Math.min(1, Math.max(0.1, Number(e.cobertura.value) / 100));
      S.config.tetoPorPessoa = Number(e.teto.value) || S.config.tetoPorPessoa;
      S.config.pescadoMinPorPessoa = Math.max(0, Number(e.pescado.value) || 0);
      S.config.nutricionista = e.nutricionista.value.trim();
      rascunhos = {}; salvar(); toast('Configurações salvas.');
    }
  };

  var MUDANCAS = {
    'filtro-risco': function (el) {
      var q = parseHash().q; q.risco = el.value;
      var p = []; for (var k in q) if (q[k]) p.push(k + '=' + encodeURIComponent(q[k]));
      ir('#/familias' + (p.length ? '?' + p.join('&') : ''));
    },
    'zona': function (el) { var p = ponto(el.getAttribute('data-id')); p.zona = el.value; salvar(); toast(p.nome + ': ' + zonaNome(p.zona) + '.'); render(); },
    'importar': function (el) {
      var arq = el.files[0]; if (!arq) return;
      var r = new FileReader();
      r.onload = function () {
        try { var d = JSON.parse(r.result); if (d.versao !== 1 || !d.familias) throw new Error(); S = d; rascunhos = {}; salvar(); toast('Dados importados.'); ir('#/inicio'); }
        catch (x) { toast('Arquivo inválido.'); }
      };
      r.readAsText(arq);
    }
  };

  // ================================================================ NAVEGAÇÃO
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '') || 'inicio', q = {};
    var partes = h.split('?'), cam = partes[0].split('/');
    (partes[1] || '').split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1)); });
    return { tela: cam[0], id: cam[1] ? decodeURIComponent(cam[1]) : '', q: q };
  }
  function render() {
    var r = parseHash();
    if (!TELAS[r.tela]) r.tela = 'inicio';
    desenharMenu(r.tela);
    tela.innerHTML = TELAS[r.tela](r.id, r.q);
    var nomes = { inicio: 'Início', familias: 'Famílias', cadastro: 'Cadastro', avaliacao: 'Avaliação', prescricoes: 'Prescrições', kits: 'Kits mensais', lotes: 'Lotes de pescado', mapa: 'Mapa de pesca', indicadores: 'Indicadores', config: 'Configurações' };
    document.title = nomes[r.tela] + ' · Ciclo da Maré';
    if (r.tela === 'mapa' && r.id) { var el = document.getElementById('ponto-' + r.id); if (el) el.scrollIntoView({ block: 'center' }); }
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-acao]');
    if (el && ACOES[el.getAttribute('data-acao')]) { ev.preventDefault(); ACOES[el.getAttribute('data-acao')](el); }
  });
  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (form.id === 'form-busca') { ev.preventDefault(); var t = document.getElementById('busca').value.trim(); ir('#/familias' + (t ? '?busca=' + encodeURIComponent(t) : '')); return; }
    var nome = form.getAttribute('data-form');
    if (FORMS[nome]) { ev.preventDefault(); FORMS[nome](form); }
  });
  document.addEventListener('change', function (ev) {
    var el = ev.target;
    if (el.hasAttribute('data-qtd')) {
      var f = fam(el.getAttribute('data-id')), id = el.getAttribute('data-qtd'), v = Math.max(0, Number(el.value) || 0);
      var itens = kitDe(f).itens.map(function (i) { return { alimentoId: i.alimentoId, qtd: i.alimentoId === id ? v : i.qtd }; }).filter(function (i) { return i.qtd > 0; });
      rascunhos[f.id] = itens; render(); return;
    }
    var m = el.getAttribute('data-muda'); if (m && MUDANCAS[m]) MUDANCAS[m](el);
  });
  document.getElementById('perfil').addEventListener('change', function (ev) {
    S.perfil = ev.target.value; salvar(); atualizarPerfil(); render();
  });
  function atualizarPerfil() {
    document.getElementById('perfil').value = S.perfil || 'agente';
    document.getElementById('avatar').textContent = { agente: 'A', nutricionista: 'N', gestor: 'G' }[S.perfil || 'agente'];
  }
  window.addEventListener('hashchange', function () { render(); tela.focus({ preventScroll: true }); window.scrollTo(0, 0); });

  carregar();
  if (!S.perfil) S.perfil = 'agente';
  atualizarPerfil();
  render();
})();

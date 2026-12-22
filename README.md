# Ciclo da Maré — MVP

Sistema de saúde e segurança alimentar para famílias pesqueiras do entorno dos manguezais do Recife.
O sistema avalia a alimentação e o risco de cada família, monta um kit alimentar sob medida pelo menor custo
e compra o pescado da própria comunidade, só de lotes com origem verificada.

> Protótipo para hackathon. Os nomes, famílias, lotes e valores são **dados de exemplo**.
> Os valores nutricionais são aproximados (base Tabela TACO/Unicamp) e precisam de revisão de nutricionista
> antes de qualquer uso real.

## Como abrir

**Jeito mais fácil:** dê dois cliques em `index.html`. Abre no navegador (Chrome, Edge ou Firefox).
Não precisa instalar nada nem ter internet.

**Como servidor local** (opcional, por exemplo para abrir no celular na mesma rede Wi-Fi):

```bash
cd ciclo-da-mare-mvp
python -m http.server 8000
# abra http://localhost:8000
```

Os dados ficam salvos **no próprio navegador** (localStorage). Para voltar ao início, vá em
**Configurações › Restaurar dados de exemplo**. Para levar os dados para outro aparelho, use
**Exportar dados** e **Importar dados**.

## Roteiro para a apresentação (5 minutos)

1. **Início** — mostre as famílias em cada etapa, os alertas (ponto de pesca em zona de risco) e as próximas ações.
2. **+ Nova família** — cadastre uma família com uma criança pequena. O sistema leva direto para a avaliação.
3. **Avaliação** — responda a triagem (TRIA), diga que a família come sururu do **Pina Sul** e marque anemia em alguém.
   O sistema calcula **risco alto** e manda para **exames**.
4. Na ficha da família, **registre os exames**. A família vai para **prescrição**.
5. No topo, troque o perfil para **Nutricionista** e abra **Prescrições**. O kit aparece montado:
   o sururu contaminado foi trocado por pescado de **lote aprovado**, com cobertura de cada nutriente e custo.
   Mude uma quantidade e veja a cobertura recalcular. Clique em **Aprovar**.
6. **Kits mensais** — confirme a entrega. A reavaliação é marcada para 90 dias.
7. **Lotes de pescado** — receba pescado de um ponto **seguro** (fica em análise) e de um ponto de **risco**
   (é recusado na hora). Aprove o lote seguro: o pagamento PAA aparece, com bônus por zona segura. Clique em **QR code**.
8. **Mapa** e **Indicadores** — mostre a visão para a Secretaria de Saúde.

## Como funciona por dentro

### Etapas de cada família

| Etapa | O que acontece | Quem faz |
|---|---|---|
| 1. Cadastro | Dados da família e de quem mora na casa | Agente de saúde |
| 2. Avaliação | Triagem TRIA, consumo de pescado (espécie, ponto, frequência), condições de saúde | Agente de saúde |
| 3. Exames | Só quando o risco é alto, ou há anemia ou gestante | UBS |
| 4. Prescrição | O sistema sugere o kit; a nutricionista ajusta e aprova | Nutricionista |
| 5. Kit mensal | Montagem e entrega; reavaliação em 90 dias | Agente / UBS |

### Pontuação de risco (`js/nutricao.js` › `risco`)

Regra de exemplo, fácil de ajustar:

| Fator | Pontos |
|---|---|
| Come pescado de ponto em **zona de risco** | 2 por vez na semana (máx. 10) |
| Come pescado de ponto em **atenção** | 1 por vez na semana |
| TRIA: 2 respostas "sim" / 1 resposta "sim" | 3 / 2 |
| Cada criança menor de 5 anos, gestante, pessoa com anemia ou baixo peso | 2 |

**Alto** a partir de 8 pontos, **Médio** de 4 a 7, **Baixo** abaixo de 4.

### O "problema da dieta" (`js/nutricao.js` › `montarKit`)

O kit é calculado por **programação linear**, resolvida pelo **método simplex**:

```
minimizar   custo = Σ preço(alimento) × quantidade(alimento)
sujeito a   Σ nutriente(alimento) × quantidade(alimento) ≥ meta da família   (para cada nutriente)
            quantidade mínima ≤ quantidade(alimento) ≤ quantidade máxima    (variedade e realismo)
            Σ pescado ≥ mínimo por pessoa, se houver lote aprovado           (compra da comunidade)
            pescado ≤ estoque de lotes aprovados
```

- **Nutrientes:** energia, proteína, ferro, cálcio e vitamina C.
- **Meta da família:** soma das necessidades diárias de cada pessoa (por idade e sexo, com acréscimo para gestante,
  anemia e baixo peso) × 30 dias × a meta do kit (padrão 40%, porque o kit complementa a alimentação da casa).
- **Detalhe técnico:** o código resolve o problema **dual** (maximizar `h·y` sujeito a `Gᵀy ≤ c`), que sempre começa
  viável porque os preços são positivos. As quantidades saem dos custos reduzidos. Usa a regra de Bland para não entrar em ciclo.
- Depois do cálculo, as quantidades são arredondadas para unidades de compra (0,5 kg, 1 dúzia, 1 maço).

### Regras do pescado

- Lote de ponto em **zona de risco** é recusado na hora e nunca entra nos kits.
- Os demais ficam **em análise** até o laboratório ou a inspeção registrar o resultado.
- Lote **reprovado** marca o ponto como zona de risco no mapa.
- Ao aprovar, o pescador recebe pelo **PAA** (preço por kg, +10% se o ponto for zona segura). O sistema mostra o total no ano
  em relação ao limite de R$ 15.000 por família (Decreto 11.802/2023).
- Ao montar o kit, o pescado sai **primeiro dos lotes da própria família** e depois dos mais antigos.
- Cada lote aprovado tem um **QR code** com espécie, peso, ponto, pescador e data.

## Estrutura dos arquivos

```
ciclo-da-mare-mvp/
├── index.html            página única (menu e área das telas)
├── css/estilo.css        visual
├── js/dados.js           alimentos, pontos de pesca e dados de exemplo
├── js/nutricao.js        necessidades, risco e otimizador (simplex)
├── js/app.js             telas, navegação e armazenamento
├── js/vendor/qrcode.js   gerador de QR code (qrcode-generator, licença MIT, Kazuhiko Arase)
├── assets/               foto do manguezal
└── testes/testes.js      testes das regras de negócio
```

Para rodar os testes (precisa do Node.js):

```bash
node testes/testes.js
```

## Limites deste MVP e próximos passos

- Dados ficam só no navegador; uma versão real precisa de servidor, login por perfil e conformidade com a **LGPD**
  (dados de saúde são sensíveis).
- Mapa esquemático; a versão real usaria GPS e dados de monitoramento da CPRH e de laboratórios parceiros.
- Tabela de alimentos e preços simplificada; ligar à Tabela TACO completa e a preços reais de compra pública.
- Integração com SISVAN (estado nutricional) e e-SUS APS (atenção básica).
- Aplicativo do agente funcionando offline no celular (PWA), com sincronização.

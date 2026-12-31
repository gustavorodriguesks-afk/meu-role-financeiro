'use strict';
/* Ferramentas do dia a dia: voz, comprovante de Pix, saque e depósito, simulação, próximos meses,
   dinheiro guardado, assinaturas, busca geral, alerta de exagero, resumo do mês e lucro do trabalho. */

const mesHoje = () => hoje().slice(0, 7);
const maisMeses = (m, n) => somaMes(m + '-01', n).slice(0, 7);
const nomeCurto = m => nomeMes(m).replace(' de ', '/');
const linhaInfo = (nome, valor, sub = '', cls = '') => `<div class="linha info"><span>${nome}${sub ? `<small>${sub}</small>` : ''}</span><b class="${cls}">${valor}</b></div>`;
const media = v => v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;

// Janela só para ver, com um botão de fechar.
function janela(titulo, html) {
  const f = $('#form');
  f.innerHTML = `<h3 tabindex="-1" autofocus>${titulo}</h3>${html}<div class="acoes"><button type="button" data-a="fechar">Fechar</button></div>`;
  f.oninput = null;
  f.onsubmit = e => e.preventDefault();
  if (!$('#modal').open) $('#modal').showModal();
}

// Abre o lançamento já preenchido; quem salva é sempre a pessoa.
function preencher({ tipo = 'saida', meio = 'digital', area = 'pessoal', cat, valor, desc, data }) {
  formLanc(null, meio === 'cartao' ? 'cartao' : '');
  const f = $('#form');
  if (meio !== 'cartao') { f.elements.tipo.value = tipo; f.elements.meio.value = meio; }
  f.elements.area.value = area;
  f.elements.area[0].onchange();
  f.elements.meio[0].onchange();
  if (cat && [...f.elements.cat.options].some(o => o.value === cat)) f.elements.cat.value = cat;
  f.elements.valor.value = paraCampo(valor);
  f.elements.desc.value = desc || '';
  if (data) f.elements.data.value = data;
  f.oninput?.();
}

/* ---------- categoria pelas palavras ---------- */
const PALAVRAS = [
  [/gasolina|combustivel|etanol|posto|uber|99|onibus|metro|passagem|estacionamento|pedagio|mecanico|oficina/, 'Transporte'],
  [/lanche|pizza|ifood|hamburguer|sorvete|doce|refrigerante|cerveja|bar\b|balada|salgado/, 'Lanches e besteiras'],
  [/mercado|supermercado|feira|acougue|padaria|hortifruti|atacad/, 'Mercado'],
  [/almoco|jantar|marmita|restaurante|cafe/, 'Alimentação'],
  [/farmacia|remedio|medico|dentista|consulta|exame/, 'Saúde'],
  [/cinema|show|jogo|passeio|viagem|presente/, 'Lazer'],
  [/netflix|spotify|assinatura|icloud/, 'Assinaturas'],
  [/aluguel|condominio/, 'Moradia'], [/\bluz\b|agua|internet|\bgas\b/, 'Contas da casa']
];
const categoriaDe = texto => PALAVRAS.find(([r]) => r.test(semAcento(texto)))?.[1] || 'Outros';

/* ---------- lançar por voz ---------- */
// "gastei 30 e 50 de gasolina no dinheiro" vira valor, nome, categoria e meio.
function entenderFala(frase) {
  const t = semAcento(frase).replace(/r\$\s*/g, ' ');
  const m = t.match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?:\s*(?:reais|real|conto|contos))?(?:\s+e\s+(\d{1,2})\b(?:\s*centavos)?)?/);
  const valor = m ? Number(m[1].replaceAll('.', '')) * 100 + Number((m[2] || m[3] || '0').padEnd(m[2] ? 2 : 1, '0')) : 0;
  const tipo = /\b(recebi|ganhei|entrou|me pagaram|me pagou|caiu)\b/.test(t) ? 'entrada' : 'saida';
  const meio = tipo === 'saida' && /\b(cartao|credito)\b/.test(t) ? 'cartao' : /\b(em dinheiro|no dinheiro|especie|fisico)\b/.test(t) ? 'fisico' : 'digital';
  let resto = m ? t.replace(m[0], ' ') : t;
  resto = resto.replace(/\b(gastei|paguei|comprei|recebi|ganhei|entrou|caiu|foi|foram|me pagaram|me pagou)\b/g, ' ')
    .replace(/\b(no|na|em|de|do|da|com)\s+(cartao de credito|cartao|credito|debito|pix|dinheiro|especie)\b/g, ' ')
    .replace(/\b(reais|real|centavos|hoje)\b/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(?:(?:de|do|da|com|no|na|em|um|uma|o|a)\s+)+/, '');
  // Recupera os acentos tirando as palavras do texto original.
  const originais = frase.split(/\s+/);
  const desc = resto.split(' ').filter(Boolean).map(p => originais.find(o => semAcento(o).replace(/[.,!?]/g, '') === p)?.replace(/[.,!?]/g, '') || p).join(' ');
  return { tipo, meio, valor, desc: desc ? desc[0].toUpperCase() + desc.slice(1) : '', cat: tipo === 'entrada' ? 'Outros' : categoriaDe(t) };
}
const Fala = window.SpeechRecognition || window.webkitSpeechRecognition;
let ouvindo = null;
acoes.voz = () => {
  if (!Fala) return alert('Este navegador não entende voz. No Android, abra pelo Chrome.');
  const r = ouvindo = new Fala();
  r.lang = 'pt-BR';
  r.interimResults = false;
  let ouviu = false;
  janela('🎤 Pode falar', '<p>Exemplo: “gastei 30 reais de gasolina”.</p><p class="fraco" id="ouvido">Ouvindo…</p>');
  const aviso = t => { if ($('#ouvido')) $('#ouvido').textContent = t; };
  r.onresult = e => {
    ouviu = true;
    const dito = entenderFala(e.results[0][0].transcript);
    if (!$('#modal').open) return;
    $('#modal').close();
    preencher(dito);
  };
  r.onerror = e => { ouviu = true; aviso(e.error === 'not-allowed' ? 'O microfone está bloqueado. Libere nas permissões do navegador.' : e.error === 'network' ? 'A voz precisa de internet.' : 'Não entendi. Feche e tente de novo.'); };
  r.onend = () => { if (!ouviu) aviso('Não ouvi nada. Feche e tente de novo.'); ouvindo = null; };
  r.start();
};
$('#modal').addEventListener('close', () => ouvindo?.abort());

/* ---------- comprovante de Pix ---------- */
const MESES_PIX = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function lerPix(texto) {
  const v = texto.match(/R\s*\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/i) || texto.match(/(\d{1,3}(?:\.\d{3})*,\d{2})/);
  const d = texto.match(/\b(\d{2})\/(\d{2})\/(20\d{2})\b/);
  const e = texto.match(/\b(\d{1,2})\s*(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.?\s*(?:de\s+)?(20\d{2})/i);
  const data = d ? `${d[3]}-${d[2]}-${d[1]}` : e ? `${e[3]}-${String(MESES_PIX.indexOf(e[2].toLowerCase()) + 1).padStart(2, '0')}-${e[1].padStart(2, '0')}` : hoje();
  const linhas = texto.split('\n').map(l => l.trim()).filter(Boolean);
  const recebeu = /pix\s+recebido|voc[eê]\s+recebeu|transfer[eê]ncia\s+recebida/i.test(texto);
  // O nome vem depois de "Para" / "Destino" (ou "De" / "Origem", quando o Pix entrou).
  const marca = recebeu ? /^(de|origem|quem pagou|pagador)\b:?\s*/i : /^(para|destino|quem recebeu|favorecido|recebedor)\b:?\s*/i;
  const i = linhas.findIndex(l => marca.test(l));
  let nome = '';
  if (i >= 0) nome = [linhas[i].replace(marca, ''), linhas[i + 1], linhas[i + 2]].map(l => (l || '').replace(/^nome:?\s*/i, '')).find(l => /[a-zà-ú]{3}/i.test(l) && !/cpf|cnpj|institui|banco|ag[eê]ncia|chave/i.test(l)) || '';
  return { tipo: recebeu ? 'entrada' : 'saida', valor: v ? centavos(v[1]) : 0, data, desc: nome, cat: recebeu ? 'Outros' : categoriaDe(nome) };
}
acoes.pix = () => {
  const ler = async arquivo => {
    janela('Lendo o comprovante…', '<p>Pode levar até um minuto. Na primeira vez o app baixa o leitor (cerca de 40 MB): prefira o Wi-Fi.</p>');
    let texto = '';
    try { texto = (await lerFoto(arquivo))[0]; } catch { }
    if (!$('#modal').open) return;
    $('#modal').close();
    const lido = lerPix(texto);
    preencher(lido);
    $('#form .erro').textContent = lido.valor ? 'Confira antes de salvar: a leitura pode errar.' : 'Não consegui ler o valor. Preencha à mão.';
  };
  pedirFoto('🧾 Comprovante do Pix', '<p>Tire uma foto ou escolha o print na galeria.</p>', ler);
};

/* ---------- saque e depósito ---------- */
// Só muda o dinheiro de lugar: os tipos 'manda' e 'recebe' ficam fora de entradas, saídas e categorias.
acoes.saque = () => {
  abrir('Saque ou depósito', botoes('de', 'O que você fez', [['digital', 'Saquei (digital → físico)'], ['fisico', 'Depositei (físico → digital)']], 'digital') +
    dinheiro('valor', 'Valor') + campo('data', 'Data', dataAberta(hoje()), 'type="date" required'), d => {
      const valor = centavos(d.valor);
      if (valorOk(valor)) return valorOk(valor);
      const troca = uid(), para = d.de === 'digital' ? 'fisico' : 'digital';
      const base = { valor, data: dataAberta(d.data), troca, area: 'pessoal', cat: 'Outros' };
      db.lanc.push({ id: uid(), tipo: 'manda', meio: d.de, desc: 'Saque/depósito', ...base }, { id: uid(), tipo: 'recebe', meio: para, desc: 'Saque/depósito', ...base });
    });
};
acoes.apagarTroca = (_, troca) => comDesfazer('Saque ou depósito apagado', () => db.lanc = db.lanc.filter(l => l.troca !== troca));
const trocasDoMes = m => {
  const l = doMes(m).filter(x => x.tipo === 'manda').sort((a, b) => b.data.localeCompare(a.data));
  return l.length ? `<h2>Saques e depósitos</h2><div class="card">${l.map(x => `<div class="linha info"><span>${x.meio === 'digital' ? 'Saque' : 'Depósito'}<small>${dataBR(x.data)}</small></span><b>${brl(x.valor)}</b>${botao('apagarTroca', x.troca, '✕')}</div>`).join('')}</div>` : '';
};

// Fecha a janela antes, para o aviso com "Desfazer" ficar à vista.
acoes.apagarDoHistorico = (_, troca) => { $('#modal').close(); acoes.apagarTroca(_, troca); };
acoes.historicoTroca = () => {
  const l = db.lanc.filter(x => x.tipo === 'manda' && x.troca).sort((a, b) => b.data.localeCompare(a.data));
  janela('🔁 Saques e depósitos', l.length ? l.map(x => `<div class="linha info"><span>${x.meio === 'digital' ? 'Saque' : 'Depósito'}<small>${dataBR(x.data)}</small></span><b>${brl(x.valor)}</b>${botao('apagarDoHistorico', x.troca, '🗑️ Excluir')}</div>`).join('')
    : nada('Nenhum ainda. Use o botão 🔁 no Início, entre o dinheiro digital e o físico.'));
};

/* ---------- o que já está comprometido ---------- */
const contasAPagar = m => contasDoMes(m).filter(c => !c.pago && !c.outra).reduce((t, c) => t + valorConta(achar('contas', c.id), c.venc, hoje()), 0);
const cartoesAPagar = m => CARTOES.reduce((t, n) => t + faturaAberta(m, n), 0);
function terminaEm(m) {
  const contas = contasDoMes(m).filter(c => c.fim === m && !c.outra).map(c => c.nome);
  const compras = comprasCartao(m).filter(l => l.parcelas && l.parcela === l.parcelas).map(l => l.desc || l.cat);
  return [...contas, ...compras];
}
acoes.proximos = () => {
  const linhas = Array.from({ length: 6 }, (_, i) => maisMeses(mesHoje(), i)).map(m => {
    const c = contasAPagar(m), f = cartoesAPagar(m), fim = terminaEm(m);
    return linhaInfo(nomeCurto(m), brl(c + f), `contas ${brl(c)} · cartão ${brl(f)}${fim.length ? `<br>Termina: ${fim.map(esc).join(', ')}` : ''}`);
  });
  janela('📅 Próximos meses', `<p class="fraco">O que já está marcado para pagar, sem contar os gastos do dia a dia.</p>${linhas.join('')}`);
};

/* ---------- posso comprar? ---------- */
// Média dos últimos 3 meses fechados que tiveram movimento.
// Cada mês: a parcela nova, mais os cartões e as contas fixas. Sem saldo, previsão de ganho ou conta avulsa.
function simular(parcela, vezes, noCartao) {
  const primeiro = noCartao ? faturaDe(hoje()) : mesHoje();
  return Array.from({ length: Math.min(12, Math.max(vezes + (noCartao ? 1 : 0), 3)) }, (_, i) => {
    const m = maisMeses(mesHoje(), i), n = (Number(m.slice(0, 4)) - Number(primeiro.slice(0, 4))) * 12 + Number(m.slice(5)) - Number(primeiro.slice(5));
    const nova = n >= 0 && n < vezes ? parcela : 0;
    const fixas = contasDoMes(m).filter(c => c.repete && !c.pago && !c.outra).reduce((t, c) => t + valorConta(achar('contas', c.id), c.venc, hoje()), 0);
    const cartoes = cartoesAPagar(m);
    return { m, fixas, cartoes, parcela: nova, total: nova + cartoes + fixas };
  });
}
acoes.posso = () => {
  janela('🤔 Posso comprar?', dinheiro('valor', 'Preço à vista') + campo('vezes', 'Em quantas vezes', '', 'type="number" min="1" max="48" placeholder="1"') +
    campo('parcela', 'Valor de cada parcela (se tiver juros)', '', 'inputmode="decimal" placeholder="deixe vazio se for sem juros"') +
    '<label class="marca"><input type="checkbox" name="cartao" checked> No cartão</label><div id="simulacao"></div>');
  const f = $('#form');
  f.oninput = () => {
    const valor = centavos(f.elements.valor.value), vezes = Math.min(48, Math.max(1, Math.round(Number(f.elements.vezes.value)) || 1));
    const informada = centavos(f.elements.parcela.value), parcela = informada > 0 ? informada : Math.round(valor / vezes);
    if (!(parcela > 0)) return void ($('#simulacao').innerHTML = '');
    if (vezes > 1 && valor > 0 && informada >= valor) return void ($('#simulacao').innerHTML = `<div class="aviso ruim"><b>A parcela está maior que o preço. Escreva o valor de UMA parcela, ou deixe o campo vazio.</b></div>`);
    const total = informada > 0 ? informada * vezes : valor, juros = valor > 0 ? total - valor : 0;
    const meses = simular(parcela, vezes, f.elements.cartao.checked);
    $('#simulacao').innerHTML = `${linhaInfo(`${vezes}x de ${brl(parcela)}`, brl(total), juros > 0 ? `${brl(juros)} de juros (${Math.round(juros / valor * 100)}% a mais)` : 'total da compra', juros > 0 ? 'neg' : '')}
      <p class="fraco"><b>Parcela + cartões + contas fixas de cada mês:</b></p>
      ${meses.map(x => linhaInfo(nomeCurto(x.m), brl(x.total), `parcela ${brl(x.parcela)} + cartões ${brl(x.cartoes)} + fixas ${brl(x.fixas)}`)).join('')}
      ${vezes > 12 ? '<p class="fraco">A tabela mostra os primeiros 12 meses.</p>' : ''}<p class="fraco">Entra só o que ainda não foi pago. Contas avulsas, que não repetem, ficam de fora.</p>`;
  };
};

/* ---------- dinheiro guardado ---------- */
acoes.guardado = () => {
  const lista = db.metas.filter(m => m.guardado > 0);
  abrir('🐷 Dinheiro guardado', `<p class="fraco">O que está guardado não entra no “Quanto sobra”.</p>
    ${lista.map(m => `<div class="linha info"><span>${esc(m.nome)}</span><b>${brl(m.guardado)}</b></div>`).join('')}
    ${linhaInfo('<b>Total</b>', brl(lista.reduce((t, m) => t + m.guardado, 0)))}` +
    campo('nome', 'Nome', 'Reserva', 'required') + dinheiro('valor', 'Valor') +
    botoes('jeito', 'O que fazer', [['guardar', 'Guardar'], ['tirar', 'Tirar']], 'guardar'), d => {
      const valor = centavos(d.valor), nome = d.nome.trim();
      if (valorOk(valor)) return valorOk(valor);
      let item = db.metas.find(m => semAcento(m.nome) === semAcento(nome));
      if (d.jeito === 'tirar') {
        if (!item || item.guardado < valor) return 'Não há esse valor guardado nesse nome.';
        item.guardado -= valor;
        if (!item.guardado && !item.alvo) db.metas = db.metas.filter(m => m !== item);
      } else if (item) item.guardado += valor;
      else db.metas.push({ id: uid(), nome, guardado: valor });
    });
};

/* ---------- assinaturas ---------- */
function assinaturas() {
  const contas = db.contas.filter(c => c.repete && !c.fim && !c.outra && (/assinatura|plano|mensalidade/.test(semAcento(c.nome)) || ['📺', '🎵', '🎮', '☁️', '🏋️'].includes(iconeDe(c))))
    .map(c => ({ nome: c.nome, valor: c.valor, onde: 'conta' }));
  const cartao = db.fixos.filter(f => f.base.tipo === 'saida').map(f => ({ nome: f.base.desc || f.base.cat, valor: f.base.valor, onde: 'cartão' }));
  return [...contas, ...cartao].sort((a, b) => b.valor - a.valor);
}
acoes.assinaturas = () => {
  const l = assinaturas(), total = soma(l);
  janela('📺 Assinaturas', l.length ? `<div class="aviso"><div><b>${brl(total)} por mês</b><small>${brl(total * 12)} por ano</small></div></div>
    ${l.map(a => linhaInfo(esc(a.nome), brl(a.valor), `${a.onde} · ${brl(a.valor * 12)} por ano`)).join('')}`
    : nada('Nenhuma ainda. Entram aqui os gastos fixos do cartão e as contas de streaming, academia, nuvem e planos.'));
};

/* ---------- buscar em todos os meses ---------- */
acoes.buscarTudo = () => {
  janela('🔎 Buscar em tudo', '<input name="termo" type="search" placeholder="Nome ou categoria" aria-label="Buscar em todos os meses"><div id="achados"></div>');
  const f = $('#form');
  f.oninput = () => {
    const t = semAcento(f.elements.termo.value.trim());
    if (t.length < 2) return void ($('#achados').innerHTML = '');
    const l = db.lanc.filter(x => !x.troca && x.data <= hoje() && semAcento(`${x.desc || ''} ${x.cat || ''}`).includes(t)).sort((a, b) => b.data.localeCompare(a.data));
    $('#achados').innerHTML = l.length ? linhaInfo(`<b>${l.length} lançamento(s)</b>`, brl(soma(l))) +
      l.slice(0, 60).map(x => linhaInfo(esc(x.desc || x.cat), brl(x.valor), `${dataBR(x.data)} · ${x.tipo === 'entrada' ? 'entrada' : esc(x.cat || '')}`, x.tipo === 'entrada' ? 'pos' : '')).join('')
      : nada('Nada encontrado.');
  };
};

/* ---------- alerta de exagero ---------- */
const porCategoria = l => tipoDe(l, 'saida').reduce((c, x) => (x.contaId || (c[x.cat] = (c[x.cat] || 0) + x.valor), c), {});
function exageros(m) {
  const antes = [1, 2, 3].map(n => doMes(maisMeses(m, -n))).filter(l => l.length).map(porCategoria);
  if (!antes.length) return [];
  return Object.entries(porCategoria(doMes(m).filter(x => x.data <= hoje()))).map(([cat, v]) => ({ cat, v, costume: Math.round(antes.reduce((t, c) => t + (c[cat] || 0), 0) / antes.length) }))
    // Só avisa quando passa 30% e pelo menos R$ 50 do costume.
    .filter(x => x.costume && x.v > x.costume * 1.3 && x.v - x.costume >= 5000).sort((a, b) => (b.v - b.costume) - (a.v - a.costume));
}
const alertaExagero = () => exageros(mes).slice(0, 2).map(x =>
  `<div class="aviso"><div><b>${esc(x.cat)} acima do costume</b><small>${brl(x.v)} neste mês; o normal é perto de ${brl(x.costume)}</small></div></div>`).join('');

/* ---------- resumo do mês ---------- */
function resumoDoMes(m) {
  const l = doMes(m).filter(x => x.data <= hoje()), ant = doMes(maisMeses(m, -1));
  const ent = soma(tipoDe(l, 'entrada')), sai = saidas(l), top = Object.entries(porCategoria(l)).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const comparar = (v, p) => p ? `${v >= p ? '▲' : '▼'} ${Math.abs(Math.round((v - p) / p * 100))}% sobre o mês anterior` : '';
  janela('📊 Resumo de ' + nomeCurto(m), linhaInfo('Entrou', brl(ent), comparar(ent, soma(tipoDe(ant, 'entrada'))), 'pos') +
    linhaInfo('Saiu', brl(sai), comparar(sai, saidas(ant)), 'neg') + linhaInfo('<b>Resultado</b>', brl(ent - sai), '', ent < sai ? 'neg' : 'pos') +
    (top.length ? '<h4>Onde você mais gastou</h4>' + top.map(([c, v]) => linhaInfo(esc(c), brl(v))).join('') : ''));
}
acoes.resumoMes = () => resumoDoMes(mes);
const finalizarOriginal = acoes.finalizarMes;
acoes.finalizarMes = () => {
  const m = mes;
  finalizarOriginal();
  if (db.fechados[m]) resumoDoMes(m);
};

/* ---------- os gastos de uma categoria ---------- */
acoes.verCategoria = cat => {
  // Mesma regra do gráfico: parcela de financiamento fica de fora.
  const l = tipoDe(doMes(mes), 'saida').filter(x => x.cat === cat && !(x.contaId && achar('contas', x.contaId)?.fim)).sort((a, b) => b.data.localeCompare(a.data));
  janela(esc(cat), l.map(x => linhaInfo(esc(x.desc || x.cat), brl(x.valor), dataBR(x.data) + (x.parcelas ? ` · ${x.parcela}/${x.parcelas}` : ''))).join('') + linhaInfo('<b>Total</b>', brl(soma(l))));
};

/* ---------- lucro do trabalho ---------- */
function lucroTrabalho(m) {
  const l = doMes(m).filter(x => x.area === 'estudio' && x.data <= hoje());
  const ent = soma(tipoDe(l, 'entrada')), gasto = soma(tipoDe(l, 'saida'));
  return `<div class="card">${linhaInfo('<b>Lucro do trabalho</b>', brl(ent - gasto), `${nomeCurto(m)}: recebeu ${brl(ent)} e gastou ${brl(gasto)} em ${esc(AREAS.estudio)}`, ent < gasto ? 'neg' : 'pos')}</div>`;
}

/* ---------- código de barras de boleto e conta ---------- */
const BANCOS = { '001': 'Banco do Brasil', '033': 'Santander', '077': 'Inter', '104': 'Caixa', '237': 'Bradesco', '260': 'Nubank', '336': 'C6', '341': 'Itaú', '422': 'Safra', '748': 'Sicredi', '756': 'Sicoob' };
// Contas de consumo e taxas (começam com 8) trazem o tipo no segundo número.
const SEGMENTOS = { 1: 'Taxa da prefeitura', 2: 'Conta de água', 3: 'Conta de luz ou gás', 4: 'Telefone ou internet', 5: 'Taxa do governo', 6: 'Boleto', 7: 'Multa de trânsito' };
const mod10 = n => (10 - [...n].reverse().reduce((t, d, i) => { const p = d * (i % 2 ? 1 : 2); return t + (p > 9 ? p - 9 : p); }, 0) % 10) % 10;
const resto11 = n => [...n].reverse().reduce((t, d, i) => t + d * (2 + i % 8), 0) % 11;
const dvBoleto = n => { const r = 11 - resto11(n); return r === 0 || r > 9 ? 1 : r; };
const dvConta11 = n => { const r = resto11(n); return r < 2 ? 0 : r === 10 ? 1 : 11 - r; };
// O fator de vencimento voltou a 1000 em 22/02/2025: vale a data mais perto de hoje.
function vencimentoDoFator(fator) {
  if (!fator) return '';
  const dia = (base, n) => { const d = new Date(base + 'T12:00'); d.setDate(d.getDate() + n); return d; };
  const datas = [dia('1997-10-07', fator), ...(fator >= 1000 ? [dia('2025-02-22', fator - 1000)] : [])];
  return iso(datas.sort((a, b) => Math.abs(a - Date.now()) - Math.abs(b - Date.now()))[0]);
}
// Aceita o código de barras (44 números) ou a linha digitável (47 ou 48). Devolve null se não conferir.
function lerCodigo(texto) {
  let n = String(texto).replace(/\D/g, '');
  if (n.length === 47 && n[0] !== '8') n = n.slice(0, 4) + n.slice(32, 47) + n.slice(4, 9) + n.slice(10, 20) + n.slice(21, 31);
  else if (n.length === 48 && n[0] === '8') n = [0, 12, 24, 36].map(i => n.slice(i, i + 11)).join('');
  if (n.length !== 44) return null;
  if (n[0] === '8') {
    const dv = n[2] === '6' || n[2] === '7' ? mod10 : n[2] === '8' || n[2] === '9' ? dvConta11 : null;
    if (!dv || dv(n.slice(0, 3) + n.slice(4)) !== Number(n[3])) return null;
    // 6 e 8 trazem o valor em reais; 7 e 9 são um índice de referência.
    const d = n.slice(19).match(/^(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
    return { codigo: n, nome: SEGMENTOS[n[1]] || 'Boleto', valor: n[2] === '6' || n[2] === '8' ? Number(n.slice(4, 15)) : 0, venc: d ? `${d[1]}-${d[2]}-${d[3]}` : '' };
  }
  if (dvBoleto(n.slice(0, 4) + n.slice(5)) !== Number(n[4])) return null;
  return { codigo: n, nome: 'Boleto ' + (BANCOS[n.slice(0, 3)] || '').trim(), valor: Number(n.slice(9, 19)), venc: vencimentoDoFator(Number(n.slice(5, 9))) };
}
// Tela de revisão: nada é salvo sem a pessoa conferir.
function revisarBoleto(b) {
  const repetida = db.contas.find(c => c.codigo === b.codigo);
  abrir('Conferir a conta', `<p class="fraco">Confira e complete o que faltar. O nome de quem cobra nem sempre vem no código.</p>
    ${repetida ? `<div class="aviso ruim"><b>Este código já foi lançado em “${esc(repetida.nome)}”.</b></div>` : ''}` +
    campo('nome', 'Nome', b.nome.trim(), 'required') + dinheiro('valor', 'Valor', b.valor || undefined) +
    campo('venc', 'Vencimento', b.venc, 'type="date" required') +
    botoes('area', 'É pessoal ou de trabalho?', [['pessoal', 'Pessoal'], ['estudio', AREAS.estudio]], 'pessoal') +
    '<label class="marca"><input type="checkbox" name="repete"> Repete todo mês</label>', d => {
      const valor = centavos(d.valor);
      if (valorOk(valor)) return valorOk(valor);
      db.contas.push({ id: uid(), nome: d.nome.trim(), valor, dia: Number(d.venc.slice(8)), area: d.area, repete: !!d.repete, inicio: d.venc.slice(0, 7), fim: '', desconto: 0, outra: false, codigo: b.codigo });
      mesContas = d.venc.slice(0, 7);
    });
}
// Chrome no Android tem leitor próprio. iPhone e outros baixam esta biblioteca só na hora de ler.
function baixarLeitor() {
  return window.ZXing ? Promise.resolve() : new Promise((ok, falhou) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
    s.integrity = 'sha384-BzBxP10ZE72aitqj5UMmUsbKFliP/DZqA8Wq+BNNhlIJDGoEd1tpkMYXOg9+n6sB';
    s.crossOrigin = 'anonymous';
    s.onload = ok;
    s.onerror = () => { s.remove(); falhou(new Error('sem leitor')); };
    document.head.append(s);
  });
}
// Devolve uma função que recebe o vídeo e responde com o que achou no quadro atual.
async function criarLeitor() {
  if (window.BarcodeDetector && (await BarcodeDetector.getSupportedFormats?.() ?? ['itf']).includes('itf')) {
    const nativo = new BarcodeDetector({ formats: ['itf'] });
    return async video => (await nativo.detect(video).catch(() => [])).map(a => a.rawValue);
  }
  await baixarLeitor();
  const tela = document.createElement('canvas'), leitor = new ZXing.ITFReader();
  const dicas = new Map([[ZXing.DecodeHintType.TRY_HARDER, true], [ZXing.DecodeHintType.ALLOWED_LENGTHS, [44]]]);
  return async video => {
    if (!video.videoWidth) return [];
    tela.width = video.videoWidth;
    tela.height = video.videoHeight;
    tela.getContext('2d', { willReadFrequently: true }).drawImage(video, 0, 0);
    try { return [leitor.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(tela))), dicas).getText()]; }
    catch { return []; } // nenhum código neste quadro
  };
}
let camera = null;
const desligarCamera = () => { camera?.getTracks().forEach(t => t.stop()); camera = null; };
$('#modal').addEventListener('close', desligarCamera);
acoes.boleto = async () => {
  desligarCamera();
  janela('📷 Ler código de barras', `<video id="camera" playsinline muted hidden></video><p class="fraco" id="lendo">Abrindo a câmera…</p>
    <label>Ou cole os números do boleto<textarea id="digitado" rows="3" inputmode="numeric" placeholder="Linha digitável"></textarea></label><p class="erro"></p>`);
  const f = $('#form');
  const usar = texto => {
    const b = lerCodigo(texto);
    if (!b) return false;
    desligarCamera();
    $('#modal').close();
    revisarBoleto(b);
    return true;
  };
  f.oninput = () => {
    const n = $('#digitado').value.replace(/\D/g, '');
    f.querySelector('.erro').textContent = n.length >= 44 && !usar(n) ? 'Esses números não conferem. Veja se copiou todos.' : '';
  };
  const aviso = t => { if ($('#lendo')) $('#lendo').textContent = t; };
  if (!navigator.mediaDevices) return aviso('Este aparelho não lê pela câmera. Cole os números abaixo.');
  try {
    const leitor = await criarLeitor();
    const fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } });
    const video = $('#camera');
    if (!video || !$('#modal').open) return fluxo.getTracks().forEach(t => t.stop());
    camera = fluxo;
    video.srcObject = fluxo;
    video.hidden = false;
    await video.play();
    aviso('Vire o celular de lado e encaixe o código de barras inteiro na imagem.');
    while (camera === fluxo) {
      if ((await leitor(video)).some(usar)) break;
      await new Promise(ok => setTimeout(ok, 250));
    }
  } catch (e) {
    aviso(e.message === 'sem leitor' ? 'Para ler pela câmera é preciso internet. Tente de novo ou cole os números abaixo.' : 'Não consegui abrir a câmera. Libere a permissão ou cole os números abaixo.');
  }
};

/* ---------- nas telas ---------- */
const FERRAMENTAS = [
  ['Lançar mais rápido', [['voz', '🎤', 'Falar', 'Diga o gasto em voz alta'], ['pix', '🧾', 'Comprovante', 'Lê o print do Pix'], ['boleto', '📷', 'Código de barras', 'Boleto e contas']]],
  ['Decidir melhor', [['posso', '🤔', 'Posso comprar?', 'Com ou sem juros'], ['proximos', '📅', 'Próximos meses', 'O que já vem'], ['guardado', '🐷', 'Guardado', 'Sua reserva'], ['salario', '💼', 'Meu salário', 'Valor e dia']]],
  ['Acompanhar', [['assinaturas', '📺', 'Assinaturas', 'Total por ano'], ['buscarTudo', '🔎', 'Buscar', 'Em todos os meses'], ['resumoMes', '📊', 'Resumo', 'Do mês da tela'], ['historicoTroca', '🔁', 'Saques', 'E depósitos, com data']]]
];
// A aba fica antes de Ajustes.
const ajustesNome = ABAS.ajustes, ajustesIcone = ICONES.ajustes;
delete ABAS.ajustes;
delete ICONES.ajustes;
Object.assign(ABAS, { ferramentas: 'Ferramentas', ajustes: ajustesNome });
Object.assign(ICONES, { ferramentas: '🧰', ajustes: ajustesIcone });
telas.ferramentas = () => FERRAMENTAS.map(([titulo, itens]) => `<h2>${titulo}</h2><div class="ferramentas">${itens.filter(([a]) => a !== 'voz' || Fala)
  .map(([a, e, t, sobre]) => botao(a, '', `<span class="emoji">${e}</span><b>${t}</b><small>${sobre}</small>`)).join('')}</div>`).join('');

const inicioSemNovas = telas.inicio, extratoSemNovas = telas.lanc, clientesSemNovas = telas.clientes;
telas.inicio = () => {
  const html = inicioSemNovas(), corte = html.indexOf('<div class="duo">');
  return html.slice(0, corte) + (mes === mesAtivo() ? alertaExagero() : '') + html.slice(corte);
};
const contasSemNovas = telas.contas;
telas.contas = () => botao('boleto', '', '📷 Ler código de barras', 'zap') + contasSemNovas();
telas.lanc = () => extratoSemNovas() + trocasDoMes(mes);
telas.clientes = () => lucroTrabalho(mesHoje()) + clientesSemNovas();

desenhar();

// Atalho do ícone do app: abre direto o lançamento, só para quem já entrou.
if (new URLSearchParams(location.search).has('lancar') && !$('#trava')) {
  history.replaceState(null, '', location.pathname);
  formLanc(null, '');
}

/* ---------- salário ---------- */
// Um só por pessoa: fica como entrada fixa marcada como salário e só entra no saldo quando confirmada.
function regraSalario() { return db.fixos.find(f => f.base.salario); }
function mesDoSalario(x) { return x.mesRef || x.data.slice(0, 7); }
function cardSalario() {
  const pendentes = db.lanc.filter(x => x.salario && !x.recebido && mesDoSalario(x) <= mesAtivo()).sort((a, b) => a.data.localeCompare(b.data));
  if (pendentes.length) return pendentes.map(x => {
    const d = diasAte(x.data);
    return `<div class="card salario"><div class="linha"><span>💼 Salário<small class="${d < 0 ? 'neg' : ''}">${d > 0 ? 'previsto para ' + dataBR(x.data).slice(0, 5) : d === 0 ? 'é hoje' : 'era dia ' + dataBR(x.data).slice(0, 5)}</small></span>
      <b class="valor">${brl(x.valor)}</b><button type="button" class="ok" data-a="recebiSalario" data-id="${esc(x.id)}">Recebi</button></div></div>`;
  }).join('');
  if (regraSalario() || localStorage.getItem('meucaixa.semSalario')) return '';
  return `<div class="card salario"><div class="linha"><span>💼 Recebe salário?<small>Cadastre e ele entra na previsão</small></span>
    <button type="button" class="ok" data-a="salario">Cadastrar</button><button type="button" data-a="semSalario" aria-label="Não mostrar">✕</button></div></div>`;
}
acoes.semSalario = () => { localStorage.setItem('meucaixa.semSalario', '1'); desenhar(); };
acoes.salario = () => {
  const r = regraSalario();
  abrir('Meu salário', dinheiro('valor', 'Quanto você recebe', r?.base.valor) +
    campo('dia', 'Dia do mês em que recebe', r?.dia || '', 'type="number" min="1" max="31" required') + listaMeio(r?.base.meio) +
    (r ? '<label class="marca"><input type="checkbox" name="parar"> <span>Parar de repetir o salário</span></label>' : ''), d => {
    const valor = centavos(d.valor), dia = Number(d.dia);
    if (!d.parar && valorOk(valor)) return valorOk(valor);
    if (!d.parar && !(Number.isInteger(dia) && dia >= 1 && dia <= 31)) return 'Digite o dia, de 1 a 31.';
    // Refaz só o que ainda não chegou; o que já foi recebido ou já venceu fica.
    db.lanc = db.lanc.filter(x => !(x.salario && !x.recebido && x.data > hoje()));
    db.fixos = db.fixos.filter(f => !f.base.salario);
    if (d.parar) return;
    let mesIni = hoje().slice(0, 7);
    if (dia < Number(hoje().slice(8))) mesIni = proximoMes(mesIni);
    while (db.lanc.some(x => x.salario && mesDoSalario(x) === mesIni)) mesIni = proximoMes(mesIni);
    db.fixos.push({ id: uid(), inicio: somaMes(mesIni + '-01', 0, dia), dia, n: 0,
      base: { tipo: 'entrada', meio: d.meio, area: 'pessoal', cat: CATS.entrada.pessoal[0], cartao: '', valor, desc: 'Salário', salario: true } });
  });
};
acoes.recebiSalario = (_, id) => {
  const x = achar('lanc', id);
  abrir('Confirmar salário', dinheiro('valor', 'Quanto caiu', x.valor) + listaMeio(x.meio) +
    campo('data', 'Dia em que recebeu', dataAberta(hoje()), 'type="date" required'), d => {
    const valor = centavos(d.valor);
    if (valorOk(valor)) return valorOk(valor);
    if (d.data > hoje() && d.data !== dataAberta(hoje())) return 'Esse dia ainda não chegou.';
    Object.assign(x, { mesRef: mesDoSalario(x), valor, meio: d.meio, data: dataAberta(d.data), recebido: true });
  });
};

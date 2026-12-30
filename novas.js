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
  const campoFoto = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
  campoFoto.onchange = async () => {
    if (!campoFoto.files[0]) return;
    janela('Lendo o comprovante…', '<p>Pode levar até um minuto. Na primeira vez precisa de internet.</p>');
    let texto = '';
    try { texto = (await lerFoto(campoFoto.files[0]))[0]; } catch { }
    if (!$('#modal').open) return;
    $('#modal').close();
    const lido = lerPix(texto);
    preencher(lido);
    $('#form .erro').textContent = lido.valor ? 'Confira antes de salvar: a leitura pode errar.' : 'Não consegui ler o valor. Preencha à mão.';
  };
  campoFoto.click();
};

/* ---------- saque e depósito ---------- */
// Só muda o dinheiro de lugar: os tipos 'manda' e 'recebe' ficam fora de entradas, saídas e categorias.
acoes.saque = () => {
  abrir('Saque ou depósito', botoes('de', 'O que você fez', [['digital', 'Saquei (digital → físico)'], ['fisico', 'Depositei (físico → digital)']], 'digital') +
    dinheiro('valor', 'Valor') + campo('data', 'Data', hoje(), 'type="date" required'), d => {
      const valor = centavos(d.valor);
      if (valorOk(valor)) return valorOk(valor);
      const troca = uid(), para = d.de === 'digital' ? 'fisico' : 'digital';
      const base = { valor, data: d.data, troca, area: 'pessoal', cat: 'Outros' };
      db.lanc.push({ id: uid(), tipo: 'manda', meio: d.de, desc: 'Saque/depósito', ...base }, { id: uid(), tipo: 'recebe', meio: para, desc: 'Saque/depósito', ...base });
    });
};
acoes.apagarTroca = (_, troca) => comDesfazer('Saque ou depósito apagado', () => db.lanc = db.lanc.filter(l => l.troca !== troca));
const trocasDoMes = m => {
  const l = doMes(m).filter(x => x.tipo === 'manda').sort((a, b) => b.data.localeCompare(a.data));
  return l.length ? `<h2>Saques e depósitos</h2><div class="card">${l.map(x => `<div class="linha info"><span>${x.meio === 'digital' ? 'Saque' : 'Depósito'}<small>${dataBR(x.data)}</small></span><b>${brl(x.valor)}</b>${botao('apagarTroca', x.troca, '✕')}</div>`).join('')}</div>` : '';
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
function mediasRecentes() {
  const meses = [1, 2, 3].map(n => doMes(maisMeses(mesHoje(), -n))).filter(l => l.length);
  return {
    quantos: meses.length,
    entra: media(meses.map(l => soma(tipoDe(l, 'entrada')))),
    diaADia: media(meses.map(l => soma(tipoDe(l, 'saida').filter(x => !x.contaId && meioDe(x) !== 'cartao' && meioDe(x) !== 'fora'))))
  };
}
function simular(parcela, vezes, noCartao) {
  const h = mediasRecentes(), primeiro = noCartao ? faturaDe(hoje()) : mesHoje();
  let acumulado = saldoDe('digital') + saldoDe('fisico') - db.metas.reduce((t, m) => t + m.guardado, 0);
  return Array.from({ length: Math.min(12, Math.max(vezes + (noCartao ? 1 : 0), 3)) }, (_, i) => {
    const m = maisMeses(mesHoje(), i), n = (Number(m.slice(0, 4)) - Number(primeiro.slice(0, 4))) * 12 + Number(m.slice(5)) - Number(primeiro.slice(5));
    const nova = n >= 0 && n < vezes ? parcela : 0;
    // No mês atual o que entra e já saiu está dentro do saldo: só falta o que ainda vai ser pago.
    acumulado += (i ? h.entra - h.diaADia : 0) - contasAPagar(m) - cartoesAPagar(m) - nova;
    return { m, parcela: nova, sobra: acumulado };
  });
}
acoes.posso = () => {
  janela('🤔 Posso comprar?', dinheiro('valor', 'Preço à vista') + campo('vezes', 'Em quantas vezes', 1, 'type="number" min="1" max="48"') +
    campo('parcela', 'Valor de cada parcela (se tiver juros)', '', 'inputmode="decimal" placeholder="deixe vazio se for sem juros"') +
    '<label class="marca"><input type="checkbox" name="cartao" checked> No cartão</label><div id="simulacao"></div>');
  const f = $('#form');
  f.oninput = () => {
    const valor = centavos(f.elements.valor.value), vezes = Math.min(48, Math.max(1, Math.round(Number(f.elements.vezes.value)) || 1)), h = mediasRecentes();
    const informada = centavos(f.elements.parcela.value), parcela = informada > 0 ? informada : Math.round(valor / vezes);
    if (!(parcela > 0)) return void ($('#simulacao').innerHTML = '');
    const total = informada > 0 ? informada * vezes : valor, juros = valor > 0 ? total - valor : 0;
    const meses = simular(parcela, vezes, f.elements.cartao.checked), pior = Math.min(...meses.map(x => x.sobra));
    $('#simulacao').innerHTML = `${linhaInfo(`${vezes}x de ${brl(parcela)}`, brl(total), juros > 0 ? `${brl(juros)} de juros (${Math.round(juros / valor * 100)}% a mais)` : 'total da compra', juros > 0 ? 'neg' : '')}<div class="aviso ${pior < 0 ? 'ruim' : ''}"><b>${pior < 0 ? 'Aperta: em algum mês falta ' + brl(-pior) : 'Cabe: o menor saldo previsto é ' + brl(pior)}</b></div>
      ${meses.map(x => linhaInfo(nomeCurto(x.m), brl(x.sobra), x.parcela ? 'parcela ' + brl(x.parcela) : 'sem parcela', x.sobra < 0 ? 'neg' : 'pos')).join('')}
      ${vezes > 12 ? '<p class="fraco">A tabela mostra os primeiros 12 meses.</p>' : ''}<p class="fraco">${h.quantos ? `Estimativa com a média de ${h.quantos} mês(es): entra ${brl(h.entra)} e vai ${brl(h.diaADia)} no dia a dia.` : 'Ainda não há meses anteriores: não estou contando o que vai entrar nem os gastos do dia a dia.'}</p>`;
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

/* ---------- lucro do trabalho ---------- */
function lucroTrabalho(m) {
  const l = doMes(m).filter(x => x.area === 'estudio' && x.data <= hoje());
  const ent = soma(tipoDe(l, 'entrada')), gasto = soma(tipoDe(l, 'saida'));
  return `<div class="card">${linhaInfo('<b>Lucro do trabalho</b>', brl(ent - gasto), `${nomeCurto(m)}: recebeu ${brl(ent)} e gastou ${brl(gasto)} em ${esc(AREAS.estudio)}`, ent < gasto ? 'neg' : 'pos')}</div>`;
}

/* ---------- nas telas ---------- */
const FERRAMENTAS = [
  ['Lançar mais rápido', [['voz', '🎤', 'Falar', 'Diga o gasto em voz alta'], ['pix', '🧾', 'Comprovante', 'Lê o print do Pix'], ['saque', '🔁', 'Saque', 'Digital e físico']]],
  ['Decidir melhor', [['posso', '🤔', 'Posso comprar?', 'Com ou sem juros'], ['proximos', '📅', 'Próximos meses', 'O que já vem'], ['guardado', '🐷', 'Guardado', 'Sua reserva']]],
  ['Acompanhar', [['assinaturas', '📺', 'Assinaturas', 'Total por ano'], ['buscarTudo', '🔎', 'Buscar', 'Em todos os meses'], ['resumoMes', '📊', 'Resumo', 'Do mês da tela']]]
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
telas.lanc = () => extratoSemNovas() + trocasDoMes(mes);
telas.clientes = () => lucroTrabalho(mesHoje()) + clientesSemNovas();

desenhar();

// Atalho do ícone do app: abre direto o lançamento, só para quem já entrou.
if (new URLSearchParams(location.search).has('lancar') && !$('#trava')) {
  history.replaceState(null, '', location.pathname);
  formLanc(null, '');
}

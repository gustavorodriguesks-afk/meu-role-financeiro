'use strict';
/* Ferramentas do dia a dia: voz, comprovante de Pix, saque e depósito, simulação, próximos meses,
   dinheiro guardado, assinaturas, busca geral, alerta de exagero e resumo do mês. */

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
  abrir('Saque ou depósito', botoes('de', 'O que você fez', [['digital', 'Saquei'], ['fisico', 'Depositei']], 'digital') +
    dinheiro('valor', 'Valor') + campo('data', 'Data', dataAberta(hoje()), 'type="date" required'), d => {
      const valor = centavos(d.valor);
      if (valorOk(valor)) return valorOk(valor);
      const troca = uid(), para = d.de === 'digital' ? 'fisico' : 'digital';
      const base = { valor, data: dataAberta(d.data), troca, area: 'pessoal', cat: 'Outros' };
      db.lanc.push({ id: uid(), tipo: 'manda', meio: d.de, desc: 'Saque/depósito', ...base }, { id: uid(), tipo: 'recebe', meio: para, desc: 'Saque/depósito', ...base });
    });
  // "Tudo" só preenche o valor; quem salva é a pessoa.
  const f = $('#form');
  f.elements.valor.closest('label').insertAdjacentHTML('afterend', `<div class="tudo">${[['digital', 'Sacar tudo'], ['fisico', 'Depositar tudo']].map(([m, t]) =>
    `<button type="button" data-a="trocarTudo" data-v="${m}"${saldoDe(m) > 0 ? '' : ' disabled'}>${t}<small>${brl(Math.max(saldoDe(m), 0))}</small></button>`).join('')}</div>`);
};
acoes.trocarTudo = meio => {
  const f = $('#form');
  f.elements.de.value = meio;
  f.elements.valor.value = (saldoDe(meio) / 100).toFixed(2).replace('.', ',');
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
  const meses = Array.from({ length: 6 }, (_, i) => maisMeses(mesHoje(), i)).map(m => ({ m, c: contasAPagar(m), f: cartoesAPagar(m), fim: terminaEm(m) }));
  const maior = Math.max(1, ...meses.map(x => x.c + x.f));
  const linhas = meses.map(({ m, c, f, fim }) => linhaInfo(nomeCurto(m), brl(c + f), `contas ${brl(c)} · cartão ${brl(f)}${fim.length ? `<br>Termina: ${fim.map(esc).join(', ')}` : ''}`) + barra(c + f, maior));
  janela('📅 Próximos meses', `<p class="fraco">O que já está marcado para pagar, sem contar os gastos do dia a dia.</p>${linhas.join('')}`);
};

/* ---------- compras no mercado ---------- */
// A lista fica guardada até a pessoa limpar; é só uma calculadora, não mexe no saldo.
const totalItem = i => Math.round(i.qtd * i.valor);
acoes.mercado = () => {
  const itens = db.mercado || [];
  janela('🛒 Compras no mercado', `<div class="resultado"><strong>${brl(itens.reduce((t, i) => t + totalItem(i), 0))}</strong><small>${itens.length} ${itens.length === 1 ? 'produto' : 'produtos'} na lista</small></div>` +
    campo('nome', 'Produto', '', 'placeholder="Ex.: Arroz" autocomplete="off" maxlength="40" required') +
    `<div class="lado">${campo('qtd', 'Quantidade', '1', 'inputmode="decimal" autocomplete="off" required')}${campo('valor', 'Valor de cada', '', 'inputmode="decimal" placeholder="0,00" autocomplete="off" required')}</div>
    <p class="erro"></p><button class="ok largo">+ Adicionar</button>` +
    itens.map(i => `<div class="linha info"><span>${esc(i.nome)}<small>${String(i.qtd).replace('.', ',')} × ${brl(i.valor)}</small></span><b>${brl(totalItem(i))}</b><button type="button" class="tirar" data-a="tirarItem" data-id="${esc(i.id)}" aria-label="Tirar ${esc(i.nome)}">✕</button></div>`).reverse().join('') +
    (itens.length ? '<h4>Passou no caixa?</h4><button type="button" class="largo" data-a="lancarMercado">💵 Lançar como gasto</button><button type="button" class="largo" data-a="lancarMercado" data-v="cartao">💳 Lançar no cartão</button><button type="button" class="largo" data-a="limparMercado">🗑️ Limpar lista</button>' : ''));
  const f = $('#form');
  f.onsubmit = e => {
    e.preventDefault();
    const nome = f.elements.nome.value.trim(), qtd = Number(f.elements.qtd.value.trim().replace(',', '.')), valor = centavos(f.elements.valor.value);
    const erro = !nome ? 'Escreva o produto.' : !(qtd > 0) ? 'Digite a quantidade, como 2 ou 0,5.' : valorOk(valor);
    if (erro) return void (f.querySelector('.erro').textContent = erro);
    (db.mercado ||= []).push({ id: uid(), nome, qtd, valor });
    salvar();
    tocar('clique');
    acoes.mercado();
    $('#form').elements.nome.focus();
  };
};
// Abre o lançamento preenchido; quem salva é a pessoa. A lista só sai quando ela limpar.
acoes.lancarMercado = meio => {
  const lista = db.mercado || [], valor = lista.reduce((t, i) => t + totalItem(i), 0);
  // Os produtos vão junto com o gasto, para a setinha do Extrato mostrar, como na foto da nota.
  const itens = lista.map(i => ({ nome: (i.qtd === 1 ? '' : String(i.qtd).replace('.', ',') + 'x ') + i.nome, valor: totalItem(i) }));
  $('#modal').close();
  preencher({ meio: meio || 'digital', cat: 'Mercado', valor, desc: 'Compras no mercado' });
  const f = $('#form'), gravarGasto = f.onsubmit;
  f.onsubmit = e => {
    const antes = db.lanc.length;
    gravarGasto(e);
    const novos = db.lanc.slice(antes).filter(l => l.tipo === 'saida');
    if (!novos.length) return;
    novos.forEach(l => l.itens = itens);
    salvar();
  };
};
acoes.tirarItem = (_, id) => { db.mercado = db.mercado.filter(i => i.id !== id); salvar(); acoes.mercado(); };
acoes.limparMercado = () => {
  if (!confirm('Limpar a lista de compras?')) return;
  db.mercado = [];
  salvar();
  acoes.mercado();
};

/* ---------- simular compra ---------- */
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
  janela('🤔 Simular compra', dinheiro('valor', 'Preço à vista') + campo('vezes', 'Em quantas vezes', '', 'type="number" min="1" max="48" placeholder="1"') +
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
  janela('📺 Assinaturas', l.length ? `<div class="resultado"><strong>${brl(total)}</strong><small>por mês · ${brl(total * 12)} por ano</small></div>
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
    const l = db.lanc.filter(x => !x.troca && x.data <= hoje() && !aEntrar(x) && semAcento(`${x.desc || ''} ${x.cat || ''}`).includes(t)).sort((a, b) => b.data.localeCompare(a.data));
    $('#achados').innerHTML = l.length ? `<p class="fraco">${l.length} ${l.length === 1 ? 'lançamento' : 'lançamentos'}</p>` +
      (l.some(x => x.tipo === 'entrada') ? linhaInfo('<b>Entrou</b>', brl(soma(tipoDe(l, 'entrada'))), '', 'pos') : '') +
      (l.some(x => x.tipo !== 'entrada') ? linhaInfo('<b>Saiu</b>', brl(soma(l.filter(x => x.tipo !== 'entrada'))), '', 'neg') : '') +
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
  const l = doMes(m).filter(x => !aEntrar(x)), ant = doMes(maisMeses(m, -1));
  const ent = soma(tipoDe(l, 'entrada')), sai = saidas(l), top = Object.entries(gastosDe(l).reduce((c, x) => (c[x.cat] = (c[x.cat] || 0) + x.valor, c), {})).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const comparar = (v, p) => p ? `${v >= p ? '▲' : '▼'} ${Math.abs(Math.round((v - p) / p * 100))}% sobre o mês anterior` : '';
  janela('📊 Resumo de ' + nomeCurto(m), `<div class="resultado ${ent < sai ? 'ruim' : ''}"><strong>${ent > sai ? '+' : ''}${brl(ent - sai)}</strong><small>Resultado do mês</small></div>` +
    linhaInfo('Entrou', brl(ent), comparar(ent, soma(tipoDe(ant, 'entrada'))), 'pos') + linhaInfo('Saiu', brl(sai), comparar(sai, saidas(ant)), 'neg') +
    (top.length ? '<h4>Onde você mais gastou</h4>' + top.map(([c, v]) => linhaInfo(esc(c), brl(v)) + barra(v, top[0][1])).join('') : ''));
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
  // Mesma regra do gráfico.
  const l = gastosDe(doMes(mes)).filter(x => x.cat === cat).sort((a, b) => b.data.localeCompare(a.data));
  janela(esc(cat), l.map(x => linhaInfo(esc(x.desc || x.cat), brl(x.valor), dataBR(x.data) + (x.parcelas ? ` · ${x.parcela}/${x.parcelas}` : ''))).join('') + linhaInfo('<b>Total</b>', brl(soma(l))));
};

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
  ['Lançar mais rápido', [['voz', '🎤', 'Falar', 'Diga o gasto em voz alta'], ['pix', '🧾', 'Comprovante', 'Lê o print do Pix'], ['boleto', '📷', 'Código de barras', 'Boleto e contas'], ['mercado', '🛒', 'Mercado', 'Soma as compras']]],
  ['Decidir melhor', [['posso', '🤔', 'Simular compra', 'Com ou sem juros'], ['proximos', '📅', 'Próximos meses', 'O que já vem'], ['guardado', '🐷', 'Guardado', 'Sua reserva'], ['salario', '💼', 'Meu salário', 'Valor e dia']]],
  ['Acompanhar', [['assinaturas', '📺', 'Assinaturas', 'Total por ano'], ['buscarTudo', '🔎', 'Buscar', 'Em todos os meses'], ['resumoMes', '📊', 'Resumo', 'Do mês da tela'], ['historicoTroca', '🔁', 'Saques', 'E depósitos, com data']]]
];
/* ---------- calendário: contas a pagar e clientes marcados, no mês do alto da tela ---------- */
let diaEscolhido = '';
function agendaDoMes(m) {
  const contas = [...faturasDoMes(m), ...contasDoMes(m)].map(c => ({ dia: c.venc, nome: c.nome, icone: c.fatura ? '💳' : iconeDe(c),
    valor: c.pago ? c.pago.valor : c.fatura ? c.valor : valorConta(achar('contas', c.id), c.venc, hoje()),
    estado: c.pago ? 'paga' : c.venc < hoje() ? 'atrasada' : 'aberta',
    pagaEm: !c.pago ? '' : c.pago.data || db.lanc.filter(l => l.tipo === 'fatura' && l.faturaMes === m && cartaoDe(l) === c.cartao).map(l => l.data).sort().at(-1) }));
  const clientes = (agendaPaga() ? db.trabalhos : []).filter(t => t.data.startsWith(m)).map(t => ({ dia: t.data, nome: t.cliente, hora: t.hora || '', valor: t.total - recebido(t) > 0 ? t.total - recebido(t) : t.total, whats: t.whats ? foneBR(t.whats) : '',
    estado: recebido(t) >= t.total ? 'paga' : t.data < hoje() ? 'atrasada' : 'aberta' }))
    .sort((a, b) => a.hora.localeCompare(b.hora));
  return { contas, clientes };
}
function doDiaHtml(d) {
  const { contas, clientes } = agendaDoMes(d.slice(0, 7));
  const bloco = (cls, titulo, lista, icone, feito, falta) => lista.length ? `<div class="cal-bloco ${cls}"><h4>${titulo}</h4>${lista.map((x, i) =>
    `<div class="cal-item ${x.estado || ''}" style="animation-delay:${i * 60}ms"><em>${icone(x)}</em><span>${esc(x.nome)}${x.hora ? ' ' + esc(x.hora) : ''}<small>${[x.estado === 'paga' ? feito + (x.pagaEm ? ' em ' + dataBR(x.pagaEm).slice(0, 5) : '') : x.estado === 'atrasada' ? falta : ''].filter(Boolean).join(' · ')}</small>${x.whats ? `<small>💬 ${esc(x.whats)}</small>` : ''}</span><b>${brl(x.valor)}</b></div>`).join('')}</div>` : '';
  const nome = new Date(d + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0];
  const html = bloco('contas', '🧾 Contas a pagar', contas.filter(c => c.dia === d), c => c.icone, '✓ paga', 'atrasada') + bloco('clientes', '👤 Clientes', clientes.filter(c => c.dia === d), () => '🗓️', '✓ recebido', 'falta receber');
  return `<div class="cal-data"><b>${Number(d.slice(8))}</b><span>${nome}<small>${d === hoje() ? 'hoje' : emQuanto(d)}</small></span></div>${html || '<p class="cal-nada">Nada marcado nesse dia.</p>'}`;
}
function calendario() {
  const { contas, clientes } = agendaDoMes(mes), todos = [...contas, ...clientes];
  const [a, m] = mes.split('-').map(Number);
  const vazios = new Date(a, m - 1, 1).getDay(), dias = new Date(a, m, 0).getDate();
  // Abre em hoje, no próximo dia marcado ou no dia 1.
  if (!diaEscolhido.startsWith(mes)) {
    const marcados = todos.map(x => x.dia).sort();
    diaEscolhido = marcados.find(v => v >= hoje()) || marcados[0] || (hoje().startsWith(mes) ? hoje() : mes + '-01');
  }
  const celulas = Array.from({ length: dias }, (_, i) => {
    const d = `${mes}-${String(i + 1).padStart(2, '0')}`, c = contas.filter(x => x.dia === d), k = clientes.filter(x => x.dia === d);
    // Verde quando tudo do dia foi pago ou recebido; vermelho se algo passou do dia.
    const doDia = [...c, ...k], estado = !doDia.length ? '' : doDia.every(x => x.estado === 'paga') ? 'paga' : doDia.some(x => x.estado === 'atrasada') ? 'atrasada' : '';
    const classes = [c.length ? 'tem-conta' : '', k.length ? 'tem-cliente' : '', estado, d === hoje() ? 'hoje' : '', d === diaEscolhido ? 'escolhido' : ''].join(' ');
    return `<button type="button" class="${classes}" style="animation-delay:${i * 12}ms" data-a="diaAgenda" data-v="${d}" aria-label="Dia ${i + 1}: ${c.length} conta(s), ${k.length} cliente(s)">${i + 1}<span>${estado === 'paga' ? '✓' : [['c', c], ['k', k]].map(([cls, l]) => (l.some(x => x.estado !== 'paga') ? `<i class="${cls}"></i>` : '') + (l.some(x => x.estado === 'paga') ? `<i class="${cls} ok"></i>` : '')).join('')}</span></button>`;
  }).join('');
  const conta = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  return `<div class="card calendario"><div class="cal-topo"><div class="cal-mes"><button type="button" data-a="mes" data-v="-1" aria-label="Mês anterior">‹</button><b>${nomeMes(mes).split(' ')[0]}</b><button type="button" data-a="mes" data-v="1" aria-label="Próximo mês">›</button></div><small>${a} · ${conta(contas.length, 'conta', 'contas')} · ${conta(contas.filter(x => x.estado === 'paga').length, 'paga', 'pagas')} · ${conta(clientes.length, 'cliente', 'clientes')}</small></div>
    <div class="dias">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<small>${d}</small>`).join('')}${'<span></span>'.repeat(vazios)}${celulas}</div>
    <div class="cal-legenda"><span><i class="c"></i>Conta a pagar</span><span><i class="k"></i>Cliente</span><span><i class="p"></i>Paga ou recebida</span><span><i class="a"></i>Atrasada</span></div>
    <div class="do-dia" id="doDia">${doDiaHtml(diaEscolhido)}</div>${window.SO_CALENDARIO || !agendaPaga() ? '' : botao('baixarCalendario', '', '📲 Baixar a Agenda', 'zap')}</div>`;
}
// Troca só a lista do dia, para a tela não pular.
acoes.diaAgenda = d => {
  diaEscolhido = d;
  document.querySelectorAll('.calendario .dias button').forEach(b => b.classList.toggle('escolhido', b.dataset.v === d));
  $('#doDia').innerHTML = doDiaHtml(d);
};

// A aba fica antes de Ajustes.
const ajustesNome = ABAS.ajustes, ajustesIcone = ICONES.ajustes;
delete ABAS.ajustes;
delete ICONES.ajustes;
Object.assign(ABAS, { ferramentas: 'Ferramentas', ajustes: ajustesNome });
Object.assign(ICONES, { ferramentas: '🧰', ajustes: ajustesIcone });
telas.ferramentas = () => '<button type="button" class="zap" data-a="aba" data-v="clientes">' + (agendaPaga() ? '👥' : '🔒') + ' Clientes</button>' + calendario() + FERRAMENTAS.map(([titulo, itens]) => `<h2>${titulo}</h2><div class="ferramentas">${itens.filter(([a]) => a !== 'voz' || Fala)
  .map(([a, e, t, sobre]) => botao(a, '', `<span class="emoji">${e}</span><b>${t}</b><small>${sobre}</small>`)).join('')}</div>`).join('');

const inicioSemNovas = telas.inicio, extratoSemNovas = telas.lanc;
telas.inicio = () => {
  const html = inicioSemNovas(), corte = html.indexOf('<div class="duo">');
  return html.slice(0, corte) + (mes === mesAtivo() ? alertaExagero() : '') + html.slice(corte);
};
const contasSemNovas = telas.contas;
telas.contas = () => botao('boleto', '', '📷 Ler código de barras', 'zap') + contasSemNovas();
telas.lanc = () => extratoSemNovas() + trocasDoMes(mes);

// Quem não tem a versão com a Agenda vê o que ela faz e onde comprar.
const clientesTravado = () => `<div class="card"><b>🔒 Agendar clientes é da versão com a Agenda</b><p>Feita para autônomos: cliente marcado no calendário, sinal, quanto falta receber e lembrete no WhatsApp. Custa R$ 15,00, uma vez só.</p><p>Compre com o mesmo e-mail que você usa para entrar. O que você já anotou continua guardado.</p><p style="margin-top:14px"><a href="https://pay.kiwify.com.br/RYkGdjN" target="_blank" rel="noopener" style="display:block;text-align:center;padding:13px;border-radius:99px;background:#e2c275;color:#1a1205;font-weight:800;text-decoration:none">Quero a versão com a Agenda</a></p></div>`;
// Clientes fica dentro de Ferramentas, com o caminho de volta no topo.
const clientesSemVolta = telas.clientes;
if (!window.SO_CALENDARIO) telas.clientes = () => '<div class="voltar"><button type="button" data-a="aba" data-v="ferramentas">‹ Ferramentas</button><b>Clientes</b></div>' + (agendaPaga() ? clientesSemVolta() : clientesTravado());

/* ---------- calendário à parte (calendario.html) ---------- */
// Endereço próprio: no mesmo endereço do app o Android não deixa instalar um segundo ícone.
const CALENDARIO = 'https://meurole-calendario.web.app/calendario.html';
// Dentro do app instalado, o Android precisa abrir no Chrome para poder instalar o segundo ícone.
acoes.baixarCalendario = () => {
  const url = new URL(CALENDARIO);
  if (noNavegador()) return void (location.href = url.href);
  if (/android/i.test(navigator.userAgent)) return void (location.href = `intent://${url.host}${url.pathname}#Intent;scheme=https;package=com.android.chrome;end`);
  if (!/iphone|ipad|ipod/i.test(navigator.userAgent)) return void window.open(url.href, '_blank');
  janela('Baixar o calendário', `<p>Abra o <b>Safari</b> neste endereço:</p><p><b>${esc(url.host + url.pathname)}</b></p><p>Toque em <b>Compartilhar</b> e em <b>Adicionar à Tela de Início</b>.</p>`);
};
// Uma tela só: o calendário e, logo abaixo, tudo o que a aba Clientes faz.
if (window.SO_CALENDARIO) {
  for (const nomes of [ABAS, ICONES]) Object.keys(nomes).forEach(k => delete nomes[k]);
  Object.assign(ABAS, { calendario: 'Calendário', clientes: 'Clientes' });
  Object.assign(ICONES, { calendario: '📅', clientes: '👥' });
  const bloqueada = () => `<div class="card"><b>A Agenda é comprada à parte</b><p>Ela ainda não está liberada para esta conta.</p></div>`;
  // Quem abriu pelo endereço antigo (dentro do app) é levado para o novo em vez de tentar instalar ali.
  const antigo = location.hostname === 'meu-role-financeiro.web.app';
  const instalar = () => !noNavegador() ? '' : antigo ? botao('baixarCalendario', '', '📲 Instalar o calendário', 'zap')
    : cartaoInstalar(false).replace('Instalar o app', 'Instalar o calendário');
  const clientes = telas.clientes;
  telas.calendario = () => agendaPaga() ? instalar() + calendario() : bloqueada();
  telas.clientes = () => agendaPaga() ? clientes() : bloqueada();
  aba = 'calendario';
}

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
  return '';
}
// Convite para quem ainda não cadastrou: fica no alto, abaixo do aviso de instalar.
function conviteSalario() {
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

/* ---------- avisos (o sino ao lado da saudação) ---------- */
const TIPOS_AVISO = [['contas', 'Contas a pagar'], ['faturas', 'Fatura do cartão'], ['salario', 'Salário para confirmar'], ['clientes', 'Clientes'], ['saldo', 'Saldo que não cobre'], ['mes', 'Finalizar o mês']];
var ICONE_AVISO = { contas: '🧾', faturas: '💳', salario: '💼', clientes: '👤', saldo: '⚠️', mes: '📅' };
function avisosDesligados() { return (localStorage.getItem('meucaixa.semAvisos') || '').split(','); }
var faltaNoSaldo = 0;

// Cada aviso: tipo, se é urgente, texto, detalhe, valor e a aba que resolve.
function listaAvisos() {
  const lista = [], h = hoje(), esteMes = h.slice(0, 7), prazo = diasAviso(), inicioUso = (db.saldosAplicados || h).slice(0, 7);
  const outroMes = n => somaMes(esteMes + '-01', n).slice(0, 7);
  const add = (tipo, ruim, titulo, detalhe, valor, aba, ordem) => lista.push({ tipo, ruim, titulo, detalhe, valor, aba, ordem });
  const vencimento = (tipo, nome, venc, valor) => {
    const n = diasAte(venc);
    if (n > prazo) return;
    add(tipo, n < 0, nome, n < 0 ? 'atrasada ' + emQuanto(venc) : 'vence ' + emQuanto(venc), valor, 'contas', venc);
  };
  pendentesAnteriores().forEach(x => vencimento(x.fatura ? 'faturas' : 'contas', x.nome, x.venc, x.valor));
  [mesAtivo(), proximoMes(mesAtivo())].forEach(m => {
    contasDoMes(m).filter(c => !c.pago && !c.outra).forEach(c => vencimento('contas', c.nome, c.venc, valorConta(achar('contas', c.id), c.venc, h)));
    CARTOES.forEach(n => { const v = faturaAberta(m, n); if (v) vencimento('faturas', 'Fatura ' + n, `${m}-${String(VENCE).padStart(2, '0')}`, v); });
  });
  const fecha = `${esteMes}-${String(FECHA).padStart(2, '0')}`, paraFechar = diasAte(fecha);
  if (paraFechar === 0 || paraFechar === 1) CARTOES.forEach(n => {
    const v = soma(doCartao(esteMes, n));
    if (v) add('faturas', false, 'Fatura ' + n, 'fecha ' + emQuanto(fecha), v, 'contas', fecha);
  });
  db.lanc.filter(x => x.salario && !x.recebido && x.data <= h).forEach(x => add('salario', false, 'Salário', 'confirme se caiu', x.valor, 'inicio', x.data));
  (agendaPaga() ? db.trabalhos : []).forEach(t => {
    const falta = t.total - recebido(t), n = diasAte(t.data);
    if (falta > 0 && n <= 1) add('clientes', false, t.cliente, n === 1 ? 'agendado para amanhã' : n === 0 ? 'agendado para hoje' : 'ainda não pagou tudo', falta, 'clientes', t.data);
  });
  if (faltaNoSaldo < 0) add('saldo', true, 'O saldo não cobre o mês', 'falta para pagar tudo', -faltaNoSaldo, 'inicio', h);
  const passado = outroMes(-1);
  if (passado >= inicioUso && !db.fechados[passado]) add('mes', false, `Finalize ${nomeMes(passado).split(' ')[0]}`, 'o mês já acabou', null, 'inicio', h);
  const fora = avisosDesligados();
  return lista.filter(a => !fora.includes(a.tipo)).sort((a, b) => b.ruim - a.ruim || (a.tipo === 'clientes') - (b.tipo === 'clientes') || a.ordem.localeCompare(b.ordem));
}

// O sino fica no alto, ao lado do botão de voltar ao mês atual, em todas as abas.
function anotaSaldo(resto) { faltaNoSaldo = Math.min(0, resto); }
function pintaSino() {
  let botaoSino = $('.topo .sino');
  if (!botaoSino) {
    botaoSino = Object.assign(document.createElement('button'), { type: 'button', className: 'sino' });
    botaoSino.dataset.a = 'verAvisos';
    $('.topo .mes [data-a=mesAtual]').before(botaoSino);
  }
  const n = listaAvisos().length;
  // Número no ícone do app, nos aparelhos que permitem.
  (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {});
  botaoSino.setAttribute('aria-label', n ? n + (n > 1 ? ' avisos' : ' aviso') : 'Sem avisos');
  botaoSino.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9M10 20.5a2.2 2.2 0 0 0 4 0"/></svg>${n ? `<b>${n > 9 ? '9+' : n}</b>` : ''}`;
}

acoes.verAvisos = () => {
  const lista = listaAvisos(), f = $('#form');
  f.oninput = null;
  f.onsubmit = e => e.preventDefault();
  f.innerHTML = `<h3 tabindex="-1" autofocus>Avisos</h3><div class="lista-avisos">${lista.map((a, i) => `<button type="button" class="${a.ruim ? 'ruim' : ''}" data-a="irAviso" data-v="${a.aba}" style="animation-delay:${i * 50}ms">
    <em>${ICONE_AVISO[a.tipo]}</em><span>${esc(a.titulo)}<small>${a.detalhe}</small></span>${a.valor == null ? '' : `<b>${a.tipo === 'saldo' ? saldoBR(a.valor) : brl(a.valor)}</b>`}</button>`).join('') || '<p>Nada para avisar agora. 👍</p>'}</div>
    <div class="acoes"><button type="button" data-a="escolherAvisos">O que avisar</button><button type="button" class="ok" data-a="fechar">Fechar</button></div>`;
  $('#modal').showModal();
};
acoes.irAviso = aba => { $('#modal').close(); acoes.aba(aba); };
acoes.escolherAvisos = () => {
  const fora = avisosDesligados();
  $('#modal').close();
  abrir('O que avisar', TIPOS_AVISO.map(([k, nome]) => `<label class="marca"><input type="checkbox" name="${k}" ${fora.includes(k) ? '' : 'checked'}> <span>${nome}</span></label>`).join(''), d => {
    localStorage.setItem('meucaixa.semAvisos', TIPOS_AVISO.map(x => x[0]).filter(k => !d[k]).join(','));
    desenhar();
  });
};

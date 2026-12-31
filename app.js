'use strict';
const CHAVE = 'meucaixa.v1';
const vazio = () => ({ lanc: [], contas: [], trabalhos: [], limites: [], metas: [], fixos: [], fechados: {} });
const CATS = {
  entrada: { pessoal: ['Outros'], estudio: ['Serviço', 'Tatuagem', 'Sinal'] },
  saida: {
    pessoal: ['Mercado', 'Moradia', 'Contas da casa', 'Transporte', 'Alimentação', 'Lanches e besteiras', 'Saúde', 'Lazer', 'Assinaturas', 'Outros'],
    estudio: ['Material', 'Aluguel do estúdio', 'Equipamento', 'Divulgação', 'Assinaturas', 'Impostos', 'Outros']
  }
};
const CATS_BASE = JSON.parse(JSON.stringify(CATS));
const MEIOS = { digital: 'Digital', fisico: 'Físico' };
// Lançamentos sem nome de cartão contam como o primeiro.
// Nomes e datas vêm de db.config (tela "Personalizar"); a lista é preenchida por aplicarConfig.
const CARTOES = ['Meu cartão'];
const cartaoDe = l => CARTOES.length > 1 && l.cartao === CARTOES[1] ? CARTOES[1] : CARTOES[0];
const AREAS = { tudo: 'Tudo', pessoal: 'Pessoal', estudio: 'Estúdio' };
const ICONES = { inicio: '🏠', lanc: '📋', cartao: '💳', contas: '🧾', clientes: '👥' };
const ABAS = { inicio: 'Início', lanc: 'Extrato', cartao: 'Cartão', contas: 'Contas', clientes: 'Clientes' };

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
let mascarar = false;
const brl = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// O olho esconde só os saldos; contas e gastos continuam à mostra.
const saldoBR = c => mascarar ? 'R$ ••••' : brl(c);
const soma = l => l.reduce((s, x) => s + x.valor, 0);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoje = () => iso(new Date());
const dataBR = s => s.split('-').reverse().join('/');
// Mesma data n meses depois; dia 31 vira o último dia do mês curto.
function somaMes(data, n, dia) {
  const [a, m, d] = data.split('-').map(Number);
  const ultimo = new Date(a, m + n, 0).getDate();
  return iso(new Date(a, m - 1 + n, Math.min(dia || d, ultimo)));
}
// "1.234,56", "1234,56", "1234.56" -> centavos; NaN se inválido.
function centavos(txt) {
  let s = String(txt).replace(/[R$\s]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : NaN;
}
// "3" = compra nova em 3 vezes; "2/3" = está na 2ª de 3. Devolve [atual, total] ou null.
function lerParcelas(txt) {
  const m = /^\s*(\d{1,2})\s*(?:\/\s*(\d{1,2})\s*)?$/.exec(txt);
  if (!m) return null;
  const atual = m[2] ? Number(m[1]) : 1, n = Number(m[2] || m[1]);
  return atual >= 1 && atual <= n && n <= 72 ? [atual, n] : null;
}
const paraCampo = c => c ? (c / 100).toFixed(2).replace('.', ',') : '';

let db = vazio();
try { db = { ...vazio(), ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; }
catch { alert('Não consegui ler os dados salvos. Restaure um backup no fim da aba Início.'); }
let aba = 'inicio', mes = hoje().slice(0, 7);
// Movimentação ou Cartão: o botão Extrato volta para a opção em que você estava.
let extrato = localStorage.getItem('meucaixa.extrato') === 'cartao' ? 'cartao' : 'lanc';
// A aba Contas abre no mês seguinte ao de hoje, como a fatura aberta na aba Cartão.
const mesSeguinte = () => somaMes(hoje().slice(0, 7) + '-01', 1).slice(0, 7);
let mesContas = '';
// A lista da outra pessoa fica fechada até tocar na setinha, e continua aberta depois de marcar uma conta.
let outraAberta = false;
// A lista do meu saldo começa aberta e fecha pela mesma setinha.
let minhaAberta = true;

// Nome antigo da marca, ainda presente em dados salvos antes da troca.
const ANTIGA = String.fromCharCode(108, 101, 116, 105, 99, 105, 97);

// Quem compra o app começa com nomes neutros. Quem já tinha dados mantém os que usava.
const temDados = () => ['lanc', 'contas', 'trabalhos', 'fixos'].some(k => db[k]?.length);
// Dados antigos sem configuração: os nomes dos cartões vêm do que já foi lançado neles.
const configInicial = () => {
  const [cartao1 = 'Meu cartão', cartao2 = ''] = new Set(db.lanc.map(l => l.cartao).filter(Boolean));
  return { cartao1, cartao2, pessoa: '', trabalho: temDados() ? 'Estúdio' : 'Trabalho', fecha: 10, vence: 17 };
};
function aplicarConfig() {
  // A marca "quem paga" das contas já teve outro nome: converte o que veio salvo, da nuvem ou de um backup.
  for (const conta of db.contas) if (ANTIGA in conta) { conta.outra = conta[ANTIGA]; delete conta[ANTIGA]; }
  const c = db.config ||= configInicial();
  CARTOES.splice(0, CARTOES.length, ...[c.cartao1, c.cartao2].filter(Boolean));
  AREAS.estudio = c.trabalho;
  FECHA = c.fecha;
  VENCE = c.vence;
  const estudio = c.trabalho === 'Estúdio';
  // Categorias do app mais as criadas em Ajustes; "Outros" fica por último.
  for (const [t, areas] of Object.entries(CATS_BASE)) for (const [a, base] of Object.entries(areas)) {
    const todas = [...base, ...(db.categorias?.[t]?.[a] || [])];
    CATS[t][a] = [...todas.filter(x => x !== 'Outros'), ...todas.filter(x => x === 'Outros')];
  }
  if (!estudio) CATS.entrada.estudio = CATS.entrada.estudio.filter(x => x !== 'Tatuagem');
  if (!estudio) CATS.saida.estudio[CATS.saida.estudio.indexOf('Aluguel do estúdio')] = 'Aluguel';
  window.aplicarTema?.();
}

// Já deixa lançados os próximos 12 meses; a janela anda sozinha com o tempo.
function gerarFixos() {
  let criou = false;
  const ate = somaMes(hoje(), 12);
  for (const f of db.fixos) {
    let data;
    while ((data = somaMes(f.inicio, f.n)) <= ate || f.n === 0) {
      db.lanc.push({ id: uid(), ...f.base, fixoId: f.id, data });
      f.n++;
      criou = true;
    }
  }
  return criou;
}
function salvar() {
  gerarFixos();
  try { localStorage.setItem(CHAVE, JSON.stringify(db)); }
  catch { alert('Não foi possível salvar. O armazenamento do navegador está cheio ou bloqueado.'); }
  window.aoSalvar?.();
  desenhar();
}

const doMes = m => db.lanc.filter(l => l.data.startsWith(m));
const tipoDe = (l, t) => l.filter(x => x.tipo === t);
// Dinheiro até hoje; o ajuste inicial só entra na visão que junta tudo.
const saldoAte = lista => {
  // Com o mês anterior finalizado antes da hora, o mês em andamento já conta inteiro.
  const adiantado = mesAtivo() > hoje().slice(0, 7);
  const l = lista.filter(x => x.data <= hoje() || (adiantado && x.data.slice(0, 7) <= mesAtivo()));
  return soma(tipoDe(l, 'entrada')) + soma(tipoDe(l, 'recebe')) - soma(tipoDe(l, 'saida')) - soma(tipoDe(l, 'fatura')) - soma(tipoDe(l, 'manda'));
};
// Lançamentos antigos, sem o campo, contam como digital.
// Compra no cartão (meio 'cartao') só tira dinheiro quando a fatura é paga (tipo 'fatura').
// 'fora' = pago com outro dinheiro: não mexe em saldo nem em saídas.
const meioDe = l => ['fisico', 'cartao', 'fora'].includes(l.meio) ? l.meio : 'digital';
// Fatura chamada pelo mês em que vence. Compra no dia do fechamento já vai para a seguinte.
let FECHA = 10, VENCE = 17;
const faturaDe = data => somaMes(data.slice(0, 7) + '-01', Number(data.slice(8)) >= FECHA ? 1 : 0).slice(0, 7);
let mesFatura = faturaDe(hoje());
// Saídas = dinheiro que saiu mesmo: digital, físico e pagamento de fatura. Compra no cartão fica de fora.
const saidas = l => soma(l.filter(x => (x.tipo === 'saida' && x.meio !== 'cartao' && x.meio !== 'fora') || x.tipo === 'fatura'));
const comprasCartao = m => db.lanc.filter(l => l.meio === 'cartao' && faturaDe(l.data) === m);
const doCartao = (m, nome) => comprasCartao(m).filter(x => cartaoDe(x) === nome);
const faturaPaga = (m, nome) => soma(db.lanc.filter(l => l.tipo === 'fatura' && l.faturaMes === m && cartaoDe(l) === nome));
const faturaAberta = (m, nome) => Math.max(0, soma(doCartao(m, nome)) - faturaPaga(m, nome));
const AJUSTE = { digital: 'inicial', fisico: 'inicialFisico' };
const movimento = meio => saldoAte(db.lanc.filter(l => meioDe(l) === meio));
const saldoDe = meio => movimento(meio) + (db[AJUSTE[meio]] || 0);
const ajustar = (meio, valor) => db[AJUSTE[meio]] = valor - movimento(meio);
// Desconto só para quem paga antes do dia do vencimento.
const valorConta = (c, venc, data) => c.desconto && data < venc ? Math.round(c.valor * (100 - c.desconto) / 100) : c.valor;
// Só as contas em aberto do mês atual; meses anteriores ficam na aba Contas.
const proximoMes = m => somaMes(m + '-01', 1).slice(0, 7);
function mesAtivo() {
  let m = hoje().slice(0, 7);
  while (db.fechados[m]) m = proximoMes(m);
  return m;
}
// Com quanto um mês finalizado terminou. Lançar ou pagar depois do fechamento muda o valor; o lápis (ajuste de hoje) não.
function fimDoMes(m, meio) {
  const f = db.fechados[m], ate = saldoAte(db.lanc.filter(x => meioDe(x) === meio && x.data.slice(0, 7) <= m));
  f.base ??= {};
  f.base[meio] ??= f[meio] - ate; // mês finalizado antes desta versão: vale o que foi guardado
  return f.base[meio] + ate;
}
// Lançamento novo nunca cai em mês finalizado: vai para o primeiro dia do mês que está aberto.
// Compra no cartão fica na data dela, que é o que decide a fatura.
const dataAberta = data => db.fechados[data.slice(0, 7)] ? (mesAtivo() === hoje().slice(0, 7) ? hoje() : mesAtivo() + '-01') : data;
const nomeMes = m => new Date(m + '-01T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
function contasAbertas() {
  const atual = mesAtivo();
  return contasDoMes(atual).filter(c => !c.pago).map(c => ({ ...c, mesRef: atual, valor: valorConta(c, c.venc, hoje()) }));
}
const recebido = t => soma(db.lanc.filter(l => l.trabalhoId === t.id));
const pagamento = (c, m) => db.lanc.find(l => l.contaId === c.id && l.contaMes === m);
const posicao = c => { const i = db.ordemContas?.indexOf(c.id) ?? -1; return i < 0 ? 1e6 : i; };
const contasDoMes = m => db.contas.filter(c => c.repete ? m >= c.inicio && (!c.fim || m <= c.fim) : m === c.inicio)
  .map(c => ({ ...c, venc: somaMes(m + '-01', 0, c.dia), pago: pagamento(c, m) }))
  .sort((a, b) => posicao(a) - posicao(b) || a.venc.localeCompare(b.venc));
// Dinheiro ao lado do saldo: um saco a cada R$ 1.000 (até 10) e o restante em pilhas de moedinhas na frente, uma a cada R$ 50.
// Abaixo de R$ 1.000 são só moedas, em quatro pilhas.
function moedas(centavosSaldo) {
  if (centavosSaldo <= 0) return '';
  let ordem = 0;
  const moeda = (x, y, escala = 1) => `<g transform="translate(${x} ${y}) scale(${escala})"><g class="moeda" style="animation-delay:${ordem++ * 35}ms">
    <path d="M-15 0v6a15 5 0 0 0 30 0v-6z" fill="#a87c25"/><ellipse rx="15" ry="5" fill="#f2d585" stroke="#a87c25" stroke-width=".8"/><ellipse rx="8" ry="2.6" fill="none" stroke="#c99b3a" stroke-width="1"/></g></g>`;
  const saco = (x, y, escala) => `<g transform="translate(${x} ${y}) scale(${escala})"><g class="moeda" style="animation-delay:${ordem++ * 140}ms">
    <path d="M-12 -52C-36 -36 -38 0 -17 0H17C38 0 36 -36 12 -52z" fill="#c99a57" stroke="#6f5026" stroke-width="1.6"/>
    <path d="M-12 -55L-19 -70Q-9 -63 0 -71Q9 -63 19 -70L12 -55z" fill="#d8ad6a" stroke="#6f5026" stroke-width="1.6"/>
    <rect x="-13.5" y="-57" width="27" height="6" rx="3" fill="#8a5a24"/>
    <text y="-13" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="30" fill="#6f5026">$</text></g></g>`;
  // n moedas divididas em quatro pilhas, as do meio um pouco mais altas.
  const pilhas = (n, x, passo, y, escala) => [0, 1, 2, 3].map(p => {
    const partes = [0, .22, .55, .82, 1];
    return Array.from({ length: Math.round(n * partes[p + 1]) - Math.round(n * partes[p]) },
      (_, i) => moeda(x + p * passo, y - i * 6 * escala, escala)).join('');
  }).join('');
  let desenho = '';
  if (centavosSaldo >= 100000) {
    const sacos = Math.min(10, Math.floor(centavosSaldo / 100000));
    const porFileira = sacos <= 2 ? 2 : sacos <= 6 ? 3 : 4, escala = sacos <= 2 ? 1.15 : sacos <= 3 ? .86 : sacos <= 6 ? .8 : .66;
    const fileiras = Math.ceil(sacos / porFileira);
    // Desenha a fileira de trás primeiro, para a da frente ficar por cima.
    for (let f = fileiras - 1; f >= 0; f--) {
      const qtd = Math.min(porFileira, sacos - f * porFileira), passo = Math.min(56 * escala, (146 - 72 * escala) / (porFileira - 1));
      for (let k = 0; k < qtd; k++) desenho += saco(65 + (k - (qtd - 1) / 2) * passo, 122 - f * 40 * escala, escala);
    }
    desenho += pilhas(Math.round((centavosSaldo % 100000) / 5000), 29, 24, 129, .72);
  } else desenho = pilhas(Math.max(1, Math.round(centavosSaldo / 5000)), 17, 32, 123, 1);
  return `<svg class="moedas" viewBox="-8 0 146 136" aria-hidden="true">${desenho}</svg>`;
}
const barra = (v, max) => `<div class="barra"><i class="${v > max ? 'estourou' : ''}" style="width:${max ? Math.min(100, v / max * 100) : 0}%"></i></div>`;
const nada = t => `<p class="vazio">${t}</p>`;
const botao = (a, id, txt, cls = '') => `<button class="${cls}" data-a="${a}" data-id="${esc(id)}">${txt}</button>`;

const num = c => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
// Lançamentos em forma de planilha; tocar na linha abre para editar ou apagar.
const itensAbertos = new Set();
// Compra lançada pela nota: a setinha mostra o que veio nela.
const seta = l => l.itens?.length ? `<button type="button" class="seta" data-a="verItens" data-id="${esc(l.id)}" aria-label="Ver itens da nota">${itensAbertos.has(l.id) ? '▾' : '▸'}</button> ` : '';
const linhasItens = l => itensAbertos.has(l.id) ? (l.itens || []).map(i => `<tr class="do-item"><td></td><td class="item">${esc(i.nome)}</td>${aba === 'lanc' ? '' : '<td></td>'}<td class="n">${i.valor ? brl(i.valor) : ''}</td>${aba === 'lanc' ? '' : '<td></td>'}</tr>`).join('') : '';
function planilha(lista, total = saidas(lista)) {
  // Só no Extrato: lixeira em cada linha, para apagar sem abrir o lançamento.
  const lixo = aba === 'lanc';
  const linhas = lista.map(l => {
    const ent = l.tipo === 'entrada';
    const grupo = l.parcelas ? db.lanc.filter(x => x.grupo === l.grupo) : [];
    const meio = meioDe(l) === 'cartao' ? esc(cartaoDe(l)) : MEIOS[meioDe(l)];
    return `<tr data-a="${l.tipo === 'fatura' ? 'apagarLanc' : 'editarLanc'}" data-id="${esc(l.id)}">
      <td>${dataBR(l.data).slice(0, 5)}</td>
      <td class="item">${seta(l)}${esc(l.desc || l.cat)}<small>${l.area ? AREAS[l.area] + ' · ' : ''}${meio}</small></td>
      ${lixo ? '' : `<td>${l.parcelas ? l.parcela + '/' + l.parcelas : l.fixoId ? 'Fixo' : ''}</td>`}
      <td class="n ${ent ? 'pos' : ''}">${ent ? '+' : ''}${brl(l.valor)}</td>
      ${lixo ? '' : `<td class="n">${l.parcelas ? brl(soma(grupo) + l.antes) : ''}</td>`}${lixo ? `<td class="lixo"><button data-a="apagarLanc" data-id="${esc(l.id)}" title="Apagar" aria-label="Apagar">🗑️</button></td>` : ''}</tr>` + (lixo ? linhasItens(l).replaceAll('</tr>', '<td></td></tr>') : linhasItens(l));
  }).join('');
  return `<table class="planilha"><thead><tr><th>Data</th><th>Gasto</th>${lixo ? '' : '<th>Parc.</th>'}<th class="n">Valor</th>${lixo ? '<th></th>' : '<th class="n">Total</th>'}</tr></thead>
    <tbody>${linhas}</tbody><tfoot><tr><td colspan="${lixo ? 2 : 3}">Soma dos gastos</td><td class="n">${brl(total)}</td><td></td></tr></tfoot></table>
    <small>Toque numa linha para editar ou apagar.</small>`;
}

const mesesEntre = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
// Cada cartão tem sua planilha completa e seu botão de fatura.
function colunaCartao(nome, m) {
  // Avulsos primeiro, depois os fixos e os parcelados juntos no fim; dentro de cada grupo, os mais novos antes.
  const grupo = l => l.parcelas ? 2 : l.fixoId ? 1 : 0;
  const c = doCartao(m, nome).reverse().sort((a, b) => grupo(a) - grupo(b) || b.data.localeCompare(a.data));
  const aberta = faturaAberta(m, nome);
  const pagar = c.length ? `<div class="pagar"><button class="${aberta ? '' : 'paga'}" data-a="pagarFatura" data-v="${esc(nome)}">${aberta ? 'Fatura paga' : '✓ Fatura paga'}</button></div>` : '';
  const linhas = c.map(l => {
    const total = l.parcelas ? soma(db.lanc.filter(x => x.grupo === l.grupo)) + l.antes : 0;
    const extra = l.parcelas ? `${l.parcela}/${l.parcelas} · total ${brl(total)}` : l.fixoId ? 'Fixo' : '';
    return `<tr data-a="editarLanc" data-id="${esc(l.id)}"><td class="item"><small>${dataBR(l.data).slice(0, 5)}</small>${esc(l.desc || l.cat)}${extra ? `<small>${extra}</small>` : ''}</td><td class="n">${brl(l.valor)}</td></tr>`;
  }).join('');
  return `<div><h2>${nome}<br>${brl(soma(c))}</h2>${pagar}${c.length ? planilha(c, soma(c)) : nada('Nenhum gasto.')}</div>`;
}
// O ícone sai do nome da conta, sem acento; vale a primeira regra que combinar.
const ICONES_CONTA = [
  [/\bmoto/, '🏍️'], [/carro|veiculo|ipva|detran|licenciamento/, '🚗'], [/gasolina|combustivel|\bposto/, '⛽'], [/onibus|metro|passagem|transporte/, '🚌'],
  [/internet|wi-?fi|fibra/, '🌐'], [/celular|telefone|\bchip\b|\bvivo\b|\bclaro\b|\btim\b|\boi\b/, '📱'], [/\bluz\b|energia|eletric|enel|cemig|cpfl/, '💡'],
  [/agua|saneamento|sabesp|copasa/, '💧'], [/\bgas\b|botijao/, '🔥'], [/aluguel|condominio|\bcasa\b|moradia|financiamento|iptu/, '🏠'],
  [/netflix|prime video|disney|\bhbo|globoplay|streaming|\btv\b/, '📺'], [/spotify|deezer|musica/, '🎵'], [/\bjogo|game|xbox|playstation|steam/, '🎮'],
  [/jiu|judo|karate|taekwondo|capoeira|kimono|kung ?fu/, '🥋'], [/boxe|muay|\bmma\b|\bluta/, '🥊'], [/academia|\bgym\b|crossfit|pilates/, '🏋️'], [/dentista|odonto/, '🦷'], [/saude|medico|unimed|hapvida|plano/, '🏥'], [/farmacia|remedio/, '💊'],
  [/escola|faculdade|curso|mensalidade|colegio/, '🎓'], [/creche|\bfilh|bebe|fralda/, '🍼'], [/\bpet\b|racao|veterinari|cachorro|\bgato/, '🐾'],
  [/mercado|feira|compras/, '🛒'], [/lanche|ifood|pizza|restaurante|marmita/, '🍔'], [/roupa|\bloja|calcado|tenis/, '👕'], [/cabelo|salao|barbe|unha|estetica/, '💇'],
  [/cartao|fatura|nubank|inter\b|\bitau|bradesco|santander/, '💳'], [/emprestimo|parcela|divida|\bbanco|caixa/, '🏦'], [/seguro/, '🛡️'],
  [/\bdas\b|\bmei\b|imposto|taxa|\binss|contador/, '🧾'], [/estudio|tatua|material|tinta|agulha/, '🎨'], [/icloud|google|armazenamento|nuvem|\bapp\b|assinatura/, '☁️'],
  [/igreja|dizimo|oferta/, '⛪'], [/presente|aniversario/, '🎁'], [/viagem|passeio|ferias/, '✈️']
];
const emojiConta = nome => { const n = semAcento(nome); return ICONES_CONTA.find(([r]) => r.test(n))?.[1] || '📄'; };
// O ícone escolhido na conta vale mais que o do nome.
const diasAviso = () => Number(localStorage.getItem('meucaixa.aviso')) || 3;
const escalaLetra = () => document.documentElement.classList.contains('letra-grande') ? 1.15 : 1;
const iconeDe = c => c.icone || emojiConta(c.nome);
const escolhaIcone = atual => `<fieldset class="icones-conta"><legend>Ícone</legend>${['', ...new Set([...ICONES_CONTA.map(x => x[1]), '📄'])]
  .map(i => `<label><input type="radio" name="icone" value="${i}" ${i === (atual || '') ? 'checked' : ''}><span>${i || 'Auto'}</span></label>`).join('')}</fieldset>`;
function itemConta(c) {
  const comDesconto = !c.pago && c.desconto && hoje() < c.venc;
  const aviso = !c.pago && c.desconto ? `<small>${c.desconto}% de desconto pagando antes de ${dataBR(c.venc)}${comDesconto ? '' : ' (prazo passou)'}</small>` : '';
  const parcela = c.repete && c.fim ? `<small class="data">Parcela ${mesesEntre(c.inicio, c.venc) + 1} de ${mesesEntre(c.inicio, c.fim) + 1} · termina em ${c.fim.slice(5)}/${c.fim.slice(0, 4)}</small>` : '';
  const atrasada = !c.pago && c.venc < hoje();
  const falta = Math.round((new Date(c.venc + 'T12:00') - new Date(hoje() + 'T12:00')) / 864e5);
  const quando = c.pago ? 'Paga' : atrasada ? `Atrasada há ${-falta} ${falta === -1 ? 'dia' : 'dias'}` : falta === 0 ? 'Vence hoje' : falta === 1 ? 'Vence amanhã' : `Vence em ${falta} dias`;
  return `<div class="card conta ${c.pago ? 'st-paga' : atrasada ? 'st-atrasada' : falta <= diasAviso() ? 'st-perto' : ''}" data-conta="${esc(c.id)}" data-mes="${esc(c.mesRef || mesContas)}" data-pago="${esc(c.pago?.id || '')}"><div class="linha"><div><span class="emoji">${iconeDe(c)}</span> ${esc(c.nome)}
    <small class="${atrasada ? 'neg' : ''}">${quando} · ${dataBR(c.venc)} · ${AREAS[c.area] || ''}</small>${parcela}${aviso}</div>
    <b class="valor">${brl(c.pago ? c.pago.valor : valorConta(achar('contas', c.id), c.venc, hoje()))}</b></div>
    <div class="acoes icones">${c.pago
      ? `<button class="paga" data-a="desfazerConta" data-id="${esc(c.pago.id)}" title="Paga (toque para desfazer)" aria-label="Desfazer pagamento">✓</button>`
      : `<button data-a="pagarConta" data-id="${esc(c.id)}" data-v="${esc(c.mesRef || mesContas)}" title="Marcar como paga" aria-label="Marcar como paga">✓</button>`}</div></div>`;
}

/* ---------- lembrete de conta na Agenda do Google ---------- */
// Dia inteiro no vencimento, aviso às 9h da véspera. Conta de todo mês vira evento que se repete.
function lembrete(c) {
  const dia = somaMes(c.inicio + '-01', 0, c.dia);
  const amanha = new Date(dia + 'T12:00');
  amanha.setDate(amanha.getDate() + 1);
  // Dia 29, 30 ou 31 cai no último dia dos meses curtos.
  const quais = c.dia > 28 ? `${Array.from({ length: c.dia - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1` : c.dia;
  const ate = c.fim ? `;UNTIL=${somaMes(c.fim + '-01', 0, c.dia).replaceAll('-', '')}` : '';
  return { pronto: {
    status: 'confirmed', summary: 'Vence: ' + c.nome, description: 'Meu Rolê Financeiro · ' + brl(c.valor),
    start: { date: dia }, end: { date: iso(amanha) },
    recurrence: c.repete ? [`RRULE:FREQ=MONTHLY;BYMONTHDAY=${quais}${ate}`] : [],
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 900 }] }
  } };
}

/* ---------- gráfico de rosca ---------- */
const COR_CAT = ['#e2c275', '#5fd9a0', '#ff8a80', '#7cc4ff', '#c79bff', '#ffb066', '#7fe0e0', '#f08fc0', '#b6d35f', '#9fb4c7'];
function rosca(ordem, total) {
  let ja = 0;
  const fatias = ordem.map(([, v], i) => `${COR_CAT[i % COR_CAT.length]} ${ja / total * 100}% ${(ja += v) / total * 100}%`);
  return `<div class="rosca" role="img" aria-label="Divisão dos gastos por categoria" style="background:conic-gradient(${fatias.join(',')})"></div>`;
}

// No dia do fechamento a fatura vira uma conta a pagar. Não é gravada: sai das compras do cartão.
function faturasDoMes(m) {
  const dia = d => `${m}-${String(d).padStart(2, '0')}`;
  if (hoje() < dia(FECHA)) return [];
  return CARTOES.map(nome => {
    const total = soma(doCartao(m, nome)), aberta = faturaAberta(m, nome);
    return total && { fatura: m, cartao: nome, nome: 'Fatura ' + nome, venc: dia(VENCE), valor: aberta || total, pago: aberta ? null : { valor: total } };
  }).filter(Boolean);
}
function itemFatura(f) {
  const falta = diasAte(f.venc), atrasada = !f.pago && falta < 0;
  const quando = f.pago ? 'Paga' : atrasada ? `Atrasada há ${-falta} ${falta === -1 ? 'dia' : 'dias'}` : falta === 0 ? 'Vence hoje' : falta === 1 ? 'Vence amanhã' : `Vence em ${falta} dias`;
  return `<div class="card conta-fatura ${f.pago ? 'st-paga' : atrasada ? 'st-atrasada' : falta <= diasAviso() ? 'st-perto' : ''}" data-a="verFatura" data-v="${f.fatura}"><div class="linha"><div><span class="emoji">💳</span> ${esc(f.nome)}
    <small class="${atrasada ? 'neg' : ''}">${quando} · ${dataBR(f.venc)} · fatura fechada</small></div>
    <b class="valor">${brl(f.valor)}</b></div>
    <div class="acoes icones"><button class="${f.pago ? 'paga' : ''}" data-a="pagarFaturaConta" data-v="${f.fatura}" data-id="${esc(f.cartao)}" title="${f.pago ? 'Paga (toque para desfazer)' : 'Marcar como paga'}" aria-label="${f.pago ? 'Desfazer pagamento' : 'Marcar como paga'}">✓</button></div></div>`;
}

// Faixa de números no alto das abas.
const resumo = itens => `<div class="card resumo">${itens.map(([rotulo, v, cls = '']) => `<div><small>${rotulo}</small><b class="${cls}">${v}</b></div>`).join('')}</div>`;
const diasAte = d => Math.round((new Date(d + 'T12:00') - new Date(hoje() + 'T12:00')) / 864e5);
const emQuanto = d => { const n = diasAte(d); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n > 0 ? `em ${n} dias` : `há ${-n} dias`; };
let filtro = 'tudo';

const telas = {
  inicio() {
    // O saldo aparece em todos os meses; mês finalizado mostra como ficou no fechamento.
    const esteMes = mesAtivo(), agora = mes === esteMes, fechado = db.fechados[mes];
    const semSaldo = mes > esteMes || mes < (db.saldosAplicados || hoje()).slice(0, 7);
    const l = mes > esteMes ? [] : doMes(mes), ent = soma(tipoDe(l, 'entrada')), sai = saidas(l);
    // Mês que já passou mostra o dinheiro como ficou no fim dele.
    const saldoNoMes = meio => fechado ? fimDoMes(mes, meio) : saldoDe(meio) - saldoAte(db.lanc.filter(x => meioDe(x) === meio && x.data.slice(0, 7) > mes));
    const digital = saldoNoMes('digital'), fisico = saldoNoMes('fisico'), saldo = digital + fisico;
    const guardado = agora ? db.metas.reduce((s, m) => s + m.guardado, 0) : 0;
    const abertas = agora ? contasAbertas() : [], aPagar = soma(abertas.filter(c => !c.outra));
    const aReceber = agora ? db.trabalhos.reduce((s, t) => s + Math.max(0, t.total - recebido(t)), 0) : 0;
    const livre = saldo - guardado - aPagar;
    const linha = (rotulo, v, cls = '') => `<div class="linha"><span>${rotulo}</span><b class="valor ${cls}">${v}</b></div>`;
    const meses = [-5, -4, -3, -2, -1, 0].map(n => somaMes(mes + '-01', n).slice(0, 7)).map(m => {
      const x = doMes(m);
      return { m, e: soma(tipoDe(x, 'entrada')), s: saidas(x) };
    });
    const max = Math.max(1, ...meses.flatMap(x => [x.e, x.s]));
    const cats = {};
    // Parcela de financiamento (conta com mês final) não é gasto de categoria.
    const gastos = tipoDe(l, 'saida').filter(x => !(x.contaId && achar('contas', x.contaId)?.fim));
    gastos.forEach(x => cats[x.cat] = (cats[x.cat] || 0) + x.valor);
    const ordem = Object.entries(cats).sort((a, b) => b[1] - a[1]);

    // No mês em andamento: o que ainda falta pagar nele, de contas suas e dos dois cartões (baixa a cada visto).
    // Mês que ainda não chegou já mostra o que está comprometido nele.
    const futuro = mes > esteMes, previsao = agora || futuro;
    const vemAi = previsao ? contasDoMes(mes).filter(c => !c.pago && !c.outra).reduce((t, c) => t + valorConta(achar('contas', c.id), c.venc, hoje()), 0) : 0;
    const cartaoVem = previsao ? CARTOES.reduce((t, n) => t + faturaAberta(mes, n), 0) : 0, totalVem = vemAi + cartaoVem;
    // No mês que vem, o balanço já desconta contas e cartões dele.
    const disponivel = livre - (futuro ? totalVem : 0);
    // No mês atual, sobra ou falta conta só o que é dele: contas em aberto e faturas que vencem nele. O mês que vem só pesa quando chegar.
    const resto = agora ? livre - CARTOES.reduce((t, n) => t + faturaAberta(mes, n), 0) : disponivel;
    // A barrinha acompanha as Saídas do mês: que parte do dinheiro já saiu.
    const usado = sai > 0 ? Math.min(100, sai / (sai + Math.max(0, saldo)) * 100) : 0;
    // O que sobrou do mês anterior, quando ele foi finalizado. Só mostra: já está dentro do dinheiro que você tem.
    const mesAnterior = somaMes(mes + '-01', -1).slice(0, 7), antes = db.fechados[mesAnterior], sobrou = antes ? fimDoMes(mesAnterior, 'digital') + fimDoMes(mesAnterior, 'fisico') : 0;
    const curto = m => new Date(m + '-01T12:00').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    const nomeSo = nomeMes(mes).split(' ')[0];

    // Vencimentos em aberto do mês atual: contas suas e faturas.
    const dias = d => Math.round((new Date(d + 'T12:00') - new Date(hoje() + 'T12:00')) / 864e5);
    const vencimentos = !agora ? [] : [
      ...contasDoMes(mes).filter(c => !c.pago && !c.outra).map(c => ({ nome: c.nome, venc: c.venc, valor: valorConta(achar('contas', c.id), c.venc, hoje()) })),
      ...CARTOES.map(n => ({ nome: 'Fatura ' + n, venc: `${mes}-${String(VENCE).padStart(2, '0')}`, valor: faturaAberta(mes, n) })).filter(x => x.valor)
    ].sort((a, b) => a.venc.localeCompare(b.venc));
    const proximas = !agora ? [] : [...abertas.filter(c => !c.outra), ...faturasDoMes(mes).filter(f => !f.pago)].sort((a, b) => a.venc.localeCompare(b.venc));
    const atrasados = vencimentos.filter(v => v.venc < hoje()), proximo = vencimentos.find(v => v.venc >= hoje());
    const quando = d => d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : `vence em ${d} dias`;
    const alertas = (atrasados.length ? `<div class="aviso ruim"><b>${atrasados.length === 1 ? '1 pagamento atrasado' : atrasados.length + ' pagamentos atrasados'}</b><span>${brl(soma(atrasados))}</span></div>` : '') +
      (proximo?.nome.startsWith('Fatura ') && hoje() < `${mes}-${String(FECHA).padStart(2, '0')}` ? `<div class="aviso"><div><b>Próximo: ${esc(proximo.nome)}</b><small>${quando(dias(proximo.venc))} · ${dataBR(proximo.venc).slice(0, 5)}</small></div><span>${brl(proximo.valor)}</span></div>` : '');

    // Conta montada de cima para baixo: o que você tem, menos o que falta pagar.
    const passo = (sinal, rotulo, v, cls = '', fmt = brl) => `<div class="passo-conta"><i>${sinal}</i><span>${rotulo}</span><b class="${cls}">${fmt(v)}</b></div>`;
    const conta = !previsao ? '' : `<h2>${futuro ? 'Previsão de ' + nomeSo : 'Até o fim de ' + nomeSo}</h2><div class="card conta-mes">
      ${passo('', 'Meu saldo', saldo, saldo < 0 ? 'neg' : '', saldoBR)}
      ${passo('−', 'Contas a pagar', vemAi)}
      ${passo('−', 'Cartões a pagar', cartaoVem)}
      ${guardado ? passo('−', 'Guardado', guardado) : ''}
      <div class="resultado ${resto < 0 ? 'ruim' : ''}"><strong>${saldoBR(Math.abs(resto))}</strong><small>${resto < 0 ? 'O saldo não cobre o que falta pagar.' : totalVem ? 'Depois de pagar tudo do mês.' : 'Nada pendente neste mês.'}</small></div>
      ${agora && aReceber ? `<div class="por-dia">Recebendo dos clientes, ${resto + aReceber < 0 ? 'ainda faltam' : 'sobram'} <b>${saldoBR(Math.abs(resto + aReceber))}</b>.</div>` : ''}
      ${futuro ? '<div class="por-dia">Não desconta o que ainda falta pagar nos meses antes deste.</div>' : ''}</div>`;

    // O que ainda falta pagar no mês da tela, qualquer que seja: faturas em aberto mais contas. Pagou, sai daqui.
    const devoContas = soma(contasDoMes(mes).filter(c => !c.pago && !c.outra).map(c => ({ valor: valorConta(achar('contas', c.id), c.venc, hoje()) })));
    const devoCartoes = CARTOES.reduce((t, n) => t + faturaAberta(mes, n), 0);
    const devo = `<div class="card devo"><div class="linha"><span>Você deve em ${nomeSo}<small>Cartões ${brl(devoCartoes)} · Contas ${brl(devoContas)}</small></span><b class="valor">${brl(devoCartoes + devoContas)}</b></div>${previsao ? `<div class="linha sobra"><span>${(resto < 0 ? 'Quanto falta' : 'Quanto sobra') + (futuro ? ' em ' + nomeSo : '')}</span><b class="valor ${resto < 0 ? 'neg' : ''}">${saldoBR(Math.abs(resto))}</b></div>` : ''}</div>`;

    // Entradas, saídas e resultado, comparados com o mês anterior.
    const doAnterior = doMes(mesAnterior);
    const variacao = (v, p, bomSubir) => {
      if (!p || !v) return '';
      const pct = Math.round((v - p) / p * 100);
      return pct ? `<small class="${(pct > 0) === bomSubir ? 'pos' : 'neg'}">${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs ${curto(mesAnterior)}</small>` : `<small>igual a ${curto(mesAnterior)}</small>`;
    };
    const numeros = `<h2>Movimento de ${nomeSo}</h2><div class="duo"><div class="card"><small>Entradas</small><b class="pos">${brl(ent)}</b>${variacao(ent, soma(tipoDe(doAnterior, 'entrada')), true)}</div>
      <div class="card"><small>Saídas</small><b class="neg">${brl(sai)}</b>${variacao(sai, saidas(doAnterior), false)}</div></div>
      <div class="card"><div class="linha"><span>Balanço do mês<small>entradas menos saídas</small></span><b class="valor ${ent < sai ? 'neg' : 'pos'}">${ent > sai ? '+' : ''}${brl(ent - sai)}</b></div></div>`;

    const abrev = c => { const n = c / 100; return !n ? '–' : n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') + 'k' : String(Math.round(n)); };
    // Gráfico dos 6 meses: destaque no mês da tela, linhas de referência e a média do que sobrou.
    const comMovimento = meses.filter(x => x.e || x.s), media = comMovimento.length ? Math.round(comMovimento.reduce((t, x) => t + x.e - x.s, 0) / comMovimento.length) : 0;
    const barraG = (v, cls) => `<i class="${cls}" style="height:${v ? Math.max(3, v / max * 100) : 0}%"></i>`;
    const grafico = `<h2>Últimos 6 meses</h2><div class="card graf">
      <div class="graf-topo"><div><small>${comMovimento.length ? 'Média que sobra por mês' : 'Ainda sem movimento'}</small><b class="${media < 0 ? 'neg' : 'pos'}">${media > 0 ? '+' : ''}${brl(media)}</b></div>
        <div class="legenda"><span class="ent">Entradas</span><span class="sai">Saídas</span></div></div>
      <div class="grafico">${meses.map(x => `<div class="col ${x.m === mes ? 'sel' : ''}" title="Entradas ${brl(x.e)} · Saídas ${brl(x.s)}">
        <div class="barras">${barraG(x.e, 'ent')}${barraG(x.s, 'sai')}</div><small>${curto(x.m)}</small><em class="pos">${abrev(x.e)}</em><em class="neg">${abrev(x.s)}</em></div>`).join('')}</div>
      <small class="graf-nota">k = mil reais</small></div>`;
    const totalCats = soma(gastos);
    return `<div class="topo-inicio"><div class="oi">Oi${localStorage.getItem('meucaixa.apelido') || localStorage.getItem('meucaixa.nome') ? ', ' + esc(localStorage.getItem('meucaixa.apelido') || localStorage.getItem('meucaixa.nome')) : ''} 👋</div>
      <small>${futuro ? 'Saldo previsto' : previsao ? 'Meu saldo' : 'Saldo no fim de ' + nomeSo}</small>
      <div class="grande ${saldo < 0 ? 'neg' : ''}">${saldoBR(saldo)}</div>${moedas(saldo)}
      ${semSaldo && !fechado ? '' : `<div class="medidor"><i style="width:${usado}%"></i></div>${sai ? `<small>${Math.round(usado)}% do dinheiro do mês já saiu</small>` : ''}`}</div>
    <div class="duo">${Object.entries({ digital, fisico }).map(([k, v]) =>
      `<div class="card saldo">${agora ? `<button class="lapis" data-a="ajustarSaldo" data-v="${k}" aria-label="Editar dinheiro ${MEIOS[k].toLowerCase()}">✎</button>` : ''}
      <span class="emoji grandao">${k === 'digital' ? '📲' : '💵'}</span><small>Dinheiro ${MEIOS[k].toLowerCase()}</small><b class="${v < 0 ? 'neg' : ''}">${saldoBR(v)}</b></div>`).join('')}${agora ? '<button type="button" class="troca-dinheiro" data-a="saque" aria-label="Saque ou depósito" title="Saque ou depósito">🔁</button>' : ''}</div>
    ${devo}
    ${alertas}
    ${proximas.length ? `<div class="linha"><h2>Próximas contas</h2>${botao('aba', '', 'Ver todas', 'ver-todas').replace('data-id=""', 'data-v="contas"')}</div>` + proximas.slice(0, 3).map(c => c.fatura ? itemFatura(c) : itemConta(c)).join('') : ''}
    ${antes ? `<div class="card linha sobrou"><span>Sobrou de ${nomeMes(mesAnterior).split(' ')[0]}<small>já está no saldo</small></span><b class="valor ${sobrou < 0 ? 'neg' : 'pos'}">${saldoBR(sobrou)}</b></div>` : ''}
    ${conta}
    ${agora ? `<div class="card linha receber"><span>A receber<small>o que os clientes ainda devem</small></span><b class="valor pos">${brl(aReceber)}</b></div>` : ''}
    ${fechado ? `<div class="card fechamento"><b>✓ Mês finalizado</b>
      ${linha('Sobrou e passou para ' + nomeMes(proximoMes(mes)), saldoBR(saldo), saldo < 0 ? 'neg' : 'pos')}
      <div class="acoes">${botao('reabrirMes', '', 'Reabrir mês')}</div></div>`
      : semSaldo || mes > esteMes ? '' : `<div class="finalizar">${botao('finalizarMes', '', 'Finalizar ' + nomeSo, 'ok')}</div>`}
    ${numeros}
    ${grafico}
    <h2>Gastos por categoria</h2>${ordem.length ? `<div class="card">${rosca(ordem, totalCats)}${ordem.map(([c, v], i) =>
      `<div class="categoria" data-a="verCategoria" data-v="${esc(c)}" role="button" tabindex="0"><div class="linha"><span><i class="ponto" style="background:${COR_CAT[i % COR_CAT.length]}"></i>${esc(c)}</span><span class="valor">${brl(v)} <small>${Math.round(v / totalCats * 100)}%</small></span></div>${barra(v, totalCats).replace('style="', `style="background:${COR_CAT[i % COR_CAT.length]};`)}</div>`).join('')}
      <div class="linha total-cats"><span>Total</span><b class="valor">${brl(totalCats)}</b></div></div>` : nada('Nenhum gasto neste mês.')}`;
  },
  lanc() {
    const l = doMes(mes).filter(x => x.meio !== 'cartao' && x.meio !== 'fora' && !x.troca).reverse().sort((a, b) => b.data.localeCompare(a.data));
    const ent = soma(tipoDe(l, 'entrada')), sai = saidas(l);
    const vistos = filtro === 'tudo' ? l : l.filter(x => (x.tipo === 'entrada') === (filtro === 'entrada'));
    return `<div class="linha"><h2>Lançamentos do mês</h2>${botao('novoLanc', '', '+ Lançamento')}</div>
      ${!l.length ? nada('Nada lançado neste mês. Toque em + Lançamento para começar.') : `
      ${resumo([['Entradas', brl(ent), 'pos'], ['Saídas', brl(sai), 'neg'], ['Resultado', brl(ent - sai), ent < sai ? 'neg' : 'pos']])}
      <div class="filtros">${[['tudo', 'Tudo'], ['entrada', 'Entradas'], ['saida', 'Saídas']].map(([k, t]) => `<button data-a="filtro" data-v="${k}" class="${k === filtro ? 'on' : ''}">${t}</button>`).join('')}</div>
      <input id="busca" type="search" placeholder="Buscar por nome ou categoria" aria-label="Buscar lançamentos">
      ${vistos.length ? planilha(vistos, filtro === 'entrada' ? soma(vistos) : saidas(vistos)).replace('Soma dos gastos', filtro === 'entrada' ? 'Soma das entradas' : 'Soma dos gastos') : nada('Nada deste tipo no mês.')}
      <div id="semBusca" hidden>${nada('Nenhum lançamento encontrado.')}</div>`}`;
  },
  cartao() {
    const compras = comprasCartao(mesFatura).reverse().sort((a, b) => b.data.localeCompare(a.data));
    const total = soma(compras), soma2 = f => CARTOES.reduce((t, n) => t + f(mesFatura, n), 0);
    const paga = soma2(faturaPaga), aberta = soma2(faturaAberta);
    const fecha = `${mesFatura}-${FECHA}`, vence = `${mesFatura}-${VENCE}`;
    const situacao = !total ? '' : !aberta ? 'Paga' : hoje() > vence ? 'Atrasada' : hoje() >= fecha ? 'Fechada' : 'Aberta';
    const fixos = soma(compras.filter(x => x.fixoId && !x.parcelas)), parcelados = soma(compras.filter(x => x.parcelas));
    const proxima = soma(comprasCartao(proximoMes(mesFatura)));
    const dia = d => d.split('-').map(p => p.padStart(2, '0')).join('-');
    const prazo = situacao === 'Paga' || !total ? '' : hoje() < dia(fecha) ? `Fecha ${emQuanto(dia(fecha))}` : `${diasAte(dia(vence)) < 0 ? 'Venceu' : 'Vence'} ${emQuanto(dia(vence))}`;
    return `<div class="card fatura"><div class="linha"><small>Fatura que vence em ${dataBR(dia(vence)).slice(0, 5)}</small>${situacao ? `<span class="selo-status ${situacao === 'Paga' ? 'bom' : situacao === 'Atrasada' ? 'ruim' : ''}">${situacao}</span>` : ''}</div>
      <div class="grande">${brl(total)}</div>
      <small>${prazo.startsWith('Fecha') ? `${prazo}, no dia ${dataBR(dia(fecha)).slice(0, 5)}` : [prazo, `${hoje() >= dia(fecha) ? 'fechou' : 'fecha'} em ${dataBR(dia(fecha)).slice(0, 5)}`].filter(Boolean).join(' · ')}</small>
      ${total ? `<div class="medidor"><i style="width:${Math.min(100, paga / total * 100)}%"></i></div><div class="linha"><small>Pago ${brl(paga)}</small><small>Falta ${brl(aberta)}</small></div>` : ''}
      <div class="acoes">${botao('fotoNota', '', '📷 Foto da nota', 'ok')}${botao('novoCartao', '', '+ Gasto no cartão', 'ok')}</div></div>
    ${total ? resumo([['À vista', brl(total - fixos - parcelados)], ['Parcelados', brl(parcelados)], ['Fixos', brl(fixos)]]) : ''}
    ${proxima ? `<div class="card linha"><span>Próxima fatura<small>já comprometido</small></span><b class="valor">${brl(proxima)}</b></div>` : ''}
    <div class="colunas cartoes">${CARTOES.map(n => colunaCartao(n, mesFatura)).join('')}</div>`;
  },
  contas() {
    const todas = contasDoMes(mesContas);
    const valorDe = x => x.pago ? x.pago.valor : x.fatura ? x.valor : valorConta(achar('contas', x.id), x.venc, hoje());
    const total = v => brl(v.reduce((t, x) => t + valorDe(x), 0));
    const meu = [...faturasDoMes(mesContas), ...todas.filter(x => !x.outra)], dela = todas.filter(x => x.outra);
    const itens = c => c.map(x => x.fatura ? itemFatura(x) : itemConta(x)).join('') || nada('Nenhuma conta.');
    const pagas = meu.filter(x => x.pago), tudo = meu.reduce((t, x) => t + valorDe(x), 0), ja = pagas.reduce((t, x) => t + valorDe(x), 0);
    const atrasadas = meu.filter(x => !x.pago && x.venc < hoje()).length;
    const painel = !meu.length ? '' : resumo([['Total', brl(tudo)], ['Pago', brl(ja), 'pos'], ['Falta', brl(tudo - ja), tudo > ja ? 'neg' : '']]) +
      `<div class="andamento"><div class="medidor"><i style="width:${tudo ? ja / tudo * 100 : 0}%"></i></div><small>${pagas.length} de ${meu.length} ${meu.length === 1 ? 'conta paga' : 'contas pagas'}${atrasadas ? ` · <span class="neg">${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}</span>` : ''}</small></div>`;
    return `<div class="linha"><h2>Contas do mês</h2>${botao('novaConta', '', '+ Conta')}</div>${painel}${todas.length > 1 ? '<small>Segure um card e arraste para mudar a ordem.</small>' : ''}<details class="dela" ${minhaAberta ? 'open' : ''} ontoggle="minhaAberta = this.open"><summary>${botao('nomeMeu', '', '✎', 'lapis-nome')}${esc(db.config.meu || 'Do meu saldo')} · ${total(meu)}</summary>${itens(meu)}</details>
      ${db.config.pessoa || dela.length ? `<details class="dela" ${outraAberta ? 'open' : ''} ontoggle="outraAberta = this.open"><summary>${botao('nomePessoa', '', '✎', 'lapis-nome')}${esc(db.config.pessoa || 'Outra pessoa')} · ${total(dela)}</summary>${itens(dela)}</details>` : ''}`;
  },
  clientes() {
    const l = [...db.trabalhos].sort((a, b) => (recebido(a) >= a.total) - (recebido(b) >= b.total) || b.data.localeCompare(a.data));
    const abertos = l.filter(t => recebido(t) < t.total);
    const painel = !l.length ? '' : resumo([['A receber', brl(abertos.reduce((v, t) => v + t.total - recebido(t), 0)), 'pos'],
      ['Já recebido', brl(abertos.reduce((v, t) => v + recebido(t), 0))], ['Em aberto', String(abertos.length)]]);
    return `<div class="linha"><h2>Sinais e clientes</h2>${botao('novoTrab', '', '+ Cliente')}</div>` + painel + (window.avisoAgenda?.() ?? '') + (l.map(t => {
      const r = recebido(t), f = t.total - r;
      const d = diasAte(t.data), pct = t.total ? Math.min(100, Math.round(r / t.total * 100)) : 0;
      return `<div class="card cliente ${f <= 0 ? 'st-paga' : d < 0 ? 'st-atrasada' : d <= 3 ? 'st-perto' : ''}"><div class="linha"><div><b>${esc(t.cliente)}</b><small>${t.desc ? esc(t.desc) + ' · ' : ''}${dataBR(t.data)}${t.hora ? ' às ' + t.hora : ''} · ${emQuanto(t.data)}</small></div>
        <b class="valor ${f > 0 ? '' : 'pos'}">${f > 0 ? 'Falta ' + brl(f) : 'Quitado'}</b></div>
        <small>Recebido ${brl(r)} de ${brl(t.total)} · ${pct}%</small>${barra(Math.min(r, t.total), t.total)}
        <div class="acoes rapidas">${f > 0 ? botao('receber', t.id, '<i>✓</i>Confirmar', 'ok') : ''}${botao('agendaTrab', t.id, '<i>📅</i>Agenda')}${botao('editarTrab', t.id, '<i>✏️</i>Editar')}${botao('apagarTrab', t.id, '<i>🗑️</i>Cancelar', 'sair')}</div></div>`;
    }).join('') || nada('Cadastre um cliente para controlar sinal e valor que falta.'));
  }
};

function desenhar() {
  // A cada desenho: a sincronização pode ter trocado os dados.
  aplicarConfig();
  const [a, m] = (aba === 'cartao' ? mesFatura : aba === 'contas' ? mesContas : mes).split('-').map(Number);
  const curto = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'][m - 1];
  $('#mesNome').innerHTML = `<b>${curto}</b><small>${a}</small>`;
  // O botão de voltar acende quando o mês na tela não é o atual.
  const [visto, atual] = aba === 'cartao' ? [mesFatura, faturaDe(hoje())] : aba === 'contas' ? [mesContas, mesSeguinte()] : [mes, mesAtivo()];
  $('[data-a=mesAtual]').classList.toggle('fora', visto !== atual);
  if (aba === 'lanc' || aba === 'cartao') localStorage.setItem('meucaixa.extrato', extrato = aba);
  $('#abas').innerHTML = Object.entries(ABAS).filter(([k]) => k !== 'cartao').map(([k, v]) => `<button data-a="aba" data-v="${k === 'lanc' ? extrato : k}" class="${k === (aba === 'cartao' ? 'lanc' : aba) ? 'on' : ''}"><span class="emoji icone">${ICONES[k]}</span>${v}</button>`).join('');
  $('.mes').hidden = aba === 'ajustes';
  mascarar = document.documentElement.classList.contains('oculto');
  $('#tela').innerHTML = telas[aba]();
  mascarar = false;
}

/* ---------- formulários ---------- */
const campo = (nome, rotulo, valor = '', extra = '') => `<label>${rotulo}<input name="${nome}" value="${esc(valor)}" ${extra}></label>`;
const dinheiro = (nome, rotulo, c) => campo(nome, rotulo, paraCampo(c), 'inputmode="decimal" placeholder="0,00" required');
const lista = (nome, rotulo, opcoes, atual) => `<label>${rotulo}<select name="${nome}">${opcoes.map(([v, t]) =>
  `<option value="${esc(v)}" ${v === atual ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const listaArea = atual => {
  const marcada = atual || 'pessoal';
  return `<fieldset><legend>É pessoal ou ${esc(AREAS.estudio === 'Estúdio' ? 'do estúdio' : 'de ' + AREAS.estudio.toLowerCase())}?</legend>${['pessoal', 'estudio'].map(k =>
    `<label><input type="radio" name="area" value="${k}" ${k === marcada ? 'checked' : ''}><span>${AREAS[k]}</span></label>`).join('')}</fieldset>`;
};
// Escolha em botões lado a lado, no lugar da lista que abre.
const botoes = (nome, rotulo, opcoes, atual) => {
  const marcada = atual || opcoes[0][0];
  return `<fieldset class="botoes"><legend>${rotulo}</legend>${opcoes.map(([v, t]) =>
    `<label><input type="radio" name="${nome}" value="${v}" ${v === marcada ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>`;
};
const listaMeio = atual => lista('meio', 'Dinheiro', Object.entries(MEIOS), atual || 'digital');
const dataPadrao = () => hoje().startsWith(mes) || mes === mesAtivo() ? hoje() : mes + '-01';

// aoSalvar devolve uma mensagem de erro (mantém aberto) ou nada (salva e fecha).
// Sons de dinheiro entrando e saindo (gravados em som-entrada.mp3 e som-saida.mp3).
let audio;
const sons = {};
function tocar(nome) {
  if (localStorage.getItem('meucaixa.som') === 'nao') return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    sons[nome] ||= fetch(`som-${nome}.mp3`).then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b));
    sons[nome].then(som => {
      const fonte = audio.createBufferSource();
      fonte.buffer = som;
      // A gravação da saída é bem baixa: sobe o volume dela sem estourar.
      const volume = audio.createGain();
      volume.gain.value = { saida: 5, clique: .9 }[nome] || 1;
      fonte.connect(volume).connect(audio.destination);
      fonte.start();
    }).catch(() => delete sons[nome]);
  } catch { /* sem som, o app segue igual */ }
}
// Som da capa, ao abrir. Usa Audio solto: se o celular não deixar tocar sozinho, fica quieto em vez de soar no primeiro toque.
if (localStorage.getItem('meucaixa.som') !== 'nao') new Audio('som-abertura.mp3').play().catch(() => {});

const contarLancamentos = () => [tipoDe(db.lanc, 'entrada').length, db.lanc.filter(l => l.tipo !== 'entrada').length];

// Clique gostoso ("pop", gravado em som-clique.mp3) em qualquer botão: visto, editar, finalizar, abas...
const somClique = () => tocar('clique');
// Na fase de captura, para soar mesmo quando o botão redesenha a tela.
document.addEventListener('click', e => { if (e.target.closest('button, summary, tr[data-a]')) somClique(); }, true);

function abrir(titulo, html, aoSalvar) {
  const f = $('#form');
  f.innerHTML = `<h3 tabindex="-1" autofocus>${titulo}</h3>${html}<p class="erro"></p><div class="acoes"><button type="button" data-a="fechar">Cancelar</button><button class="ok">Salvar</button></div>`;
  f.oninput = null;
  f.onsubmit = e => {
    e.preventDefault();
    const [entrou, saiu] = contarLancamentos();
    const erro = aoSalvar(Object.fromEntries(new FormData(f)));
    if (!erro) { const [e2, s2] = contarLancamentos(); if (e2 > entrou) tocar('entrada'); else if (s2 > saiu) tocar(db.lanc.at(-1).contaId ? 'pagamento' : 'saida'); }
    if (erro) { f.querySelector('.erro').textContent = erro; return; }
    $('#modal').close();
    salvar();
  };
  $('#modal').showModal();
}
function gravar(colecao, antigo, dados) {
  if (antigo) Object.assign(antigo, dados); else db[colecao].push({ id: uid(), ...dados });
}
const achar = (colecao, id) => db[colecao].find(x => x.id === id);
const valorOk = v => v > 0 ? '' : 'Digite um valor válido, como 150,00.';

// Editar vale deste mês em diante: fixos e parcelas seguintes acompanham a mudança.
function editarLanc(l, dados, data, parcelas) {
  const antiga = l.data;
  const regra = db.fixos.find(x => x.id === l.fixoId);
  Object.assign(l, dados, { data });
  if (regra) {
    const [a, m] = antiga.split('-').map(Number), [a0, m0] = regra.inicio.split('-').map(Number);
    const k = (a - a0) * 12 + m - m0;
    regra.base = dados;
    regra.inicio = somaMes(data, -k);
    db.lanc.filter(x => x !== l && x.fixoId === regra.id && x.data > antiga).forEach(x => {
      const [ax, mx] = x.data.split('-').map(Number);
      Object.assign(x, dados, { data: somaMes(regra.inicio, k + (ax - a) * 12 + mx - m) });
    });
    return;
  }
  if (!parcelas) return;
  const [atual, n] = parcelas, numero = l.parcela || 1;
  const grupo = l.grupo || uid();
  // Apaga as parcelas seguintes e recria a partir desta.
  if (l.grupo) db.lanc = db.lanc.filter(x => x === l || x.grupo !== l.grupo || x.parcela <= numero);
  if (n === 1) {
    ['grupo', 'parcela', 'parcelas', 'antes', 'compra'].forEach(k => delete l[k]);
    return;
  }
  const anteriores = db.lanc.filter(x => x !== l && x.grupo === grupo);
  const antes = Math.max(0, atual - 1 - anteriores.length) * dados.valor;
  Object.assign(l, { grupo, parcela: atual, parcelas: n, antes, compra: atual === 1 ? data : l.compra });
  anteriores.forEach(x => Object.assign(x, { parcelas: n, antes }));
  for (let i = atual + 1; i <= n; i++)
    db.lanc.push({ ...l, id: uid(), parcela: i, data: somaMes(data, i - atual) });
}

function formLanc(l, meio) {
  // Compra no cartão só se lança (e se edita) pela aba Cartão; o resto é digital ou físico, sem parcelas.
  const doCartao = l ? meioDe(l) === 'cartao' : meio === 'cartao';
  abrir(l ? 'Editar lançamento' : 'Novo lançamento',
    botoes('tipo', 'Tipo', [['saida', 'Saída'], ['entrada', 'Entrada']], l?.tipo) + listaArea(l?.area) + botoes('meio', 'Como pagou', [...Object.entries(MEIOS), ['cartao', 'Cartão']], l ? meioDe(l) : meio || 'digital') +
    dinheiro('valor', 'Valor', l?.valor) +
    (l ? '' : '<label class="marca"><input type="checkbox" name="fixo"> Gasto fixo (repete todo mês, sem parcelas)</label>') +
    (l && (l.fixoId || (l.grupo && !l.parcelas)) ? '' : campo('parcelas', 'Parcelas (ex.: 3, ou 2/3 se já está na 2ª)', l?.parcelas ? l.parcela + '/' + l.parcelas : 1, 'autocomplete="off" required') + '<p id="total" class="total"></p>') +
    campo('data', 'Data do gasto ou da entrada', l?.data || (meio === 'cartao' ? dataPadrao() : dataAberta(dataPadrao())), 'type="date" required') + '<label>Categoria<select name="cat"></select></label>' +
    campo('desc', 'Descrição', l?.desc) +
    lista('cartao', 'Qual cartão', CARTOES.map(c => [c, c]), l && cartaoDe(l)),
    d => {
      const fixo = !l && d.meio === 'cartao' && !!d.fixo;
      const valor = centavos(d.valor), [atual, n] = fixo || d.tipo === 'entrada' || (!doCartao && !l?.parcelas) || d.parcelas === undefined ? [1, 1] : lerParcelas(d.parcelas) || [];
      if (valorOk(valor)) return valorOk(valor);
      if (!n) return 'Em parcelas, digite 3 (nenhuma paga) ou 2/3 (está na 2ª de 3).';
      if (d.meio === 'cartao' && d.tipo !== 'saida') return 'No cartão só entra gasto. Escolha Saída.';
      if (d.meio === 'cartao') mesFatura = faturaDe(d.data);
      const quando = !l && d.meio !== 'cartao' ? dataAberta(d.data) : d.data;
      const base = { tipo: d.tipo, meio: d.meio, area: d.area, cat: d.cat, cartao: d.meio === 'cartao' ? d.cartao : '' };
      if (l) return void editarLanc(l, { ...base, valor, desc: d.desc.trim() }, d.data, d.tipo === 'entrada' || (!doCartao && !l?.parcelas) || d.parcelas === undefined ? null : [atual, n]);
      if (fixo) return void db.fixos.push({ id: uid(), inicio: quando, n: 0, base: { ...base, valor, desc: d.desc.trim() } });
      const grupo = n > 1 ? uid() : undefined;
      // Só cria da parcela atual em diante; as anteriores já foram pagas.
      for (let i = atual; i <= n; i++) db.lanc.push({
        id: uid(), ...base, grupo, valor,
        ...(n > 1 && { parcela: i, parcelas: n, antes: (atual - 1) * valor, compra: atual === 1 ? d.data : undefined }),
        desc: d.desc.trim(),
        data: somaMes(quando, i - atual)
      });
    });
  const f = $('#form'), sel = f.elements.cat;
  const atualizar = () => {
    // Entrada do estúdio vem pela aba Clientes; aqui a entrada é sempre pessoal (só quem já era do estúdio continua podendo ser editado).
    const soPessoal = f.elements.tipo.value === 'entrada' && !(l?.tipo === 'entrada' && l.area === 'estudio');
    f.querySelector('input[name="area"]').closest('fieldset').hidden = soPessoal;
    if (soPessoal) f.elements.area.value = 'pessoal';
    const op = [...CATS[f.elements.tipo.value][f.elements.area.value]];
    if (l && l.tipo === f.elements.tipo.value && l.area === f.elements.area.value && !op.includes(l.cat)) op.push(l.cat);
    sel.innerHTML = op.map(c => `<option ${c === l?.cat ? 'selected' : ''}>${esc(c)}</option>`).join('');
  };
  f.elements.tipo.forEach(r => r.onchange = () => { atualizar(); mostrarCartao(); f.oninput?.(); });
  // A escolha do cartão só aparece quando o pagamento é no cartão.
  const mostrarCartao = () => {
    // Entrada não é "paga" nem cai no cartão: só se escolhe onde o dinheiro entrou.
    const entrada = f.elements.tipo.value === 'entrada', meios = f.elements.meio;
    const opCartao = f.querySelector('input[name="meio"][value="cartao"]');
    opCartao.disabled = opCartao.parentNode.hidden = !doCartao;
    if (!doCartao && meios.value === 'cartao') meios.value = 'digital';
    // No cartão é sempre uma saída no cartão: não há o que escolher.
    f.querySelector('input[name="tipo"]').closest('fieldset').hidden = opCartao.closest('fieldset').hidden = doCartao;
    opCartao.closest('fieldset').querySelector('legend').textContent = entrada ? 'Dinheiro' : 'Como pagou';
    const noCartao = f.elements.meio.value === 'cartao';
    f.elements.cartao.parentNode.hidden = !noCartao;
    if (!l) f.elements.fixo.parentNode.hidden = !noCartao;
    // Entrada não tem parcelas; gasto fixo também não.
    // Parcelas só no cartão (ou num lançamento antigo que já era parcelado).
    const semParcelas = f.elements.tipo.value === 'entrada' || (!doCartao && !l?.parcelas) || (!l && noCartao && f.elements.fixo.checked);
    if (f.elements.parcelas) f.elements.parcelas.parentNode.hidden = $('#total').hidden = semParcelas;
  };
  f.elements.meio.forEach(r => r.onchange = mostrarCartao);
  if (!l) f.elements.fixo.onchange = mostrarCartao;
  mostrarCartao();
  if (f.elements.parcelas) f.oninput = () => {
    const [atual, n] = (f.elements.tipo.value !== 'entrada' && lerParcelas(f.elements.parcelas.value)) || [1, 1], v = centavos(f.elements.valor.value);
    f.elements.valor.parentNode.firstChild.textContent = n > 1 ? 'Valor de cada parcela' : 'Valor';
    f.elements.data.parentNode.firstChild.textContent = atual > 1 ? 'Data da parcela atual' : 'Data do gasto ou da entrada';
    $('#total').textContent = n > 1 && v > 0 ? `Total da compra: ${n}x de ${brl(v)} = ${brl(v * n)}` : '';
  };
  f.elements.area.forEach(r => r.onchange = atualizar);
  atualizar();
  if (l) f.querySelector('.acoes').insertAdjacentHTML('afterbegin', `<button type="button" class="neg" data-a="apagarLanc" data-id="${esc(l.id)}">Apagar</button>`);
}

function formConta(c) {
  // Sem ninguém cadastrado, a divisão é opcional: o "＋" abre o campo do nome.
  const semPessoa = !db.config.pessoa && !c?.outra;
  abrir(c ? 'Editar conta' : 'Nova conta',
    campo('nome', 'Nome', c?.nome, 'required') + `<fieldset><legend>Quem paga?</legend>${[['eu', esc(db.config.meu || 'Do meu saldo')], ['outra', semPessoa ? '＋ Conta dividida' : esc(db.config.pessoa || 'Outra pessoa')]].map(([k, v]) =>
      `<label><input type="radio" name="quem" value="${k}" ${(k === 'outra') === !!c?.outra ? 'checked' : ''}><span>${v}</span></label>`).join('')}</fieldset>` + (semPessoa ? campo('pessoaNova', 'Nome da pessoa', '', 'maxlength="20"') : '') + dinheiro('valor', 'Valor', c?.valor) +
    campo('desconto', 'Desconto (%) pagando antes do vencimento', c?.desconto || '', 'type="number" min="0" max="99"') +
    campo('dia', 'Dia do vencimento', c?.dia || 5, 'type="number" min="1" max="31" required') + listaArea(c?.area) +
    lista('repete', 'Repetição', [['1', 'Todo mês'], ['', 'Só neste mês']], c ? (c.repete ? '1' : '') : '1') +
    campo('inicio', 'Começa em', c?.inicio || mesContas, 'type="month" required') +
    campo('fim', 'Última parcela em (deixe vazio se não acaba)', c?.fim || '', 'type="month"') +
    escolhaIcone(c?.icone) +
    `<label class="marca"><input type="checkbox" name="lembrar" ${c?.lembrar ? 'checked' : ''}> Lembrar na minha Agenda do Google</label>`,
    d => {
      const valor = centavos(d.valor);
      if (valorOk(valor)) return valorOk(valor);
      if (!/^\d{4}-\d{2}$/.test(d.inicio)) return 'Informe o mês no formato 2027-01.';
      if (d.fim && (!/^\d{4}-\d{2}$/.test(d.fim) || d.fim < d.inicio)) return 'A última parcela não pode ser antes do começo.';
      if (semPessoa && d.quem === 'outra') {
        if (!d.pessoaNova.trim()) return 'Escreva o nome da pessoa.';
        db.config.pessoa = d.pessoaNova.trim();
      }
      gravar('contas', c, { nome: d.nome.trim(), valor, dia: Number(d.dia), area: d.area, repete: !!d.repete, inicio: d.inicio, fim: d.fim, desconto: Number(d.desconto) || 0, outra: d.quem === 'outra', lembrar: !!d.lembrar, icone: d.icone || '' });
      const salva = c || db.contas.at(-1);
      if (d.lembrar || c?.lembrou) { window.agendar?.(salva.id, d.lembrar ? lembrete(salva) : null); salva.lembrou = !!d.lembrar; }
    });
  if (c) $('#form .acoes').insertAdjacentHTML('afterbegin', `<button type="button" class="neg" data-a="apagarConta" data-id="${esc(c.id)}">Apagar</button>`);
  if (semPessoa) {
    const f = $('#form'), nome = f.elements.pessoaNova.closest('label');
    const mostrar = () => nome.hidden = f.elements.quem.value !== 'outra';
    f.elements.quem.forEach(r => r.onchange = mostrar);
    mostrar();
  }
}

function formTrab(t) {
  abrir(t ? 'Editar cliente' : 'Novo cliente',
    campo('cliente', 'Cliente', t?.cliente, 'required') +
    dinheiro('total', 'Valor total combinado', t?.total) + campo('data', 'Data do serviço', t?.data || dataPadrao(), 'type="date" required') +
    campo('hora', 'Horário', t?.hora || '', 'type="time"') +
    `<label class="marca"><input type="checkbox" name="agenda" ${!t || t.agenda ? 'checked' : ''}> Manter na minha Agenda do Google</label>` +
    (t ? '' : campo('sinal', 'Sinal recebido hoje (opcional)', '', 'inputmode="decimal" placeholder="0,00"') + listaMeio()),
    d => {
      const total = centavos(d.total), sinal = d.sinal?.trim() ? centavos(d.sinal) : 0;
      if (valorOk(total)) return valorOk(total);
      if (!(sinal >= 0) || sinal > total) return 'O sinal precisa ser um valor de 0 até o total.';
      const dados = { cliente: d.cliente.trim(), desc: t?.desc || '', total, data: d.data, hora: d.hora, agenda: !!d.agenda };
      const id = t?.id || uid();
      // Marcado: cria ou atualiza. Desmarcado em quem já estava na agenda: tira de lá.
      if (dados.agenda || t?.agenda) window.agendar?.(id, dados.agenda ? dados : null);
      // Trocar o nome do cliente também corrige as linhas dele no Extrato.
      if (t) {
        db.lanc.filter(l => l.trabalhoId === t.id).forEach(l => l.desc = l.cat + ' - ' + dados.cliente);
        return void Object.assign(t, dados);
      }
      db.trabalhos.push({ id, ...dados });
      if (sinal) db.lanc.push({ id: uid(), trabalhoId: id, meio: d.meio, tipo: 'entrada', area: 'estudio', cat: 'Sinal', valor: sinal, desc: 'Sinal - ' + dados.cliente, data: dataAberta(hoje()) });
    });
}

function formLimite(m) {
  const cats = Object.entries(CATS.saida).flatMap(([a, l]) => l.map(c => [a + '|' + c, `${AREAS[a]} · ${c}`]));
  abrir('Limite de gasto', lista('qual', 'Categoria', cats, m && m.area + '|' + m.cat) + dinheiro('valor', 'Limite por mês', m?.valor), d => {
    const valor = centavos(d.valor), [a, cat] = d.qual.split('|');
    if (valorOk(valor)) return valorOk(valor);
    const igual = db.limites.find(x => x.area === a && x.cat === cat);
    if (m && igual && igual !== m) return 'Já existe um limite para essa categoria.';
    gravar('limites', m || igual, { area: a, cat, valor });
  });
}

function formMeta(m) {
  abrir('Meta de economia', campo('nome', 'Nome', m?.nome, 'required') + dinheiro('alvo', 'Quanto quer juntar', m?.alvo) +
    campo('guardado', 'Já guardado', paraCampo(m?.guardado), 'inputmode="decimal" placeholder="0,00"'), d => {
      const alvo = centavos(d.alvo), guardado = d.guardado.trim() ? centavos(d.guardado) : 0;
      if (valorOk(alvo)) return valorOk(alvo);
      if (!(guardado >= 0)) return 'Valor guardado inválido.';
      gravar('metas', m, { nome: d.nome.trim(), alvo, guardado });
    });
}

/* ---------- ações ---------- */
// Faz na hora e deixa um "Desfazer" na tela por alguns segundos.
let tempoAviso;
function comDesfazer(texto, fazer, voltar) {
  const antes = JSON.stringify(db);
  fazer();
  salvar();
  mostrarDesfazer(texto, antes, voltar);
}
function mostrarDesfazer(texto, antes, voltar) {
  let caixa = $('#desfazer');
  if (!caixa) document.body.append(caixa = Object.assign(document.createElement('div'), { id: 'desfazer' }));
  caixa.innerHTML = `<span>${texto}</span><button type="button">Desfazer</button>`;
  caixa.hidden = false;
  caixa.querySelector('button').onclick = () => { db = JSON.parse(antes); caixa.hidden = true; voltar?.(); salvar(); };
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => caixa.hidden = true, 6000);
}
function apagar(colecao, id, texto) {
  const item = achar(colecao, id);
  const agendado = colecao === 'trabalhos' ? item?.agenda : colecao === 'contas' && item?.lembrou;
  comDesfazer(texto, () => {
    db[colecao] = db[colecao].filter(x => x.id !== id);
    // Sinal e pagamentos de um trabalho saem do Extrato junto com ele.
    if (colecao === 'trabalhos') db.lanc = db.lanc.filter(l => l.trabalhoId !== id);
    if (agendado) window.agendar?.(id, null);
  }, agendado ? () => window.agendar?.(id, colecao === 'contas' ? lembrete(item) : item) : undefined);
}

const acoes = {
  filtro: v => { filtro = v; desenhar(); },
  aba: v => { aba = v; desenhar(); scrollTo(0, 0); },
  // No Cartão, o "atual" é a fatura aberta hoje.
  mesAtual: () => { mes = mesAtivo(); mesContas = mesSeguinte(); mesFatura = faturaDe(hoje()); desenhar(); },
  mes: v => {
    const passo = m => somaMes(m + '-01', Number(v)).slice(0, 7);
    if (aba === 'cartao') mesFatura = passo(mesFatura); else if (aba === 'contas') mesContas = passo(mesContas); else mes = passo(mes);
    desenhar();
  },
  fechar: () => $('#modal').close(),
  // Fecha o mês: guarda o balanço dele e o app passa para o próximo com o dinheiro que sobrou.
  finalizarMes: () => {
    const fim = meio => saldoDe(meio) - saldoAte(db.lanc.filter(x => meioDe(x) === meio && x.data.slice(0, 7) > mes));
    const digital = fim('digital'), fisico = fim('fisico'), doPeriodo = doMes(mes);
    const faltam = contasDoMes(mes).filter(c => !c.pago && !c.outra).length;
    if (!confirm(`Finalizar ${nomeMes(mes)}?\n\nSobra ${brl(digital + fisico)}, que passa para ${nomeMes(proximoMes(mes))}.`
      + (faltam ? `\n\nAtenção: ${faltam} conta(s) sua(s) deste mês ainda não foram pagas.` : ''))) return;
    db.fechados[mes] = { digital, fisico, entradas: soma(tipoDe(doPeriodo, 'entrada')), saidas: saidas(doPeriodo), data: hoje(), base: { digital: db.inicial || 0, fisico: db.inicialFisico || 0 } };
    mes = proximoMes(mes);
    salvar();
    tocar('fechamento');
  },
  reabrirMes: () => {
    if (!confirm('Reabrir ' + nomeMes(mes) + '?')) return;
    delete db.fechados[mes];
    salvar();
  },
  novoLanc: () => formLanc(null, aba === 'cartao' ? 'cartao' : ''),
  novoCartao: () => formLanc(null, 'cartao'),
  fotoNota: () => escolherNota(),
  verItens: (_, id) => { itensAbertos.has(id) ? itensAbertos.delete(id) : itensAbertos.add(id); desenhar(); },
  // Um toque marca a fatura do cartão como paga; outro desfaz. Os dois cartões saem do seu dinheiro digital.
  pagarFatura: nome => {
    const falta = faturaAberta(mesFatura, nome);
    if (falta) db.lanc.push({ id: uid(), tipo: 'fatura', faturaMes: mesFatura, cartao: nome, meio: 'digital', cat: 'Fatura do cartão', valor: falta, desc: 'Pagamento ' + nome, data: dataAberta(hoje()) }), tocar('pagamento');
    else return comDesfazer('Fatura desmarcada', () => db.lanc = db.lanc.filter(l => !(l.tipo === 'fatura' && l.faturaMes === mesFatura && cartaoDe(l) === nome)));
    salvar();
  },
  editarLanc: (_, id) => formLanc(achar('lanc', id)),
  apagarLanc: (_, id) => {
    const l = achar('lanc', id);
    const resto = l.grupo ? db.lanc.filter(x => x.grupo === l.grupo && x.data > l.data) : [];
    const antes = JSON.stringify(db);
    const some = new Set([id]);
    if (resto.length && confirm(`Apagar também as ${resto.length} parcelas seguintes?`)) resto.forEach(x => some.add(x.id));
    db.lanc = db.lanc.filter(x => !some.has(x.id));
    if (db.fixos.some(x => x.id === l.fixoId) && confirm('Parar de repetir este gasto fixo nos próximos meses?'))
    {
      db.fixos = db.fixos.filter(x => x.id !== l.fixoId);
      db.lanc = db.lanc.filter(x => x.fixoId !== l.fixoId || x.data <= l.data || x.data <= hoje());
    }
    $('#modal').close();
    salvar();
    mostrarDesfazer('Lançamento apagado', antes);
  },
  ajustarSaldo: meio => {
    const nome = MEIOS[meio].toLowerCase();
    abrir('Editar dinheiro ' + nome, campo('valor', 'Quanto você tem hoje', (saldoDe(meio) / 100).toFixed(2).replace('.', ','), 'inputmode="decimal" required'), d => {
      const txt = d.valor.trim(), v = centavos(txt.replace(/^-/, ''));
      if (Number.isNaN(v)) return 'Digite um valor como 1500,00.';
      ajustar(meio, txt.startsWith('-') ? -v : v);
    });
  },
  nomeMeu: () => abrir('Renomear', campo('meu', 'Nome da sua lista', db.config.meu || 'Do meu saldo', 'required maxlength="20"'), d => {
    if (!d.meu.trim()) return 'Escreva um nome.';
    db.config.meu = d.meu.trim();
  }),
  nomePessoa: () => abrir('Renomear', campo('pessoa', 'Nome de quem divide contas com você', db.config.pessoa, 'required maxlength="20"'), d => {
    if (!d.pessoa.trim()) return 'Escreva um nome.';
    db.config.pessoa = d.pessoa.trim();
  }),
  personalizar: () => {
    const c = db.config;
    const dia = (nome, rotulo, v) => campo(nome, rotulo, v, 'type="number" min="1" max="28" required');
    abrir('Personalizar', campo('cartao1', 'Nome do seu cartão', c.cartao1, 'required maxlength="30"') +
      campo('cartao2', 'Segundo cartão (opcional)', c.cartao2, 'maxlength="30"') + dia('fecha', 'Dia em que a fatura fecha', c.fecha) + dia('vence', 'Dia em que a fatura vence', c.vence) +
      campo('trabalho', 'Nome do seu trabalho (ex.: Estúdio, Loja)', c.trabalho, 'required maxlength="20"'), d => {
      const novo = { ...c, cartao1: d.cartao1.trim(), cartao2: d.cartao2.trim(), trabalho: d.trabalho.trim(), fecha: Number(d.fecha), vence: Number(d.vence) };
      if (!novo.cartao1 || !novo.trabalho) return 'Preencha o nome do cartão e do trabalho.';
      if (novo.cartao1 === novo.cartao2) return 'Os dois cartões precisam de nomes diferentes.';
      const comprasNoSegundo = db.lanc.some(l => (l.meio === 'cartao' || l.tipo === 'fatura') && cartaoDe(l) === CARTOES[1]);
      if (!novo.cartao2 && comprasNoSegundo) return 'Há compras no segundo cartão. Apague-as antes de removê-lo.';
      // Trocar o nome de um cartão leva junto as compras dele.
      db.lanc.filter(l => l.meio === 'cartao' || l.tipo === 'fatura').forEach(l => l.cartao = cartaoDe(l) === CARTOES[1] ? novo.cartao2 : novo.cartao1);
      db.config = novo;
      aplicarConfig();
    });
  },
  novaConta: () => formConta(),
  verFatura: m => { mesFatura = m; aba = 'cartao'; desenhar(); scrollTo(0, 0); },
  pagarFaturaConta: (m, nome) => {
    // Paga a fatura daquele mês sem mudar o que a aba Cartão está mostrando.
    const antes = mesFatura;
    mesFatura = m;
    acoes.pagarFatura(nome);
    mesFatura = antes;
  },
  editarConta: (_, id) => formConta(achar('contas', id)),
  apagarConta: (_, id) => { $('#modal').close(); apagar('contas', id, 'Conta apagada'); },
  pagarConta: (mesRef, id) => {
    const c = achar('contas', id);
    abrir('Pagar ' + esc(c.nome), dinheiro('valor', 'Valor pago', valorConta(c, somaMes(mesRef + '-01', 0, c.dia), hoje())) +
      lista('meio', 'Pago com', [...Object.entries(MEIOS), ['fora', 'Outro dinheiro (não desconta)']], c.outra ? 'fora' : 'digital') + campo('data', 'Data do pagamento', dataAberta(hoje()), 'type="date" required'), d => {
      const valor = centavos(d.valor);
      if (valorOk(valor)) return valorOk(valor);
      db.lanc.push({ id: uid(), contaId: c.id, contaMes: mesRef, meio: d.meio, tipo: 'saida', area: c.area, cat: c.area === 'pessoal' ? 'Contas da casa' : 'Outros', valor, desc: c.nome, data: dataAberta(d.data) });
    });
    const f = $('#form');
    if (c.desconto) f.elements.data.onchange = () => f.elements.valor.value = paraCampo(valorConta(c, somaMes(mesRef + '-01', 0, c.dia), f.elements.data.value));
  },
  desfazerConta: (_, id) => apagar('lanc', id, 'Pagamento desmarcado'),
  novoTrab: () => formTrab(),
  agendaTrab: (_, id) => {
    const t = achar('trabalhos', id);
    t.agenda = true;
    window.agendar?.(id, t);
    salvar();
  },
  editarTrab: (_, id) => formTrab(achar('trabalhos', id)),
  apagarTrab: (_, id) => apagar('trabalhos', id, 'Cliente cancelado. O sinal e os pagamentos saíram junto'),
  receber: (_, id) => {
    const t = achar('trabalhos', id), falta = t.total - recebido(t);
    abrir('Receber de ' + esc(t.cliente), dinheiro('valor', 'Valor recebido', falta) + listaMeio() + campo('data', 'Data', dataAberta(hoje()), 'type="date" required'), d => {
      const valor = centavos(d.valor);
      if (valorOk(valor)) return valorOk(valor);
      db.lanc.push({ id: uid(), trabalhoId: t.id, meio: d.meio, tipo: 'entrada', area: 'estudio', cat: 'Serviço', valor, desc: 'Serviço - ' + t.cliente, data: dataAberta(d.data) });
    });
  },
  novoLimite: () => formLimite(),
  editarLimite: (_, id) => formLimite(achar('limites', id)),
  apagarLimite: (_, id) => apagar('limites', id, 'Limite apagado'),
  novaMeta: () => formMeta(),
  editarMeta: (_, id) => formMeta(achar('metas', id)),
  apagarMeta: (_, id) => apagar('metas', id, 'Meta apagada'),
  guardar: (_, id) => {
    const m = achar('metas', id);
    abrir('Guardar em ' + esc(m.nome), dinheiro('valor', 'Quanto guardou agora'), d => {
      const valor = centavos(d.valor);
      if (valorOk(valor)) return valorOk(valor);
      m.guardado += valor;
    });
  },
  exportar: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }));
    a.download = `meu-caixa-${hoje()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  importar: () => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = '.json';
    i.onchange = async () => {
      try {
        const novo = JSON.parse(await i.files[0].text());
        novo.fixos ??= [];
        novo.fechados ??= {};
        const ok = Object.entries(vazio()).every(([k, v]) => Array.isArray(v) ? Array.isArray(novo[k]) : typeof novo[k] === 'object') && Number.isInteger(novo.inicial ?? 0) && Number.isInteger(novo.inicialFisico ?? 0) &&
          novo.lanc.every(l => l && typeof l.data === 'string' && Number.isInteger(l.valor));
        if (!ok) throw new Error();
        if (!confirm('Substituir todos os dados deste aparelho pelos do backup?')) return;
        db = novo;
        salvar();
      } catch { alert('Este arquivo não é um backup válido do Meu Rolê Financeiro.'); }
    };
    i.click();
  }
};

// Busca do Extrato: esconde as linhas na hora, sem redesenhar a tela.
const semAcento = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
document.addEventListener('input', e => {
  if (e.target.id !== 'busca') return;
  const termo = semAcento(e.target.value.trim()), tabela = $('#tela .planilha');
  if (!tabela) return;
  let achou = 0;
  for (const tr of tabela.tBodies[0].rows) {
    const l = tr.dataset.id && achar('lanc', tr.dataset.id);
    tr.hidden = !!termo && !(l && semAcento(tr.cells[1].textContent + ' ' + l.cat).includes(termo));
    if (!tr.hidden) achou++;
  }
  tabela.tFoot.hidden = !!termo;
  tabela.hidden = !!termo && !achou;
  $('#semBusca').hidden = !termo || !!achou;
});

/* Segurar e arrastar os cards da aba Contas. Cada lista (a sua e a da Letícia) é ordenada separadamente. */
let arraste = null;
const idDoCard = card => card.dataset.conta;
// Depois de arrastar, o toque que sobra não abre o card.
let arrastou = 0;
function moverCard() {
  const { card, y, inicioY, inicioTopo } = arraste;
  const puxado = () => (y + scrollY - inicioY) / escalaLetra() - (card.offsetTop - inicioTopo);
  const centro = () => card.offsetTop + puxado() + card.offsetHeight / 2;
  let v;
  // Quem sai do lugar é o vizinho, para o card preso ao dedo nunca sair da tela.
  while ((v = card.previousElementSibling)?.matches('.conta') && centro() < v.offsetTop + v.offsetHeight / 2) card.parentNode.insertBefore(v, card.nextSibling);
  while ((v = card.nextElementSibling)?.matches('.conta') && centro() > v.offsetTop + v.offsetHeight / 2) card.parentNode.insertBefore(v, card);
  card.style.transform = `translateY(${puxado()}px) scale(1.03)`;
}
function pegarCard() {
  arraste.ativo = true;
  arraste.inicioTopo = arraste.card.offsetTop;
  arraste.card.classList.add('arrastando');
  navigator.vibrate?.(25);
  somClique();
  // Perto do topo ou do rodapé a tela rola sozinha.
  arraste.rolagem = setInterval(() => {
    const passo = arraste.y < 110 ? -9 : arraste.y > innerHeight - 130 ? 9 : 0;
    if (passo) { scrollBy(0, passo); moverCard(); }
  }, 16);
  moverCard();
}
function soltarCard() {
  if (!arraste) return;
  const { card, ativo, espera, rolagem, lado } = arraste;
  clearTimeout(espera);
  clearInterval(rolagem);
  arraste = null;
  if (lado !== undefined) {
    arrastou = Date.now();
    card.style.transform = '';
    card.classList.remove('vai-editar');
    if (lado < -80) acoes.editarConta('', card.dataset.conta);
    return;
  }
  if (!ativo) return;
  arrastou = Date.now();
  card.classList.remove('arrastando');
  card.style.transform = '';
  if (!card.isConnected) return;
  const vistos = [...document.querySelectorAll('#tela .conta')].map(idDoCard);
  // Contas de outros meses, que não estão na tela, ficam onde estavam.
  const fila = [...db.contas].sort((a, b) => posicao(a) - posicao(b) || a.dia - b.dia).map(c => c.id);
  let i = 0;
  const nova = fila.map(id => vistos.includes(id) ? vistos[i++] : id);
  if (nova.join() === fila.join()) return;
  db.ordemContas = nova;
  salvar();
}
document.addEventListener('pointerdown', e => {
  const card = e.target.closest('.conta');
  if (!card || e.button > 0 || e.target.closest('button')) return;
  soltarCard();
  arraste = { card, x: e.clientX, y: e.clientY, inicioY: e.clientY + scrollY, ativo: false, espera: setTimeout(pegarCard, 350) };
});
document.addEventListener('pointermove', e => {
  if (!arraste) return;
  const dx = e.clientX - arraste.x, dy = e.clientY - arraste.y;
  if (!arraste.ativo && arraste.lado === undefined && Math.hypot(dx, dy) > 8) {
    // Mexeu antes da hora: para cima ou para baixo era só rolagem.
    if (Math.abs(dx) <= Math.abs(dy)) return soltarCard();
    clearTimeout(arraste.espera);
    arraste.lado = 0;
  }
  if (arraste.lado !== undefined) {
    arraste.lado = dx;
    // Só anda para a esquerda (editar); pagar é pelo botão ✓.
    arraste.card.style.transform = `translateX(${Math.max(-130, Math.min(0, dx))}px)`;
    arraste.card.classList.toggle('vai-editar', dx < -80);
    return;
  }
  arraste.y = e.clientY;
  if (arraste.ativo) moverCard();
});
document.addEventListener('pointerup', soltarCard);
document.addEventListener('pointercancel', () => { if (arraste?.lado !== undefined) arraste.lado = 0; soltarCard(); });
document.addEventListener('click', e => {
  const card = e.target.closest('.conta');
  if (card && !e.target.closest('button') && Date.now() - arrastou > 400) acoes.editarConta('', card.dataset.conta);
});
document.addEventListener('touchmove', e => { if (arraste?.ativo) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (e.target.closest('.conta')) e.preventDefault(); });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) acoes[b.dataset.a](b.dataset.v, b.dataset.id);
});
// Saldos informados no chat (saldos-iniciais.js): aplica uma única vez neste navegador.
const inicio = window.SALDOS_INICIAIS;
if (inicio && db.saldosAplicados !== inicio.id) {
  ajustar('digital', inicio.digital);
  ajustar('fisico', inicio.fisico);
  db.saldosAplicados = inicio.id;
  salvar();
}
aplicarConfig();
mesFatura = faturaDe(hoje());
// Marca os meses já finalizados antes de qualquer lançamento novo.
Object.keys(db.fechados).forEach(m => ['digital', 'fisico'].forEach(k => fimDoMes(m, k)));
if (gerarFixos()) salvar();
mes = mesAtivo();
mesContas = mesSeguinte();
desenhar();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

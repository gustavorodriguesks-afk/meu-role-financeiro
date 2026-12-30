'use strict';
/* Funções que entram por cima das telas: olho, instalar, repetir, calendário, WhatsApp, relatório. */

/* ---------- esconder valores ---------- */
const OCULTO = 'meucaixa.oculto';
const OLHO = fechado => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${fechado ? '<path d="M4 4l16 16"/>' : ''}</svg>`;
document.documentElement.classList.toggle('oculto', localStorage.getItem(OCULTO) === 'sim');
const olho = Object.assign(document.createElement('button'), { title: 'Esconder saldos' });
olho.dataset.a = 'olho';
olho.setAttribute('aria-label', 'Esconder ou mostrar saldos');
olho.innerHTML = OLHO(localStorage.getItem(OCULTO) === 'sim');
$('.topo .mes').prepend(olho);
acoes.olho = () => {
  const fechado = document.documentElement.classList.toggle('oculto');
  localStorage.setItem(OCULTO, fechado ? 'sim' : 'nao');
  olho.innerHTML = OLHO(fechado);
  desenhar();
};

/* ---------- Extrato: conta ou cartão, repetir e relatório ---------- */
const trocaExtrato = () => `<div class="filtros troca">${[['lanc', 'Conta'], ['cartao', 'Cartão']].map(([k, t]) => `<button data-a="aba" data-v="${k}" class="${aba === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;

// Os gastos que você mais repete: mesmo nome duas vezes ou mais nos últimos 90 dias.
function maisRepetidos() {
  const desde = somaMes(hoje(), -3), grupos = {};
  for (const l of db.lanc) {
    if (l.tipo !== 'saida' || l.data < desde || l.data > hoje() || l.contaId || l.fixoId || l.parcelas) continue;
    const nome = l.desc || l.cat, g = grupos[semAcento(nome)] ||= { nome, n: 0, ultimo: l };
    g.n++;
    if (l.data >= g.ultimo.data) g.ultimo = l;
  }
  return Object.values(grupos).filter(g => g.n > 1).sort((a, b) => b.n - a.n).slice(0, 5);
}
acoes.repetir = (_, id) => {
  const l = achar('lanc', id), meio = meioDe(l);
  formLanc(null, meio === 'cartao' ? 'cartao' : '');
  const f = $('#form');
  f.elements.tipo.value = 'saida';
  f.elements.area.value = l.area || 'pessoal';
  if (meio !== 'fora') f.elements.meio.value = meio;
  f.elements.area[0].onchange();
  f.elements.meio[0].onchange();
  f.elements.cat.value = l.cat;
  f.elements.desc.value = l.desc || '';
  if (meio === 'cartao') f.elements.cartao.value = cartaoDe(l);
  f.elements.data.value = hoje();
  f.elements.valor.value = '';
  f.elements.valor.focus();
};

const botoesRelatorio = () => `<div class="acoes relatorio">${botao('planilhaMes', '', '📄 Planilha do mês')}${botao('pdfMes', '', '🖨️ Relatório em PDF')}</div>`;
const mesDoRelatorio = () => aba === 'cartao' ? mesFatura : mes;
const linhasDoMes = () => (aba === 'cartao' ? comprasCartao(mesFatura) : doMes(mes).filter(l => l.meio !== 'cartao' && !l.troca))
  .sort((a, b) => a.data.localeCompare(b.data))
  .map(l => [dataBR(l.data), l.desc || l.cat, l.cat, AREAS[l.area] || '', l.tipo === 'entrada' ? 'Entrada' : 'Saída',
    meioDe(l) === 'cartao' || l.tipo === 'fatura' ? cartaoDe(l) : MEIOS[meioDe(l)] || 'Outro', (l.tipo === 'entrada' ? '' : '-') + (l.valor / 100).toFixed(2).replace('.', ',')]);
const CABECALHO = ['Data', 'Descrição', 'Categoria', 'Área', 'Tipo', 'Dinheiro', 'Valor'];
acoes.planilhaMes = () => {
  // Texto que começa como fórmula ganha um apóstrofo, para a planilha não executar.
  const celula = (v, i) => `"${String(i < 6 && /^[=+\-@]/.test(v) ? "'" + v : v).replaceAll('"', '""')}"`;
  const texto = [CABECALHO, ...linhasDoMes()].map(l => l.map(celula).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' }));
  a.download = `meu-role-${mesDoRelatorio()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
acoes.pdfMes = () => {
  let folha = $('#relatorio');
  if (!folha) document.body.append(folha = Object.assign(document.createElement('div'), { id: 'relatorio' }));
  const lista = aba === 'cartao' ? comprasCartao(mesFatura) : doMes(mes).filter(l => l.meio !== 'cartao' && l.meio !== 'fora' && !l.troca);
  const ent = soma(tipoDe(lista, 'entrada')), sai = aba === 'cartao' ? soma(lista) : saidas(lista);
  folha.innerHTML = `<h2>Meu Rolê Financeiro · ${aba === 'cartao' ? 'Fatura de ' : ''}${nomeMes(mesDoRelatorio())}</h2>
    <p>${aba === 'cartao' ? `Total: <b>${brl(sai)}</b>` : `Entradas: <b>${brl(ent)}</b> · Saídas: <b>${brl(sai)}</b> · Resultado: <b>${brl(ent - sai)}</b>`}</p>
    <table><thead><tr>${CABECALHO.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhasDoMes().map(l => `<tr>${l.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  print();
};

const telaExtrato = telas.lanc, telaCartao = telas.cartao;
telas.lanc = () => {
  const rep = maisRepetidos();
  const atalhos = rep.length ? `<small>Repetir um gasto</small><div class="repetir">${rep.map(g => botao('repetir', g.ultimo.id, esc(g.nome))).join('')}</div>` : '';
  return trocaExtrato() + atalhos + telaExtrato() + botoesRelatorio();
};
telas.cartao = () => trocaExtrato() + telaCartao() + botoesRelatorio();

/* ---------- Contas: calendário e acerto da conta dividida ---------- */
let calendarioAberto = false;
function calendario() {
  const contas = [...faturasDoMes(mesContas), ...contasDoMes(mesContas)];
  const [a, m] = mesContas.split('-').map(Number);
  const vazios = new Date(a, m - 1, 1).getDay(), dias = new Date(a, m, 0).getDate();
  const celulas = Array.from({ length: dias }, (_, i) => {
    const d = `${mesContas}-${String(i + 1).padStart(2, '0')}`, doDia = contas.filter(c => c.venc === d), classe = d === hoje() ? 'hoje' : '';
    if (!doDia.length) return `<span class="${classe}">${i + 1}</span>`;
    const cor = doDia.every(c => c.pago) ? 'pos' : d < hoje() ? 'neg' : '';
    return `<button type="button" class="${classe}" data-a="diaConta" data-v="${d}" aria-label="Dia ${i + 1}: ${doDia.length} conta(s)">${i + 1}<i class="${cor}"></i></button>`;
  }).join('');
  return `<details class="calendario" ${calendarioAberto ? 'open' : ''} ontoggle="calendarioAberto = this.open"><summary>Calendário do mês</summary>
    <div class="card"><div class="dias">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<small>${d}</small>`).join('')}${'<span></span>'.repeat(vazios)}${celulas}</div>
    <p class="do-dia" id="doDia">Toque num dia marcado para ver a conta.</p></div></details>`;
}
acoes.diaConta = d => {
  $('#doDia').textContent = `${dataBR(d).slice(0, 5)}: ` + [...faturasDoMes(mesContas), ...contasDoMes(mesContas)].filter(c => c.venc === d)
    .map(c => `${c.nome} (${brl(c.pago ? c.pago.valor : c.valor)}${c.pago ? ', paga' : ''})`).join(' · ');
};

// Abre o WhatsApp com a mensagem pronta; quem envia escolhe o contato.
const zap = texto => window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
acoes.acerto = () => {
  const lista = contasDoMes(mesContas).filter(c => c.outra);
  const valor = c => c.pago ? c.pago.valor : valorConta(achar('contas', c.id), c.venc, hoje());
  zap(`Oi, ${db.config.pessoa || 'tudo bem'}! Suas contas de ${nomeMes(mesContas)}:\n` +
    lista.map(c => `• ${c.nome}: ${brl(valor(c))} (${c.pago ? 'paga' : 'vence ' + dataBR(c.venc).slice(0, 5)})`).join('\n') +
    `\nFalta pagar: ${brl(lista.filter(c => !c.pago).reduce((t, c) => t + valor(c), 0))}`);
};

const telaContas = telas.contas;
telas.contas = () => {
  const todas = contasDoMes(mesContas);
  let html = telaContas().replace('Segure um card e arraste para mudar a ordem.', 'Toque no ✓ para pagar e no card para editar. Segure para mudar a ordem.');
  // Entra no fim da lista da outra pessoa, que é a última da tela.
  if (todas.some(c => c.outra)) {
    const fim = html.lastIndexOf('</details>');
    html = html.slice(0, fim) + botao('acerto', '', '📤 Mandar o acerto no WhatsApp', 'zap') + html.slice(fim);
  }
  return html + (todas.length || faturasDoMes(mesContas).length ? calendario() : '');
};

/* ---------- Clientes: cobrar ---------- */
acoes.cobrar = (_, id) => {
  const t = achar('trabalhos', id);
  zap(`Oi, ${t.cliente}! Passando para lembrar do nosso combinado de ${dataBR(t.data)}. Falta ${brl(t.total - recebido(t))} de ${brl(t.total)}. Obrigado!`);
};
const telaClientes = telas.clientes;
telas.clientes = () => telaClientes().replace(/<button class="ok" data-a="receber" data-id="([^"]*)">Receber<\/button>/g,
  (tudo, id) => tudo + botao('cobrar', id, 'Cobrar'));

/* ---------- instalar o app ---------- */
const SEM_CONVITE = 'meucaixa.instalar';
let convite = null;
const noNavegador = () => document.documentElement.classList.contains('navegador');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; desenhar(); });
addEventListener('appinstalled', () => { convite = null; localStorage.setItem(SEM_CONVITE, 'nao'); desenhar(); });
acoes.instalar = async () => {
  if (convite) { convite.prompt(); await convite.userChoice; convite = null; return desenhar(); }
  alert(/iphone|ipad/i.test(navigator.userAgent)
    ? 'No iPhone: abra este site no Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.'
    : 'No Chrome: toque nos três pontinhos e depois em “Instalar app” ou “Adicionar à tela inicial”.\n\nSe o app já aparece na tela do celular, ele já está instalado.');
};
acoes.dispensarInstalar = () => { localStorage.setItem(SEM_CONVITE, 'nao'); desenhar(); };
const cartaoInstalar = fechavel => `<div class="card instalar"><span>Instalar o app<small>Fica com ícone na tela do celular</small></span><div class="acoes">${botao('instalar', '', 'Instalar', 'ok')}${fechavel ? botao('dispensarInstalar', '', '✕') : ''}</div></div>`;
const telaInicio = telas.inicio, telaAjustes = telas.ajustes;
telas.inicio = () => (noNavegador() && localStorage.getItem(SEM_CONVITE) !== 'nao' ? cartaoInstalar(true) : '') + telaInicio();
telas.ajustes = () => (noNavegador() ? cartaoInstalar(false) : '') + telaAjustes();

desenhar();

// Foto da nota fiscal: lê o texto no próprio aparelho, abre a conferência e lança a compra no cartão.
const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const PRECO = /(\d{1,3}(?:\.\d{3})*,\d{2})\s*[A-Z]?\s*$/i;

// "3 UN x 5,90" vira "3x " na frente do nome; uma unidade só, ou peso (0,532 kg), não muda nada.
function quantos(linha) {
  const m = linha.match(/(?<![a-z\d.,])(\d{1,3})(?:[.,]0{1,3})?\s*(?:(?:un|und|unid|pc|pct|cx|lt)\s*)?x\s*(?:r\$\s*)?\d+[.,]\d{2}/i)
    || linha.match(/(?<![\d.,])(\d{1,3})(?:[.,]0{1,3})?\s*(?:un|und|unid)\b/i);
  return m && Number(m[1]) > 1 ? Number(m[1]) + 'x ' : '';
}

// Quantidade (ou peso) vezes o preço da unidade: um segundo jeito de saber o valor do item.
function conta(linha) {
  const m = linha.match(/(\d[.,]\d{3})\s*k\S{0,2}\s*x\s*(\d+,\d{2})/i) || linha.match(/(?<![\d.,])(\d{1,2})\s*u[nm]\S{0,2}\s*x\s*(\d+,\d{2})/i);
  return m ? Math.round(Number(m[1].replace(',', '.')) * centavos(m[2])) : 0;
}

const linhasDe = texto => texto.split('\n').map(l => l.trim()
  .replace(/(\d)\s*[.,]\s*(\d{2})(?!\d)/g, '$1,$2').replace(/\s{2,}/g, ' ')).filter(Boolean);

function interpretarNota(texto) {
  const linhas = linhasDe(texto);
  const serve = l => /[a-zà-ú]{4}/i.test(l) && !/cnpj|cpf|documento|nota fiscal|danfe|cupom|extrato/i.test(l);
  const loja = linhas.find(l => serve(l) && /mercad|farm[aá]c|drogaria|padaria|posto|restaurante|a[cç]ougue|lanchonete/i.test(l)) || linhas.find(serve) || '';
  const nomeLoja = loja.replace(/^[^a-zà-ú0-9]+/i, '');
  const d = texto.match(/\b(\d{2})\/(\d{2})\/(20\d{2})\b/);
  const data = d && Number(d[2]) <= 12 && Number(d[1]) <= 31 ? `${d[3]}-${d[2]}-${d[1]}` : hoje();
  const p = texto.match(/(\d{1,2})\s*parcelas|parcelado\s*(?:em)?\s*(\d{1,2})/i);
  const parcelas = Number(p?.[1] || p?.[2]) || 1;
  const fim = /valor\s*[at]|sub\s*-?total|total\s*de\s*it|^\W*[qg]td|^\W*total|cart[aã]o/i;
  const itens = [];
  let anterior = '';
  for (const l of linhas) {
    // O cabeçalho também fala em "Total": só é o fim da lista depois do primeiro item.
    if (itens.length && fim.test(l)) break;
    const preco = l.match(PRECO), calculo = conta(l);
    let nome = (preco ? l.slice(0, preco.index) : l)
      .replace(/^(?:\S*\d{3}\S*\s+)+(?:\d\S{0,3}\s+)?(?=[a-zà-ú])/i, '')
      .replace(/(?<![\d.,])\d[.,]\d{3}(?!\d).*$/, '')
      .replace(/(?<![\d.,])[\d|]{1,2}\s*u(?:n|m|nd|nid)\b.*$/i, '')
      .replace(/\s\d+,\d{2}.*$/, '')
      .replace(/^[^a-zà-ú0-9]+|[^a-zà-ú0-9)]+$/gi, '').trim();
    const temNome = /[a-zà-ú]{3}/i.test(nome);
    // Muitas notas põem o nome numa linha e a quantidade com o preço na de baixo.
    if ((preco || calculo) && (temNome || anterior) && !/troco|desconto|cart[aã]o|cr[eé]dito|d[eé]bito|dinheiro|tribut|valor/i.test(l)) {
      const votos = [preco && centavos(preco[1]), calculo].filter(Boolean);
      itens.push({ nome: quantos(l) + (temNome ? nome : anterior), valor: votos[0], votos });
    }
    anterior = !preco && !calculo && temNome && !/cnpj|cpf|c[oó]digo|descri[cç]|documento|nota fiscal|danfe|rua|av\./i.test(l) && l !== loja ? nome : '';
  }
  const totais = linhas.filter(l => /valor\s*[at]|^\W*total|cart[aã]o/i.test(l) && PRECO.test(l)).map(l => centavos(l.match(PRECO)[1]));
  const total = totais[0] || itens.reduce((t, i) => t + i.valor, 0);
  return { loja: nomeLoja, data, parcelas, total, totais, itens };
}

const maisVotado = lista => lista.reduce((m, v) => lista.filter(x => x === v).length > lista.filter(x => x === m).length ? v : m, lista[0]);
const pares = t => new Set([...t.toLowerCase().replace(/[^a-z0-9]/g, '')].map((c, i, a) => c + a[i + 1]));
function parecido(a, b) {
  const x = pares(a), y = pares(b);
  return 2 * [...x].filter(p => y.has(p)).length / (x.size + y.size);
}

// A mesma foto é lida de três jeitos; em cada item vale o número que mais se repete.
function juntar(leituras) {
  const notas = leituras.map(interpretarNota);
  const base = notas.reduce((m, n) => n.itens.length > m.itens.length ? n : m);
  const usados = new Set();
  const itens = base.itens.map(item => {
    const votos = [...item.votos];
    for (const n of notas) {
      if (n === base) continue;
      let melhor, nota = 0.45;
      for (const o of n.itens) if (!usados.has(o) && parecido(item.nome, o.nome) > nota) { melhor = o; nota = parecido(item.nome, o.nome); }
      if (melhor) { usados.add(melhor); votos.push(...melhor.votos); }
    }
    return { nome: item.nome, valor: maisVotado(votos) };
  });
  const soma = itens.reduce((t, i) => t + i.valor, 0), totais = notas.flatMap(n => n.totais);
  const datas = notas.map(n => n.data).filter(d => d !== hoje());
  return { ...base, itens, data: datas.length ? maisVotado(datas) : hoje(),
    total: totais.includes(soma) ? soma : totais.length ? maisVotado(totais) : soma };
}

// Amplia a foto e deixa só preto no branco, comparando cada ponto com a vizinhança: assim sombra não vira borrão.
async function prepararFoto(arquivo, largura, corte, vizinhos) {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(3, largura / img.width, 4500 / img.height);
  const w = Math.round(img.width * escala), h = Math.round(img.height * escala);
  const tela = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = tela.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  const foto = ctx.getImageData(0, 0, w, h), px = foto.data;
  const cinza = new Uint8Array(w * h), soma = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let linha = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      linha += cinza[y * w + x] = (px[i] * 3 + px[i + 1] * 6 + px[i + 2]) / 10;
      soma[(y + 1) * (w + 1) + x + 1] = soma[y * (w + 1) + x + 1] + linha;
    }
  }
  const r = Math.round(w / vizinhos);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const media = (soma[y1 * (w + 1) + x1] - soma[y0 * (w + 1) + x1] - soma[y1 * (w + 1) + x0] + soma[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    const i = (y * w + x) * 4;
    px[i] = px[i + 1] = px[i + 2] = cinza[y * w + x] < media * corte ? 0 : 255;
  }
  ctx.putImageData(foto, 0, 0);
  return tela;
}

// Leitor principal: PaddleOCR, que roda no próprio aparelho. A foto não sai dele.
const PADDLE = 'https://esm.sh/@paddleocr/paddleocr-js@0.3.2';
const ONNX = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
let paddle = null;

// O leitor devolve pedaços soltos: junta os que estão na mesma altura, já descontando a foto torta.
function emLinhas(pedacos) {
  const c = pedacos.map(i => {
    const p = i.poly.map(q => Array.isArray(q) ? q : [q.x, q.y]), xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    return { t: i.text, x: Math.min(...xs), cx: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2,
      h: Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1]), incl: (p[1][1] - p[0][1]) / ((p[1][0] - p[0][0]) || 1) };
  });
  const giro = c.map(i => i.incl).sort((a, b) => a - b)[Math.floor(c.length / 2)] || 0;
  c.forEach(i => i.r = i.y - giro * i.cx);
  c.sort((a, b) => a.r - b.r);
  const linhas = [];
  for (const i of c) {
    const l = linhas.at(-1);
    if (l && Math.abs(i.r - l[0].r) < i.h * 0.55) l.push(i); else linhas.push([i]);
  }
  return linhas.map(l => l.sort((a, b) => a.x - b.x).map(i => i.t).join(' ')).join('\n');
}

// Acertos comuns da leitura: zero no lugar da letra O e a quantidade grudada no preço.
const arrumar = t => t.replace(/×/g, 'x').replace(/(\d)\s*(UN|KG)\s*x\s*/gi, '$1 $2 x ')
  .replace(/(?<=[A-ZÀ-Ú]{2})0(?![\d.,])|(?<![\d.,])0(?=[A-ZÀ-Ú]{2})/g, 'O');

async function lerPaddle(arquivo) {
  paddle ||= import(PADDLE).then(m => m.PaddleOCR.create({ lang: 'ch', ocrVersion: 'PP-OCRv5',
    ortOptions: { backend: 'wasm', wasmPaths: ONNX, numThreads: 1 } }));
  const leitor = await paddle;
  const img = await createImageBitmap(arquivo), k = Math.min(2, 1800 / img.width, 3200 / img.height);
  const tela = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
  const [r] = await leitor.predict(tela, { textDetLimitSideLen: 1600, textDetLimitType: 'max' });
  return arrumar(emLinhas(r.items));
}

async function lerFoto(arquivo) {
  try {
    const texto = await lerPaddle(arquivo);
    if (texto.trim()) return [texto];
  } catch (e) { paddle = null; console.warn('Leitor principal falhou, usando o reserva', e); }
  return lerReserva(arquivo);
}

async function lerReserva(arquivo) {
  if (!window.Tesseract) await new Promise((ok, falha) =>
    document.head.append(Object.assign(document.createElement('script'), { src: TESSERACT, onload: ok, onerror: falha })));
  const leitor = await Tesseract.createWorker('por');
  // Nota é uma coluna só, com linhas de tamanhos diferentes.
  await leitor.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' });
  const textos = [];
  for (const jeito of [[1800, 0.9, 30], [2000, 0.92, 40], [2000, 0.9, 60]])
    textos.push((await leitor.recognize(await prepararFoto(arquivo, ...jeito))).data.text);
  await leitor.terminate();
  return textos;
}

// Toda foto do app passa por aqui: a câmera abre direto, e a galeria fica ao lado.
function pedirFoto(titulo, texto, usar) {
  const f = $('#form');
  f.innerHTML = `<h3>${titulo}</h3>${texto}
    <div class="acoes"><button type="button" class="ok" id="daCamera">📷 Abrir câmera</button><button type="button" id="daGaleria">🖼️ Galeria</button><button type="button" data-a="fechar">Cancelar</button></div>`;
  f.oninput = null;
  f.onsubmit = e => e.preventDefault();
  for (const [id, camera] of [['daCamera', true], ['daGaleria', false]]) $('#' + id).onclick = () => {
    const campo = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
    if (camera) campo.setAttribute('capture', 'environment');
    campo.onchange = () => { if (campo.files[0]) usar(campo.files[0]); };
    $('#modal').close();
    campo.click();
  };
  if (!$('#modal').open) $('#modal').showModal();
}

function escolherNota() {
  const ler = async arquivo => {
    $('#form').innerHTML = '<h3>Lendo a nota…</h3><p>Pode levar até um minuto. Na primeira vez o app baixa o leitor (cerca de 40 MB): prefira o Wi-Fi.</p>';
    $('#form').onsubmit = e => e.preventDefault();
    $('#modal').showModal();
    let textos = [''], aviso = 'Confira tudo antes de salvar: a leitura pode errar.';
    try { textos = await lerFoto(arquivo); }
    catch { aviso = 'Não consegui ler a foto. Preencha à mão ou tente outra foto.'; }
    if (!$('#modal').open) return; // fechou a janela enquanto lia
    $('#modal').close();
    conferirNota(juntar(textos), aviso, URL.createObjectURL(arquivo));
  };
  // Antes de abrir a câmera, avisa que a leitura não é perfeita.
  pedirFoto('📷 Foto da nota', `<p>A leitura é automática e pode errar um pouco em nomes e valores.</p>
    <p>Depois da foto você confere tudo e <b>faz os ajustes</b> antes de salvar.</p>
    <p><small>Para ler melhor: nota esticada, boa luz e a foto de perto.</small></p>`, ler);
}

const lerItens = texto => texto.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
  const m = l.match(/^(.*?)\s+(\d+(?:\.\d{3})*,\d{2})$/);
  return m ? { nome: m[1], valor: centavos(m[2]) } : { nome: l, valor: 0 };
});

function conferirNota(n, aviso, foto) {
  const itens = n.itens.map(i => `${i.nome} ${num(i.valor)}`).join('\n');
  abrir('Conferir a nota', `<p class="fraco">${aviso}</p>` +
    (foto ? `<details><summary>Ver a foto para comparar</summary><img class="foto-nota" src="${foto}" alt="Foto da nota"></details>` : '') +
    campo('desc', 'Loja', n.loja, 'required') +
    campo('data', 'Data da compra', n.data, 'type="date" required') +
    campo('total', 'Valor total', n.total ? paraCampo(n.total) : '', 'inputmode="decimal" placeholder="0,00" required') +
    campo('parcelas', 'Em quantas vezes', n.parcelas, 'type="number" min="1" max="48" required') +
    lista('cartao', 'Qual cartão', CARTOES.map(c => [c, c])) + listaArea() + '<label>Categoria<select name="cat"></select></label>' +
    `<label>Itens (um por linha, com o valor no fim)<textarea name="itens" rows="8">${esc(itens)}</textarea></label><p id="soma" class="total"></p>`,
    d => {
      const total = centavos(d.total), vezes = Number(d.parcelas) || 1;
      if (valorOk(total)) return valorOk(total);
      const lidos = lerItens(d.itens);
      const grupo = vezes > 1 ? uid() : undefined, valor = Math.round(total / vezes);
      for (let i = 1; i <= vezes; i++) db.lanc.push({
        id: uid(), tipo: 'saida', meio: 'cartao', cartao: d.cartao, area: d.area, cat: d.cat, desc: d.desc.trim(), valor, grupo, itens: lidos,
        ...(vezes > 1 && { parcela: i, parcelas: vezes, antes: 0, compra: d.data }),
        data: somaMes(d.data, i - 1)
      });
      mesFatura = faturaDe(d.data);
    });
  const f = $('#form');
  const atualizar = () => f.elements.cat.innerHTML = CATS.saida[f.elements.area.value].map(c => `<option>${esc(c)}</option>`).join('');
  f.elements.area.forEach(r => r.onchange = atualizar);
  atualizar();
  // Se os itens não fecham com o total, algum número foi lido errado.
  const conferirSoma = () => {
    const soma = lerItens(f.elements.itens.value).reduce((t, i) => t + i.valor, 0), total = centavos(f.elements.total.value);
    const p = $('#soma');
    p.textContent = !soma ? '' : soma === total ? '✓ Os itens fecham com o total' : `⚠ Itens somam ${brl(soma)}, diferente do total${total > 0 ? ' de ' + brl(total) : ''}. Confira.`;
    p.className = 'total ' + (soma === total ? 'pos' : 'neg');
  };
  f.oninput = conferirSoma;
  conferirSoma();
}

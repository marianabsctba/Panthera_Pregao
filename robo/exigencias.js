'use strict';
/* Lê TR e edital das licitações abertas e anota o que cada um pede. Só relê quando os arquivos mudam.
   Não sabe nada sobre quem usa a página: a comparação com o perfil acontece no navegador. */
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto');
const { buscar, emFila } = require('./rede.js'), { paginas, LIMITE } = require('./documento.js'), { VERSAO, lerTexto } = require('../js/aderencia.js');
const LICITACOES = path.join(__dirname, '../dados/licitacoes.json'), ARQUIVO = path.join(__dirname, '../dados/exigencias.json');
const TEMPO = (Number(process.env.MINUTOS) || 8) * 6e4, SIMULTANEAS = 5;
const nota = (a) => (/termo de refer/i.test(a.tipo + ' ' + a.titulo) ? 0 : /^edital/i.test(a.tipo) ? 1 : /^aviso/i.test(a.tipo) ? 2 : /projeto|especifica|anexo/i.test(a.tipo + ' ' + a.titulo) ? 3 : /estudo/i.test(a.tipo) ? 4 : 5);
const marca = (l) => createHash('sha1').update(VERSAO + l.arquivos.map((a) => a.url).sort().join('|')).digest('hex').slice(0, 10);

async function ler(l) {
  const textos = [], lidos = []; let falhou = 0;
  for (const a of [...l.arquivos].sort((x, y) => nota(x) - nota(y)).slice(0, 3)) {
    if (lidos.length >= 2) break;
    try {
      const b = await buscar(a.url, { bytes: LIMITE, tentativas: 3, prazo: 40000 }), p = b ? await paginas(b) : [];
      if (p.join('').replace(/\s/g, '').length > 400) { textos.push({ tipo: a.tipo, ...lerTexto(p) }); lidos.push(a.tipo); }
    } catch (e) { if (/falta o pdftotext/.test(e.message)) throw e; if (!/grande demais|ilegível|zip inválido/.test(e.message)) falhou++; }
  }
  const caps = {}, marcas = {}, selos = new Set();
  for (const t of textos) {
    for (const [id, c] of Object.entries(t.caps)) if (caps[id]) caps[id].n += c.n; else caps[id] = { ...c, onde: t.tipo };
    for (const [m, n] of Object.entries(t.marcas)) marcas[m] = (marcas[m] || 0) + n;
    t.selos.forEach((s) => selos.add(s));
  }
  /* Conexão que caiu fica sem marca, para tentar de novo na próxima rodada. */
  return { marca: falhou && !lidos.length ? '' : marca(l), lidos, caps, marcas, selos: [...selos] };
}

async function principal() {
  const abertas = JSON.parse(fs.readFileSync(LICITACOES, 'utf8')).licitacoes.filter((l) => l.situacao === 'aberta' && l.foco === 'principal' && l.arquivos.length);
  let antes = {}; try { antes = JSON.parse(fs.readFileSync(ARQUIVO, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const agora = {}, fila = [], fim = Date.now() + TEMPO;
  for (const l of abertas) { if (antes[l.id]) agora[l.id] = antes[l.id]; if (antes[l.id]?.marca !== marca(l)) fila.push(l); }
  let feitas = 0, sobraram = 0;
  await emFila(fila, SIMULTANEAS, async (l) => {
    if (Date.now() > fim) { sobraram++; return; }
    const r = await ler(l); feitas++;
    if (r.marca || !agora[l.id]) agora[l.id] = r;
  });
  fs.writeFileSync(ARQUIVO, `{\n${Object.keys(agora).sort().map((id) => `${JSON.stringify(id)}:${JSON.stringify(agora[id])}`).join(',\n')}\n}\n`);
  const todas = Object.values(agora);
  console.log(`Documentos: ${feitas} licitações lidas agora, ${sobraram} para a próxima rodada. Com texto: ${todas.filter((e) => e.lidos.length).length}, sem texto aproveitável: ${todas.filter((e) => !e.lidos.length && e.marca).length}, portal falhou: ${todas.filter((e) => !e.marca).length}`);
}
if (require.main === module) principal().catch((e) => { console.error(e.message); process.exit(1); });

'use strict';
/* Tira o texto de PDF (pelo pdftotext), DOCX e ZIP. O conteúdo vem de fora: tudo com limite de tamanho e de tempo. */
const { execFile } = require('node:child_process'), fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path'), zlib = require('node:zlib');
const LIMITE = 40e6, TEXTO = 3e6;

function entradas(b) {
  let fim = b.length - 22; const minimo = Math.max(0, fim - 65535);
  while (fim >= minimo && b.readUInt32LE(fim) !== 0x06054b50) fim--;
  if (fim < minimo || fim < 0) throw new Error('zip inválido');
  const lista = []; let p = b.readUInt32LE(fim + 16);
  for (let n = b.readUInt16LE(fim + 10); n-- && lista.length < 500 && p + 46 <= b.length && b.readUInt32LE(p) === 0x02014b50;) {
    const nome = b.readUInt16LE(p + 28);
    lista.push({ metodo: b.readUInt16LE(p + 10), comprimido: b.readUInt32LE(p + 20), tamanho: b.readUInt32LE(p + 24), inicio: b.readUInt32LE(p + 42), nome: b.toString('utf8', p + 46, p + 46 + nome) });
    p += 46 + nome + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return lista;
}
function extrair(b, e) {
  if (e.tamanho > LIMITE) throw new Error('grande demais');
  const p = e.inicio + 30 + b.readUInt16LE(e.inicio + 26) + b.readUInt16LE(e.inicio + 28), dados = b.subarray(p, p + e.comprimido);
  if (e.metodo === 0) return dados;
  if (e.metodo === 8) return zlib.inflateRawSync(dados, { maxOutputLength: LIMITE });
  throw new Error('compressão desconhecida');
}
const doWord = (xml) => xml.replace(/<\/w:p>|<w:br\/>|<w:tab\/>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const nota = (nome) => (/termo.?de.?ref|\btr\b|_tr_/i.test(nome) ? 0 : /edital/i.test(nome) ? 1 : /anexo|especifica|memorial/i.test(nome) ? 2 : 3);

async function doPdf(b) {
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), 'pregao-')), arquivo = path.join(pasta, 'a.pdf');
  try {
    await fs.writeFile(arquivo, b);
    const texto = await new Promise((ok, nao) => execFile('pdftotext', ['-enc', 'UTF-8', arquivo, '-'], { timeout: 25000, maxBuffer: 30e6, encoding: 'utf8' }, (e, s) => (e && !s ? nao(new Error(e.code === 'ENOENT' ? 'falta o pdftotext' : 'PDF ilegível')) : ok(s))));
    return texto.slice(0, TEXTO).split('\f').filter((p, i, t) => i < t.length - 1 || p.trim());
  } finally { await fs.rm(pasta, { recursive: true, force: true }); }
}
/* Devolve as páginas de texto, ou [] quando é imagem digitalizada ou formato que não dá para ler. */
async function paginas(b, dentro = false) {
  const inicio = b.subarray(0, 5).toString('latin1');
  if (inicio === '%PDF-') return doPdf(b);
  if (!inicio.startsWith('PK')) return [];
  const lista = entradas(b), word = lista.find((e) => e.nome === 'word/document.xml');
  if (word) return [doWord(extrair(b, word).toString('utf8')).slice(0, TEXTO)];
  if (dentro) return [];
  const saida = [];
  for (const e of lista.filter((x) => /\.(pdf|docx)$/i.test(x.nome) && !/^__MACOSX/.test(x.nome)).sort((x, y) => nota(x.nome) - nota(y.nome)).slice(0, 5)) {
    try { saida.push(...await paginas(extrair(b, e), true)); } catch { /* um arquivo ruim não derruba o pacote */ }
  }
  return saida;
}
module.exports = { paginas, entradas, LIMITE };

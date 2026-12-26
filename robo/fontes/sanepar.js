'use strict';
/* Site da Sanepar. Ela também publica no PNCP; aqui se pega o que faltar lá. */
const { buscar, emFila } = require('../rede.js');
const { limpar, desescapar } = require('../texto.js');

const SITE = 'https://www.sanepar.com.br';
const SITUACOES = [['Abertura', 'aberta'], ['Suspenso', 'suspensa']];
const texto = (h) => limpar(desescapar(String(h || '').replace(/<[^>]*>/g, ' ')));
const data = (t) => { const m = /(\d{2})\/(\d{2})\/(\d{4})(?:\D+(\d{2})h(\d{2}))?/.exec(t || ''); return m && `${m[3]}-${m[2]}-${m[1]}T${m[4] || '00'}:${m[5] || '00'}:00`; };

function lerLista(html, situacao) {
  return [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].flatMap(([, linha]) => {
    const n = /\/licitacao\/detalhe\/(\d+)\/(\d{2})"/.exec(linha), c = [...linha.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => texto(x[1]));
    if (!n || c.length < 5) return [];
    return [{ id: `sanepar-${n[1]}-${n[2]}`, objeto: c[1], orgao: 'Companhia de Saneamento do Paraná (Sanepar)', unidade: '', cidade: 'Curitiba', uf: 'PR', numero: `${n[1]}${n[2]}/20${n[2]}`, modalidade: c[2], precos: false, valor: null, abertura: null, data: data(c[4]), publicada: data(c[3]), situacao, pagina: `${SITE}/licitacao/detalhe/${n[1]}/${n[2]}`, disputa: null, versao: `${situacao}|${c[4]}` }];
  });
}
/* A lista abrevia o objeto; o texto inteiro, os itens e os arquivos estão no detalhe. */
function lerDetalhe(html, l) {
  const objeto = /Objeto\s*<\/span>\s*<span class="sli-info-value">([\s\S]*?)<\/span>/.exec(html);
  if (objeto) l.objeto = texto(objeto[1]);
  l.arquivos = [...html.matchAll(/href="(\/licitacao\/arquivo\/\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map(([, u, t]) => { const titulo = texto(t); return { tipo: /^edital/i.test(titulo) ? 'Edital' : /tr\d+$/i.test(titulo) ? 'Termo de Referência' : 'Arquivo', titulo, url: SITE + u }; });
  l.itensLidos = [...html.matchAll(/<td class="sli-col-desc">([\s\S]*?)<\/td>\s*<td class="sli-col-qtd">([\s\S]*?)<\/td>/g)].map(([, d, q]) => ({ descricao: texto(d), quantidade: parseFloat(texto(q).replace(/\./g, '').replace(',', '.')) || null, valor: null }));
  return l;
}
async function procurar() {
  const listas = await Promise.all(['BS', 'OE'].flatMap((tipo) => SITUACOES.map(async ([s, nome]) => { const h = await buscar(`${SITE}/licitacoes?Tipo=${tipo}&Situacao=${s}`); if (!h || !/editais? encontrad|nenhum/i.test(h)) throw new Error('página mudou'); return lerLista(h, nome); })));
  const todas = listas.flat();
  await emFila(todas, 4, async (l) => { const h = await buscar(l.pagina); if (h) lerDetalhe(h, l); });
  return todas;
}
const lerItens = async (l) => l.itensLidos || [];
async function completar(l) { l.arquivos ||= []; l.oficiais = []; }
const reler = async () => null;
module.exports = { nome: 'Sanepar', procurar, lerItens, completar, reler, lerLista, lerDetalhe };

'use strict';
const fs = require('node:fs'), path = require('node:path');
const { emFila } = require('./rede.js');
const { triar, normalizar } = require('./triagem.js');
const { comparar, juntar, daSituacao } = require('./mudancas.js');
const { brasilia, diasEntre, legivel, resumir, nomeProprio } = require('./texto.js');

/* A ordem importa: na repetição entre portais, fica a primeira. */
const FONTES = ['pncp', 'compraspublicas', 'petrobras', 'sanepar'].map((chave) => ({ chave, ...require(`./fontes/${chave}.js`) }));
const ARQUIVO = path.join(__dirname, '../dados/licitacoes.json'), FORA = path.join(__dirname, '../dados/fora.json');
const GUARDAR_DIAS = 30;
const ler = (a, vazio) => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return vazio; throw e; } };

const CAMPOS = ['id', 'fonte', 'objeto', 'resumo', 'orgao', 'unidade', 'cidade', 'uf', 'numero', 'modalidade', 'precos', 'exclusiva', 'valor', 'abertura', 'data', 'publicada', 'situacao', 'areas', 'foco', 'pagina', 'disputa', 'arquivos', 'itens', 'totalItens', 'registros', 'vista', 'eventos'];
const enxuta = (l) => Object.fromEntries(CAMPOS.map((c) => [c, l[c] ?? null]));

function comItens(l, itens) {
  l.exclusiva = itens.length > 0 && itens.every((i) => i.beneficio === 1);
  l.totalItens = itens.length;
  l.itens = [...itens].sort((a, b) => (b.valor || 0) - (a.valor || 0)).slice(0, 8).map((i) => ({ descricao: legivel(i.descricao).slice(0, 220), quantidade: i.quantidade, valor: i.valor || null }));
  l.valor ||= itens.reduce((s, i) => s + (i.valor || 0), 0) || null;
}

/* O mesmo pregão sai em mais de um portal, ou duas vezes no mesmo. */
function semRepetir(lista) {
  const ordem = new Map(FONTES.map((f, i) => [f.chave, i])), usadas = new Set(), numero = (n) => String(n).toLowerCase().replace(/^[^\d]+/, '').replace(/^0+/, '').replace(/[^\da-z/]/g, '');
  return [...lista].sort((a, b) => ordem.get(a.fonte) - ordem.get(b.fonte) || (b.arquivos?.length || 0) - (a.arquivos?.length || 0) || a.id.localeCompare(b.id)).filter((l) => {
    const local = l.cidade ? `${l.uf}|${normalizar(l.cidade)}` : normalizar(l.orgao), dia = l.data?.slice(0, 10);
    const chaves = [`${local}|${dia}|${l.situacao}|${normalizar(l.objeto).slice(0, 90)}`, `${local}|${dia}|${l.situacao}|n${numero(l.numero)}`];
    const repetida = usadas.has(chaves[0]) || (l.fonte !== 'pncp' && usadas.has(chaves[1]));
    if (!repetida) chaves.forEach((c) => usadas.add(c));
    return !repetida;
  });
}

async function principal() {
  const agora = brasilia(), antes = ler(ARQUIVO, { licitacoes: [], fontes: [] }), fora = ler(FORA, {}), velhas = new Map(antes.licitacoes.map((l) => [l.id, l]));
  const primeira = !antes.licitacoes.length, conhecidas = new Set((antes.fontes || []).filter((f) => f.lida).map((f) => f.chave));
  const saida = [], novoFora = {}, novas = [], mudancas = [];

  const fontes = await Promise.all(FONTES.map(async (f) => {
    const estado = { chave: f.chave, nome: f.nome, ok: true, lida: antes.fontes?.find((x) => x.chave === f.chave)?.lida || null, semLeitura: 0 }, minhas = antes.licitacoes.filter((l) => l.fonte === f.chave);
    let achadas;
    try { achadas = await f.procurar(agora); } catch (e) {
      console.error(`${f.nome}: ${e.message}`);
      saida.push(...minhas); Object.assign(novoFora, Object.fromEntries(Object.entries(fora).filter(([id]) => id.startsWith(f.chave + ':'))));
      return { ...estado, ok: false };
    }
    const ids = new Set(achadas.map((l) => l.id));
    await emFila(achadas, f.chave === 'pncp' ? 8 : 4, async (l) => {
      const antiga = velhas.get(l.id), marca = `${f.chave}:${l.id}`;
      if (!antiga && fora[marca] && fora[marca] === l.versao) { novoFora[marca] = l.versao; return; }
      try {
        const itens = await f.lerItens(l), t = triar(l.objeto, itens) || (antiga && { areas: antiga.areas, foco: antiga.foco });
        if (!t) { novoFora[marca] = l.versao; return; }
        await f.completar(l, antiga);
        comItens(l, itens);
        l.fonte = f.chave; l.orgao = nomeProprio(l.orgao); l.unidade = nomeProprio(l.unidade); l.objeto = legivel(l.objeto); l.resumo = resumir(l.objeto); Object.assign(l, t); l.vista = antiga?.vista || agora;
        const achados = antiga ? comparar(antiga, l, agora) : [];
        const soubemos = [...achados, ...l.oficiais, ...(antiga?.eventos || []).filter((e) => !e.oficial)];
        l.eventos = juntar(soubemos, daSituacao(l, soubemos));
        saida.push(enxuta(l));
        /* Portal lido pela primeira vez traz tudo o que já existia: isso não é novidade. */
        if (!antiga && conhecidas.has(f.chave)) novas.push(l.id);
        for (const e of achados) mudancas.push({ id: l.id, ...e });
      } catch (e) { estado.semLeitura++; if (antiga) saida.push(antiga); console.error(`${l.id}: ${e.message}`); }
    });
    /* Quem saiu da busca continua sendo acompanhada: é assim que se descobre o cancelamento. */
    await emFila(minhas.filter((l) => !ids.has(l.id)), 4, async (antiga) => {
      try {
        const l = await f.reler(antiga);
        if (!l) { saida.push(antiga); return; }
        l.objeto = legivel(l.objeto); l.resumo = resumir(l.objeto);
        await f.completar(l, antiga);
        const achados = comparar(antiga, l, agora);
        l.eventos = juntar(achados, l.oficiais, antiga.eventos.filter((e) => !e.oficial));
        saida.push(enxuta(l));
        for (const e of achados) mudancas.push({ id: l.id, ...e });
      } catch (e) { saida.push(antiga); console.error(`${antiga.id}: ${e.message}`); }
    });
    console.log(`${f.nome}: ${achadas.length} candidatas, ${saida.filter((l) => l.fonte === f.chave).length} da área, ${estado.semLeitura} sem leitura`);
    return { ...estado, lida: agora };
  }));
  if (!fontes.some((f) => f.ok)) throw new Error('Nenhum portal respondeu. Os dados de antes foram mantidos.');

  const vivas = saida.filter((l) => { const ultima = [l.data, l.eventos[0]?.quando].filter(Boolean).sort().at(-1) || l.vista; return ultima >= agora || diasEntre(ultima, agora) <= GUARDAR_DIAS; });
  const licitacoes = semRepetir(vivas).sort((a, b) => (a.data || '9').localeCompare(b.data || '9') || a.id.localeCompare(b.id)), ficaram = new Set(licitacoes.map((l) => l.id));
  if (!licitacoes.length || (!primeira && licitacoes.length < antes.licitacoes.length / 2)) throw new Error('Resultado pequeno demais. Os dados de antes foram mantidos.');
  const dados = { atualizado: agora, primeira, fontes, rodada: { novas: novas.filter((i) => ficaram.has(i)), mudancas: mudancas.filter((m) => ficaram.has(m.id)) }, licitacoes };
  fs.mkdirSync(path.dirname(ARQUIVO), { recursive: true });
  fs.writeFileSync(ARQUIVO, JSON.stringify({ ...dados, licitacoes: 0 }).replace('"licitacoes":0', () => `"licitacoes":[\n${licitacoes.map((l) => JSON.stringify(l)).join(',\n')}\n]`) + '\n');
  fs.writeFileSync(FORA, JSON.stringify(Object.fromEntries(Object.entries(novoFora).sort()), null, 0) + '\n');
  console.log(`${licitacoes.length} licitações (${licitacoes.filter((l) => l.foco === 'principal').length} principais), ${dados.rodada.novas.length} novas, ${dados.rodada.mudancas.length} mudanças`);
}

if (require.main === module) principal().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { semRepetir };

'use strict';
/* Regras sem tela, usadas pela página e pelos testes: prazo legal, novidades e cópia de segurança. */
(function (raiz) {
  const DIA = 864e5, iso = (ms) => new Date(ms).toISOString().slice(0, 10);

  function pascoa(ano) {
    const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return Date.UTC(ano, Math.floor(n / 31) - 1, (n % 31) + 1);
  }
  /* Feriados nacionais, mais Carnaval, Corpus Christi, 24 e 31 de dezembro, em que os órgãos costumam fechar: contar a mais antecipa o prazo e não faz perder. */
  function feriados(ano) {
    const p = pascoa(ano);
    return new Set([...['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-24', '12-25', '12-31'].map((d) => `${ano}-${d}`), ...[-48, -47, -2, 60].map((n) => iso(p + n * DIA))]);
  }
  const util = (ms) => { const s = new Date(ms).getUTCDay(), d = iso(ms); return s !== 0 && s !== 6 && !feriados(+d.slice(0, 4)).has(d); };
  function diasUteisAntes(data, n) {
    let ms = Date.parse(data.slice(0, 10));
    while (n > 0) { ms -= DIA; if (util(ms)) n--; }
    return iso(ms);
  }
  /* Lei 14.133, art. 164: esclarecimento e impugnação até 3 dias úteis antes da abertura. Só vale para pregão e concorrência publicados no PNCP. */
  const prazoDeImpugnacao = (l) => (l.data && l.fonte === 'pncp' && /^(preg[aã]o|concorr[eê]ncia)/i.test(l.modalidade || '') ? diasUteisAntes(l.data, 3) : null);

  /* Marca do que já foi visto: muda quando a licitação ganha uma mudança nova. */
  const marca = (l) => `${l.eventos.length}|${l.eventos[0]?.quando || ''}`;
  const novidade = (l, vistas) => (!(l.id in vistas) ? 'nova' : vistas[l.id] !== marca(l) && l.eventos.length ? 'mudou' : null);

  const ETAPAS = [['analisando', 'Analisando'], ['participar', 'Vou participar'], ['enviada', 'Proposta enviada'], ['ganhei', 'Ganhei'], ['perdi', 'Perdi'], ['desisti', 'Desisti']];
  const objeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const idValido = (id) => typeof id === 'string' && /^[\w.:-]{1,80}$/.test(id) && id !== '__proto__';
  /* A cópia vem de arquivo: só entra o que tem a forma esperada. */
  function limparAcompanhadas(x) {
    const saida = {};
    for (const [id, a] of Object.entries(objeto(x) ? x : {})) {
      if (!idValido(id) || !objeto(a)) continue;
      const l = a.copia, texto = (v) => typeof v === 'string';
      const boa = objeto(l) && l.id === id && ['objeto', 'resumo', 'orgao', 'modalidade', 'numero', 'publicada', 'situacao'].every((c) => texto(l[c])) && (l.data == null || texto(l.data)) && [l.areas, l.eventos, l.itens, l.arquivos].every(Array.isArray);
      saida[id] = { etapa: ETAPAS.some(([e]) => e === a.etapa) ? a.etapa : 'analisando', anotacao: texto(a.anotacao) ? a.anotacao.slice(0, 5000) : '', copia: boa ? l : null };
    }
    return saida;
  }
  const limparIds = (x) => (Array.isArray(x) ? [...new Set(x)].filter(idValido) : []);

  const api = { feriados, diasUteisAntes, prazoDeImpugnacao, marca, novidade, ETAPAS, limparAcompanhadas, limparIds };
  if (typeof module === 'object' && module.exports) module.exports = api; else raiz.Regras = api;
})(typeof window === 'object' ? window : globalThis);

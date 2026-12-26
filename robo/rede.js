'use strict';
const AGENTE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* A rota de consulta do PNCP tem limite de ritmo: uma chamada por vez, com intervalo.
   Quando o portal responde 429, a fila inteira descansa. */
const INTERVALO = 1000, DESCANSO = 25000;
let vez = Promise.resolve(), liberada = 0;
const naVez = () => (vez = vez.then(async () => { await esperar(Math.max(0, liberada - Date.now())); liberada = Date.now() + INTERVALO; }));

/* Os portais derrubam conexões com frequência: tenta de novo, esperando cada vez mais.
   404 e 204 significam "não tem" e voltam como null, sem insistir. */
async function buscar(url, { tentativas = 4, prazo = 30000, bytes = 0 } = {}) {
  for (let n = 1; ; n++) {
    let motivo;
    if (url.includes('pncp.gov.br/api/consulta/')) await naVez();
    try {
      const r = await fetch(url, { headers: { 'user-agent': AGENTE, 'accept-language': 'pt-BR,pt;q=0.9' }, signal: AbortSignal.timeout(prazo) });
      if (r.status === 404 || r.status === 204) return null;
      if (r.ok && !bytes) return await r.text();
      if (r.ok) { if (Number(r.headers.get('content-length')) > bytes) { await r.body?.cancel(); throw new RangeError('grande demais'); } const b = Buffer.from(await r.arrayBuffer()); if (b.length > bytes) throw new RangeError('grande demais'); return b; }
      motivo = String(r.status);
      if (r.status === 429) liberada = Date.now() + DESCANSO;
    } catch (erro) { if (erro instanceof RangeError) throw erro; motivo = erro.cause?.code || erro.name; }
    if (n >= tentativas) throw new Error(`${motivo} em ${new URL(url).host}${new URL(url).pathname}`);
    await esperar(1000 * n * n);
  }
}
async function buscarJson(url, opcoes) { const t = await buscar(url, opcoes); return t === null ? null : JSON.parse(t); }

/* Roda as tarefas com poucas ao mesmo tempo, para não pesar no serviço público. */
async function emFila(itens, simultaneas, tarefa) {
  let i = 0;
  await Promise.all(Array.from({ length: simultaneas }, async () => { while (i < itens.length) await tarefa(itens[i++]); }));
}
module.exports = { esperar, buscar, buscarJson, emFila };

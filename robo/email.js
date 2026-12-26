'use strict';
/* Boletim por e-mail. O endereço e a senha vêm só dos segredos do GitHub e nunca são escritos no log nem no repositório. */
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const { AREAS } = require('./triagem.js');
const { DIA } = require('./mudancas.js');
const { brasilia, diasEntre } = require('./texto.js');

const SITE = process.env.SITE || 'https://marianabsctba.github.io/Panthera_Pregao/';
const NOMES = { adiada: 'Adiada', antecipada: 'Antecipada', suspensa: 'Suspensa', revogada: 'Cancelada', anulada: 'Cancelada', retomada: 'Retomada', editada: 'Editada' };
const MAXIMO = 15;
const h = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function montar(dados, agora = brasilia()) {
  const por = new Map(dados.licitacoes.map((l) => [l.id, l])), principal = (l) => l && l.foco === 'principal';
  const viva = (l) => l.situacao === 'aberta' && l.data && l.data >= agora;
  const semana = dados.licitacoes.filter((l) => principal(l) && viva(l) && diasEntre(agora, l.data) <= 7);
  const novas = dados.primeira ? [] : dados.rodada.novas.map((i) => por.get(i)).filter((l) => principal(l) && viva(l));
  const mudancas = dados.rodada.mudancas.map((m) => ({ ...m, l: por.get(m.id) })).filter((m) => principal(m.l));
  const link = (l) => { const a = l.arquivos.find((x) => /termo de refer/i.test(x.tipo + ' ' + x.titulo)) || l.arquivos.find((x) => /^edital/i.test(x.tipo)) || l.arquivos.find((x) => /^aviso/i.test(x.tipo)); return a ? [/^edital/i.test(a.tipo) ? 'Abrir edital' : /^aviso/i.test(a.tipo) ? 'Abrir aviso' : 'Abrir TR', a.url] : ['Ver a licitação', l.pagina]; };
  const item = (l, topo) => { const [t, u] = link(l); return `<tr><td style="padding:14px 0;border-top:1px solid #34343a"><div style="color:#ff8fd2;font-size:13px">${h(topo)}</div><div style="color:#ececee;font-size:16px;line-height:1.45;margin:4px 0">${h(l.resumo)}</div><div style="color:#9b9ba3;font-size:13px">${h([l.orgao, [l.cidade, l.uf].filter(Boolean).join('/')].filter(Boolean).join(', '))}. ${h(l.areas.map((a) => AREAS[a]).join(', '))}. ${l.valor ? h(l.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })) : 'Valor não informado'}</div><div style="margin-top:8px"><a href="${h(u)}" style="color:#ffadde">${t}</a> &nbsp; <a href="${h(l.pagina)}" style="color:#ffadde">Página oficial</a></div></td></tr>`; };
  const bloco = (titulo, linhas, tela) => !linhas.length ? '' : `<h2 style="margin:26px 0 8px;color:#ffe3f4;font-size:18px">${titulo}</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${linhas.slice(0, MAXIMO).join('')}</table>${linhas.length > MAXIMO ? `<p><a href="${SITE}#${tela}" style="color:#ffadde">Ver mais ${linhas.length - MAXIMO} na página</a></p>` : ''}`;
  const quando = (l) => { const n = diasEntre(agora, l.data); return `${n === 0 ? 'É hoje' : n === 1 ? 'É amanhã' : `É esta semana, faltam ${n} dias`}: ${DIA(l.data)}`; };
  const resumo = [plural(novas.length, 'nova', 'novas'), plural(mudancas.length, 'mudança', 'mudanças'), `${semana.length} nesta semana`].join(', ');
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#0c0c0e"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0c0c0e"><tr><td align="center"><table role="presentation" width="100%" style="max-width:640px;font-family:Segoe UI,Roboto,Arial,sans-serif;color:#c6c6cb" cellspacing="0" cellpadding="0"><tr><td style="padding:16px 20px;background:#8a1560;background:linear-gradient(100deg,#3d0a2c,#8a1560 22%,#c93d97 44%,#d55aa9 52%,#c32f8e 60%,#7d1257 80%,#340824);color:#fff;font-size:20px;font-weight:600">Panthera Pregão</td></tr><tr><td style="padding:20px"><p style="margin:0;font-size:16px">${resumo}.</p>${bloco('Mudaram', mudancas.map((m) => item(m.l, `${NOMES[m.tipo]}. ${m.texto}`)), 'mudancas')}${bloco('Novas', novas.map((l) => item(l, `Data: ${DIA(l.data)}`)), 'todas?ordem=publicada')}${bloco('Vão ocorrer nesta semana', semana.map((l) => item(l, quando(l))), 'semana')}<p style="margin:28px 0 0"><a href="${SITE}" style="color:#ffadde">Abrir a página</a></p><p style="color:#9b9ba3;font-size:12px">Portais oficiais lidos em ${DIA(dados.atualizado)}. Confirme a data no edital.<br>Powered by Mariana BS</p></td></tr></table></td></tr></table></body></html>`;
  return { assunto: `Licitações: ${resumo}`, html };
}

function mensagem({ assunto, html }, de, para) {
  const b64 = (t) => Buffer.from(t).toString('base64');
  return [`From: Panthera Pregao <${de}>`, `To: <${para}>`, `Subject: =?UTF-8?B?${b64(assunto)}?=`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, 'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(html).replace(/(.{76})/g, '$1\r\n'), ''].join('\r\n');
}

function enviar(boletim) {
  const de = (process.env.EMAIL_USUARIO || '').trim(), senha = (process.env.EMAIL_SENHA_APP || '').replace(/\s/g, ''), para = (process.env.EMAIL_DESTINO || '').trim() || de;
  if (!de || !senha) { console.log('::notice::E-mail não enviado: faltam os segredos EMAIL_USUARIO e EMAIL_SENHA_APP.'); return; }
  if (![de, para].every((e) => /^[^\s<>"\\@]+@[^\s<>"\\@]+$/.test(e)) || /["\\]/.test(senha)) throw new Error('Os segredos do e-mail estão em formato inválido.');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pregao-')), arquivo = path.join(pasta, 'm.eml');
  try {
    fs.writeFileSync(arquivo, mensagem(boletim, de, para), { mode: 0o600 });
    /* A configuração vai pela entrada padrão, para a senha não aparecer na lista de processos. */
    const config = [`url = "${process.env.EMAIL_SERVIDOR || 'smtps://smtp.gmail.com:465'}"`, `user = "${de}:${senha}"`, `mail-from = "<${de}>"`, `mail-rcpt = "<${para}>"`, `upload-file = "${arquivo.replace(/\\/g, '/')}"`, 'silent', 'ssl-reqd', 'max-time = 60', 'retry = 2'].join('\n');
    const r = spawnSync('curl', ['-K', '-'], { input: config, encoding: 'utf8' });
    /* Só o código: a mensagem do servidor pode repetir o endereço. */
    if (r.status !== 0) throw new Error(`O e-mail não saiu (curl ${r.status ?? r.error?.code}${r.status === 67 ? ': usuário ou senha de app recusados' : ''}).`);
    console.log('E-mail enviado.');
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
}

if (require.main === module) {
  try {
    const boletim = montar(JSON.parse(fs.readFileSync(path.join(__dirname, '../dados/licitacoes.json'), 'utf8')));
    if (process.argv.includes('--previa')) { fs.writeFileSync(path.join(__dirname, '../previa-email.html'), boletim.html); console.log(boletim.assunto); } else enviar(boletim);
  } catch (e) { console.error(e.message); process.exit(1); }
}
module.exports = { montar, mensagem };

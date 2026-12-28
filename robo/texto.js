'use strict';
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const desescapar = (t) => String(t || '').replace(/&(#x?[\da-f]+|\w+);/gi, (tudo, c) => (c[0] === '#' ? String.fromCodePoint(/^#x/i.test(c) ? parseInt(c.slice(2), 16) : +c.slice(1)) : ENTIDADES[c.toLowerCase()] ?? tudo));
/* Alguns órgãos publicam o texto com o acento codificado duas vezes: "NÃ£o" volta a ser "Não". */
const consertar = (t) => t.replace(/[\u00c2-\u00df][\u0080-\u00bf]|[\u00e0-\u00ef][\u0080-\u00bf]{2}/g, (s) => { const c = Buffer.from(s, 'latin1').toString('utf8'); return c.includes('\ufffd') ? s : c; });
const limpar = (t) => consertar(String(t || '')).replace(/^\s*(\[[^\]]{2,40}\]\s*-?\s*)+/, '').replace(/\s+/g, ' ').trim();
/* O PNCP usa o horário de Brasília sem fuso; aqui também. */
const brasilia = (d = new Date()) => d.toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(' ', 'T');
const diasEntre = (a, b) => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 864e5);
const http = (u) => (/^https?:\/\//i.test(u || '') ? u : null);

/* Texto todo em maiúsculas cansa: passa para minúsculas, preservando siglas conhecidas. */
const SIGLAS = /\b(ti|tic|soc|siem|ngfw|edr|xdr|mdr|lgpd|icp|sd-wan|mpls|vpn|waf|utm|voip|ip|cpf|cnpj|srp|dns|iaas|saas|mss|cftv|poe|ddos|dlp|noc|lan|wan|wlan|olt|onu|gpon|a[13]|sc|sp|rj|mg|pr|rs|df|mt|ms|rn|pb|rr)\b/g;
function legivel(t) {
  const letras = t.replace(/[^A-Za-zÀ-ú]/g, ''), maiusculas = letras.replace(/[^A-ZÀ-Ú]/g, '').length;
  if (letras.length < 12 || maiusculas / letras.length < 0.6) return t;
  const m = t.toLowerCase().replace(SIGLAS, (s) => s.toUpperCase());
  return m.charAt(0).toUpperCase() + m.slice(1);
}
/* Resumo curto: tira a fórmula de abertura e corta em fim de palavra. */
function resumir(objeto) {
  let t = objeto.replace(/^(a presente licitação tem (por|como) (objeto|objetivo|finalidade)|(constitui |o )?objeto (da presente|desta|deste|do presente) \S+( \S+)? (é|consiste n?[ao]?)|registro de preços? (para|visando|objetivando)( a| à)?( futura| eventual| possível| e|\/| ou)*|contratação de (pessoa jurídica|empresa)( especializada)?( n[ao] ramo)? (para|n[ao]|em|visando)( a| o)?)\s+/i, '');
  if (t.length < 25) t = objeto;
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length <= 230 ? t : t.slice(0, 230).replace(/[\s,;:(]+\S*$/, '') + '…';
}
/* Nome de órgão em maiúsculas: "MUNICIPIO DE PILAR" vira "Municipio de Pilar". Siglas curtas sem vogal ficam. */
const nomeProprio = (t) => ((t.match(/[a-zà-ú]/g) || []).length > (t.match(/[A-ZÀ-Ú]/g) || []).length ? t : t.toLowerCase().replace(/[a-zà-ú\d]+/g, (p, i) => (i && /^(d[aeo]s?|e|em|n[ao]s?|para|por|com|ao?s?)$/.test(p) ? p : /^[^aeiouyà-ú\d]{2,5}$/.test(p) || /^(tre|trt|ufes|sesi|senai|ebc|sa)$/.test(p) ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1))).replace(/\bS\/a\b/g, 'S/A').replace(/\bS\.a\b/g, 'S.A'));
module.exports = { nomeProprio, desescapar, limpar, brasilia, diasEntre, http, legivel, resumir };

# Panthera Pregão

Radar de licitações públicas de cibersegurança, segurança da informação e redes. Lê quatro portais oficiais de manhã e à noite e mostra o que é novo, o que mudou e o que vai ocorrer nos próximos 7 dias.

## Como funciona

- `robo/atualizar.js` roda de manhã e à noite no GitHub Actions. Como o GitHub atrasa agendamentos, há várias tentativas por turno, e `robo/turno.js` deixa só a primeira ler.
- `robo/fontes/` tem um leitor por portal: PNCP, Portal de Compras Públicas, Petronect (Petrobras) e Sanepar. Se um falhar, os outros seguem e ficam os dados anteriores dele.
- `robo/triagem.js` tem os termos de busca e as regras que decidem o que entra e em qual área.
- `robo/mudancas.js` compara cada leitura com a anterior e lê o histórico oficial: adiada, antecipada, suspensa, revogada, anulada, retomada e editada.
- `robo/email.js` envia o boletim depois de cada leitura.
- `dados/licitacoes.json` é o resultado. `dados/fora.json` guarda o que já foi recusado, para não ler de novo.
- A página é estática e sem rastreio. O que cada pessoa acompanha, anota ou exclui fica só no navegador dela.
- `js/regras.js` calcula o prazo de impugnação, decide o que é novidade e valida a cópia de segurança.

## E-mail

O endereço e a senha ficam nos segredos do repositório e não aparecem no código, na página nem no log.

| Segredo | O que é |
|---|---|
| `EMAIL_USUARIO` | conta do Gmail que envia |
| `EMAIL_SENHA_APP` | senha de app dessa conta, não a senha normal |
| `EMAIL_DESTINO` | opcional: quem recebe, se for outro endereço |

Sem os segredos, a página continua atualizando e só o e-mail não sai.

## Limites

- A data é o fim do prazo para enviar proposta, no horário de Brasília. Confirme no edital.
- Só aparece o que foi publicado nesses portais. Licitações-e, BLL, BNC, UNGM (ONU) e parte do Sistema S barram robôs ou pedem captcha.
- A lista de estatais cobertas e não cobertas está em "Como funciona", na página.
- A triagem é automática e pode errar. O resumo é um trecho do objeto publicado.

## Rodar

```
npm run servir        # http://localhost:8141
npm run teste
npm run atualizar     # cerca de um minuto
npm run previa-email  # grava previa-email.html
```

Fontes Inter e Mr De Haviland sob as licenças em `fontes/`.

Be Safe Academy | Powered by Mariana BS

## Aderência

Depois da coleta, `npm run exigencias` lê o termo de referência e o edital de cada licitação aberta (PDF, DOCX e ZIP; precisa do `pdftotext`, do pacote poppler) e grava em `dados/exigencias.json` o que cada um pede. Só relê quando os arquivos mudam.

O percentual é calculado no navegador, em `js/aderencia.js`, a partir do perfil que cada pessoa marca em "Meu perfil". O perfil não é enviado a lugar nenhum e não deve entrar no repositório.

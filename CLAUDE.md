# Clínica Única / Gineco-AI — instruções para o Claude Code

Sistema de clínica única (não é marketplace) com agendamento, prontuário e Gineco-AI. Primeira clínica: Doutora Mayara Miranda, ginecologista e obstetra (CRM-BA 14959, RQE 9726), Maraclin (Maragogipe, BA), Santa Casa São Félix e teleconsulta por Meet manual. Dono: Harrison Costa. Comunicação e interface sempre em português (pt-BR).

## Stack e onde fica cada coisa

- Node sem dependências: `server.mjs` na raiz, frontend em `public/` (`index.html`, `app.js`, `style.css`), dados em `data/`, scripts em `scripts/`.
- No ar na Railway: https://clinica-unica-production.up.railway.app/ (volume em /app/data). Repositório conhecido: rlambaia2023-a11y/clinica-unica.
- Rodar: `npm start` (node server.mjs, porta 3104 local). Sem comando de teste no package.json; confira o README antes de testar.

## Regras que não mudam

- **IA do produto é só Gemini** (Google), nunca OpenAI. Nunca cole chave, senha ou token no código ou no chat; credencial só em variável de ambiente ou no cofre seguro.
- Comunicação e interface sempre em português (pt-BR), tom natural, sem emojis decorativos.
- Nada de nova exposição pública (link, túnel, funnel), gasto ou serviço pago sem aprovação do Harrison.
- Pacientes, prontuário, prescrição e módulo de Tirzepatida só para profissional logada. Cadastro de local de atendimento só na área do profissional, nunca público.
- Gineco-AI (/CaseAnalysis): só caso anonimizado, só Gemini Lite com cache e parada em erro 429, referências só de fontes oficiais, sem chave não inventa análise, fora do escopo gineco/obstétrico recusa.
- Sempre "Doutora Mayara Miranda" por extenso em texto e fala, nunca "Dra." na fala.
- Deploy só com aprovação; a alteração v1.5 (cadastro de locais) estava sem deploy e sem push.
## Como trabalhar gastando pouco crédito

- Uma tarefa por sessão, descrita em uma frase. Terminou, encerre a sessão; assunto novo, sessão nova.
- Antes de executar mudança grande, apresente o plano curto e espere aprovação.
- Leia só os arquivos da tarefa. Não varra o repositório inteiro para se localizar; se não souber onde algo fica, pergunte ou use busca pontual por nome.
- Não releia arquivo que já está no contexto da sessão.
- Implemente e teste na mesma tarefa, com o comando indicado acima quando houver.
- Commit pequeno e descritivo ao fim de cada tarefa aprovada, em português.
- Se algo falhar duas vezes do mesmo jeito, pare e relate o erro em vez de insistir em tentativas caras.

## Estado em 16/12/2026

- v1.5 pronta localmente, aguardando aprovação para publicar; teste real do Gineco-AI com conta profissional pendente.
- Pendentes: endereço do Bom Doutor, horários da Santa Casa, credenciais de WhatsApp/Gemini e autorização do Google Meet.

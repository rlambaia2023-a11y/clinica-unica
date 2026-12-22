// Testes de segurança de "Minhas consultas" (v1.6).
// Dados fictícios, diretório temporário e canal de WhatsApp simulado em
// localhost: nenhum paciente real é criado e nenhuma mensagem real sai.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TEL = "75999990000";
let servidor, stub, base, mensagens = [], dirDados;

function dadosFicticios() {
  return {
    clinica: { nome: "Clínica Única", locais: [], aviso: "Você vê suas consultas informando seu WhatsApp em Minhas consultas.", politicaCancelamento: "sem_cancelamento", politicaCancelamentoTexto: "Sem cancelamento pela página." },
    profissionais: [{ id: "mayara", nome: "Dra. Mayara Miranda", especialidade: "Ginecologia e Obstetrícia" }],
    tiposConsulta: ["Consulta ginecológica"],
    usuariosProfissionais: [],
    agendamentos: [
      { id: 1, codigo: "ABC123", nome: "Paciente Fictícia", telefone: TEL, pacienteId: 10, profissionalId: "mayara", data: "2027-01-10", hora: "09:00", tipoConsulta: "Consulta ginecológica", modalidade: "Online", localId: "online", linkMeet: "https://meet.google.com/abc-defg-hij", motivo: "motivo fictício sigiloso", status: "aguardando", criadoEm: "2026-12-22T00:00:00.000Z" },
      { id: 2, codigo: "XYZ789", nome: "Outra Fictícia", telefone: "75988880000", pacienteId: 11, profissionalId: "mayara", data: "2027-01-10", hora: "10:00", tipoConsulta: "Pré-natal", modalidade: "Online", localId: "online", linkMeet: "", motivo: "outro motivo", status: "aguardando", criadoEm: "2026-12-22T00:00:00.000Z" },
    ],
    listaEspera: [], prontuarios: [],
    pacientes: [{ id: 10, nome: "Paciente Fictícia", telefone: TEL, email: "" }],
    evolucoes: [], anamneses: [], procedimentos: [], planosTratamento: [], prescricoes: [],
    tirzClientes: [], tirzEstoque: [], tirzMovimentacoes: [], tirzPesos: [], tirzFotos: [],
    contador: 20,
  };
}

async function chamar(rota, metodo = "GET", corpo) {
  const r = await fetch(base + rota, { method: metodo, headers: { "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
  return { status: r.status, corpo: await r.json().catch(() => ({})) };
}
async function pedirCodigoEReceber(telefone = TEL) {
  const antes = mensagens.length;
  const r = await chamar("/api/minhas-consultas/codigo", "POST", { telefone });
  assert.equal(r.status, 200);
  assert.equal(mensagens.length, antes + 1, "código deveria ir só para o canal simulado");
  const texto = decodeURIComponent(mensagens[mensagens.length - 1]);
  const m = texto.match(/é (\d{6})\./);
  assert.ok(m, "mensagem simulada deveria conter o código de 6 números");
  return m[1];
}

before(async () => {
  stub = http.createServer((req, res) => { mensagens.push(req.url); res.end("ok"); });
  await new Promise((r) => stub.listen(0, "127.0.0.1", r));
  dirDados = fs.mkdtempSync(path.join(os.tmpdir(), "clinica-unica-teste-"));
  fs.writeFileSync(path.join(dirDados, "dados.json"), JSON.stringify(dadosFicticios()));
  const porta = 20000 + Math.floor(Math.random() * 20000);
  base = `http://127.0.0.1:${porta}`;
  servidor = spawn(process.execPath, ["server.mjs"], {
    cwd: raiz,
    env: { ...process.env, PORT: String(porta), DATA_DIR: dirDados, WHATSAPP_PROVIDER: "callmebot", WHATSAPP_APIKEY: "chave-de-teste", WHATSAPP_CALLMEBOT_URL: `http://127.0.0.1:${stub.address().port}/whatsapp.php`, BREVO_API_KEY: "", EMAIL_REMETENTE: "" },
    stdio: "ignore",
  });
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(base + "/api/health"); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("servidor de teste não subiu");
});
after(() => { servidor?.kill(); stub?.close(); fs.rmSync(dirDados, { recursive: true, force: true }); });

test("health público não mostra contagens clínicas", async () => {
  const r = await chamar("/api/health");
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.corpo).sort(), ["ok", "servico", "versao"]);
  assert.equal(r.corpo.versao, "v1.6");
});

test("telefone sozinho não mostra nome, motivo nem link", async () => {
  const r = await chamar(`/api/meus-agendamentos?telefone=${TEL}`);
  assert.equal(r.status, 401);
  const texto = JSON.stringify(r.corpo);
  assert.ok(!texto.includes("Paciente Fictícia") && !texto.includes("motivo fictício") && !texto.includes("meet.google.com"));
});

test("confirmar só pelo id sequencial é recusado", async () => {
  const r = await chamar("/api/confirmar", "POST", { id: 1 });
  assert.equal(r.status, 401);
});

test("pedido de código é genérico para telefone sem consulta e não envia nada", async () => {
  const antes = mensagens.length;
  const r = await chamar("/api/minhas-consultas/codigo", "POST", { telefone: "75977770000" });
  assert.equal(r.status, 200);
  assert.match(r.corpo.mensagem, /Se houver consulta/);
  assert.equal(mensagens.length, antes);
});

test("código errado conta tentativa e o certo abre só as consultas do telefone", async () => {
  const codigo = await pedirCodigoEReceber();
  const errado = codigo === "000000" ? "000001" : "000000";
  const rErrado = await chamar("/api/minhas-consultas/acessar", "POST", { telefone: TEL, codigo: errado });
  assert.equal(rErrado.status, 401);
  assert.ok(!JSON.stringify(rErrado.corpo).includes("motivo fictício"));
  const r = await chamar("/api/minhas-consultas/acessar", "POST", { telefone: TEL, codigo });
  assert.equal(r.status, 200);
  assert.equal(r.corpo.agendamentos.length, 1);
  assert.equal(r.corpo.agendamentos[0].motivo, "motivo fictício sigiloso");
  assert.equal(r.corpo.agendamentos[0].linkMeet, "https://meet.google.com/abc-defg-hij");
  // Código é de uso único: reusar não entra de novo.
  const reuso = await chamar("/api/minhas-consultas/acessar", "POST", { telefone: TEL, codigo });
  assert.equal(reuso.status, 401);
  // Token confirma a própria consulta, mas não a de outra pessoa pelo id.
  const outra = await chamar("/api/confirmar", "POST", { id: 2, token: r.corpo.token });
  assert.equal(outra.status, 404);
  const propria = await chamar("/api/confirmar", "POST", { id: 1, token: r.corpo.token });
  assert.equal(propria.status, 200);
  assert.equal(propria.corpo.agendamento.status, "confirmado");
  const lista = await chamar("/api/minhas-consultas/lista", "POST", { token: r.corpo.token });
  assert.equal(lista.corpo.agendamentos[0].status, "confirmado");
});

test("cinco tentativas erradas invalidam o código", async () => {
  const tel2 = "75988880000";
  const codigo = await pedirCodigoEReceber(tel2);
  const errado = codigo === "000000" ? "000001" : "000000";
  for (let i = 0; i < 5; i++) {
    const r = await chamar("/api/minhas-consultas/acessar", "POST", { telefone: tel2, codigo: errado });
    assert.equal(r.status, 401);
  }
  const depois = await chamar("/api/minhas-consultas/acessar", "POST", { telefone: tel2, codigo });
  assert.equal(depois.status, 401, "código certo depois de 5 erros não pode entrar");
});

test("área profissional continua exigindo login", async () => {
  for (const rota of ["/api/pacientes", "/api/agenda", "/api/tirz/clientes", "/api/lembretes"]) {
    const r = await chamar(rota);
    assert.equal(r.status, 401, rota);
  }
});

test("disponibilidade pública não devolve id de quem ocupou", async () => {
  const r = await chamar("/api/disponibilidade?profissional=mayara&data=2027-01-10&local=online");
  assert.equal(r.status, 200);
  assert.ok(!JSON.stringify(r.corpo).includes("agendamentoId"));
});

test("código vencido não entra", async () => {
  // Registro vencido gravado direto no arquivo temporário não vale: o
  // servidor lê o banco ao subir. Por isso este caso usa um segundo
  // servidor local, sem canal configurado, com código já vencido.
  const crypto = await import("node:crypto");
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "clinica-unica-teste2-"));
  const dados = dadosFicticios();
  const sal = "sal-de-teste";
  dados.codigosAcesso = [{ telefone: TEL, codigoHash: crypto.createHash("sha256").update(`${sal}:${TEL}:123456`).digest("hex"), sal, expiraEm: Date.now() - 1000, tentativas: 0, enviadoEm: 0, envios: [] }];
  fs.writeFileSync(path.join(dir2, "dados.json"), JSON.stringify(dados));
  const porta = 20000 + Math.floor(Math.random() * 20000);
  const proc = spawn(process.execPath, ["server.mjs"], { cwd: raiz, env: { ...process.env, PORT: String(porta), DATA_DIR: dir2, WHATSAPP_PROVIDER: "", WHATSAPP_APIKEY: "", BREVO_API_KEY: "", EMAIL_REMETENTE: "" }, stdio: "ignore" });
  try {
    let subiu = false;
    for (let i = 0; i < 50 && !subiu; i++) {
      try { const r = await fetch(`http://127.0.0.1:${porta}/api/health`); subiu = r.ok; } catch {}
      if (!subiu) await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(subiu);
    const vencido = await fetch(`http://127.0.0.1:${porta}/api/minhas-consultas/acessar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ telefone: TEL, codigo: "123456" }) });
    assert.equal(vencido.status, 401);
    // Sem canal configurado: avisa com honestidade e não mostra dados.
    const pedido = await fetch(`http://127.0.0.1:${porta}/api/minhas-consultas/codigo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ telefone: TEL }) });
    const corpoPedido = await pedido.json();
    assert.equal(pedido.status, 503);
    assert.match(corpoPedido.erro, /ainda não está configurado/);
    assert.ok(!JSON.stringify(corpoPedido).includes("motivo fictício"));
  } finally {
    proc.kill();
    fs.rmSync(dir2, { recursive: true, force: true });
  }
});

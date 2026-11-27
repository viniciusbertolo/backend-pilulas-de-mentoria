import { randomBytes, randomInt } from "node:crypto";
import QRCode from "qrcode";

const LIMITE_FOTO = 350 * 1024;

async function obterMatricula(query, usuario) {
  if (usuario.matricula) return usuario.matricula;

  for (let tentativa = 0; tentativa < 10; tentativa++) {
    const primeiraParte = String(randomInt(100000)).padStart(5, "0");
    const segundaParte = String(randomInt(1000)).padStart(3, "0");
    const codigo = `PLM${primeiraParte}.EST${segundaParte}`;
    try {
      const resultado = await query(
        "UPDATE usuarios SET matricula = ? WHERE email = ? AND matricula IS NULL",
        [codigo, usuario.email]
      );
      if (resultado.affectedRows) return codigo;
      const [atualizado] = await query("SELECT matricula FROM usuarios WHERE email = ?", [usuario.email]);
      if (atualizado?.matricula) return atualizado.matricula;
      throw new Error("Usuário da carteirinha indisponível");
    } catch (erro) {
      if (erro.code !== "ER_DUP_ENTRY") throw erro;
    }
  }
  throw new Error("Não foi possível gerar uma matrícula única");
}

function decodificarFoto(valor) {
  if (typeof valor !== "string" || valor.length > Math.ceil(LIMITE_FOTO / 3) * 4) return null;
  const foto = Buffer.from(valor, "base64");
  if (
    foto.length < 5 || foto.length > LIMITE_FOTO || foto.toString("base64") !== valor ||
    foto[0] !== 0xff || foto[1] !== 0xd8 || foto[2] !== 0xff ||
    foto[foto.length - 2] !== 0xff || foto[foto.length - 1] !== 0xd9
  ) return null;
  return foto;
}

function validarCPF(valor) {
  if (typeof valor !== "string" || !/^\d{11}$/.test(valor) || /^(\d)\1+$/.test(valor)) return false;
  return [9, 10].every((tamanho) => {
    const soma = Array.from(valor.slice(0, tamanho)).reduce(
      (total, digito, indice) => total + Number(digito) * (tamanho + 1 - indice), 0
    );
    return (soma * 10) % 11 % 10 === Number(valor[tamanho]);
  });
}

async function consultarCursos(query, email) {
  const cursos = await query(
    `SELECT DISTINCT c.nome
     FROM usuario_curso v
     JOIN curso c ON c.ID_CURSO = v.ID_CURSO
     WHERE v.email_usuario = ?
     ORDER BY c.nome`,
    [email]
  );
  return cursos.map(({ nome }) => nome).filter(Boolean);
}

async function consultarAtividade(query, email) {
  const [atividade] = await query(
    `SELECT c.nome AS curso,
            DATE_FORMAT(DATE_ADD(CONVERT_TZ(p.ultima_atividade_em, '+00:00', '-03:00'), INTERVAL 1 YEAR), '%Y-%m-%d') AS validade
     FROM conclui_etapa p
     JOIN curso c ON c.ID_CURSO = p.ID_usuario
     WHERE p.emailUsuario = ? AND p.ultima_atividade_em IS NOT NULL
       AND EXISTS (SELECT 1 FROM usuario_curso v WHERE v.email_usuario = p.emailUsuario AND v.ID_CURSO = p.ID_usuario)
     ORDER BY p.ultima_atividade_em DESC, p.ID_usuario DESC
     LIMIT 1`,
    [email]
  );
  return atividade;
}

async function obterComprovante(query, usuario) {
  if (!usuario.cpf?.trim() || (await consultarCursos(query, usuario.email)).length === 0) return null;
  let codigo = usuario.codigo_comprovante;
  if (!codigo) {
    const novoCodigo = randomBytes(16).toString("hex");
    const resultado = await query(
      "UPDATE usuarios SET codigo_comprovante = ? WHERE email = ? AND codigo_comprovante IS NULL",
      [novoCodigo, usuario.email]
    );
    if (resultado.affectedRows) {
      codigo = novoCodigo;
    } else {
      const [atualizado] = await query("SELECT codigo_comprovante FROM usuarios WHERE email = ?", [usuario.email]);
      codigo = atualizado?.codigo_comprovante;
    }
  }
  if (!codigo) return null;
  const url = `https://pilulasdementoria.com.br/#comprovante=${codigo}`;
  const qr = await QRCode.toDataURL(url, { width: 320, margin: 4, errorCorrectionLevel: "M" });
  return { url, qr };
}

function consultarComprovante(query, privado = false) {
  return async (email, req, res) => {
    res.set("X-Robots-Tag", "noindex, nofollow");
    const { codigo } = req.params;
    if (!/^[a-f0-9]{32}$/.test(codigo)) return res.sendStatus(404);
    const [usuario] = await query(
      `SELECT email, nome, matricula, cpf, data_nascimento
       FROM usuarios WHERE codigo_comprovante = ?${privado ? " AND email = ?" : ""}`,
      privado ? [codigo, email] : [codigo]
    );
    if (!usuario?.matricula || !usuario.cpf?.trim()) return res.sendStatus(404);
    const cursos = await consultarCursos(query, usuario.email);
    if (cursos.length === 0) return res.sendStatus(404);
    const atividade = await consultarAtividade(query, usuario.email);
    const dados = {
      nome: usuario.nome,
      matricula: usuario.matricula,
      cpf: privado ? usuario.cpf : `***.***.***-${usuario.cpf.slice(-2)}`,
      cursos,
      validade: atividade?.validade ?? null
    };
    if (privado) {
      dados.email = usuario.email;
      dados.data_nascimento = usuario.data_nascimento;
    }
    return res.json(dados);
  };
}

export default function registrarRotasCarteirinha(app, query, conferirSenha) {
  function comCredenciais(acao) {
    return async (req, res) => {
      res.set("Cache-Control", "no-store");
      const { email, password } = req.body ?? {};
      if (typeof email !== "string" || !email || typeof password !== "string" || !password) {
        return res.sendStatus(401);
      }
      try {
        const [conta] = await query("SELECT email, password FROM usuarios WHERE email = ?", [email]);
        if (!conta || !(await conferirSenha(password, conta.password))) return res.sendStatus(401);
        return await acao(conta.email, req, res);
      } catch (erro) {
        console.error("Erro na carteirinha:", erro.code || erro.message);
        return res.sendStatus(500);
      }
    };
  }

  app.post("/carteirinha", comCredenciais(async (email, req, res) => {
    const [usuario] = await query("SELECT * FROM usuarios WHERE email = ?", [email]);
    if (!usuario) return res.sendStatus(404);
    const matricula = await obterMatricula(query, usuario);
    const [atividade, comprovante] = await Promise.all([
      consultarAtividade(query, email),
      obterComprovante(query, usuario)
    ]);
    const { nome, data_nascimento, cpf, foto } = usuario;
    return res.json({
      email, nome, data_nascimento, matricula, cpf: cpf?.trim() || null,
      curso: atividade?.curso ?? null, validade: atividade?.validade ?? null, comprovante,
      foto: foto?.toString("base64") ?? null
    });
  }));

  app.put("/carteirinha/cpf", comCredenciais(async (email, req, res) => {
    const { cpf } = req.body;
    if (!validarCPF(cpf)) return res.sendStatus(422);
    await query(
      "UPDATE usuarios SET cpf = ? WHERE email = ? AND (cpf IS NULL OR TRIM(cpf) = '')",
      [cpf, email]
    );
    const [usuario] = await query("SELECT email, cpf, codigo_comprovante FROM usuarios WHERE email = ?", [email]);
    if (!usuario?.cpf) return res.sendStatus(404);
    const comprovante = await obterComprovante(query, usuario);
    return res.json({ cpf: usuario.cpf, comprovante });
  }));

  app.put("/carteirinha/foto", comCredenciais(async (email, req, res) => {
    const foto = decodificarFoto(req.body.foto);
    if (!foto) return res.sendStatus(400);
    await query("UPDATE usuarios SET foto = ? WHERE email = ?", [foto, email]);
    return res.sendStatus(204);
  }));

  const consultaPublica = consultarComprovante(query);
  app.get("/matricula/verificacao/:codigo", async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      return await consultaPublica(null, req, res);
    } catch (erro) {
      console.error("Erro na verificação de matrícula:", erro.code || erro.message);
      return res.sendStatus(500);
    }
  });
  app.post("/matricula/verificacao/:codigo", comCredenciais(consultarComprovante(query, true)));
}

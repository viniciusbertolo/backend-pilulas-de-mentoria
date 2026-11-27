import { randomInt } from "node:crypto";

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
    const { nome, data_nascimento, cpf, validade, foto } = usuario;
    return res.json({ email, nome, data_nascimento, cpf, validade, matricula, foto: foto?.toString("base64") ?? null });
  }));

  app.put("/carteirinha/foto", comCredenciais(async (email, req, res) => {
    const foto = decodificarFoto(req.body.foto);
    if (!foto) return res.sendStatus(400);
    await query("UPDATE usuarios SET foto = ? WHERE email = ?", [foto, email]);
    return res.sendStatus(204);
  }));
}

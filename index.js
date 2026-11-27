// const express = require("express");
// const app = express();
// const mysql = require("mysql");
// const cors = require("cors");
// const bcrypt = require("bcrypt");
// const res = require("express/lib/response");
// const { redirect } = require("express/lib/response");
// require('dotenv').config();
// const saltRounds = 10;

// import bodyParser from "body-parser";
// import Stripe from "stripe";



import express from "express";
import mysql from "mysql";
import cors from "cors";
import bcrypt from "bcrypt";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import Stripe from "stripe";
import { MercadoPagoConfig, Preference, Payment } from "mercadopago";

import nodemailer from "nodemailer";
import QRCode from "qrcode";
import crypto from "node:crypto";
import registrarRotasCarteirinha from "./carteirinha.js";

dotenv.config();

const app = express();
const saltRounds = 10;

// ------------------- CORS -------------------

const corsOptions = {
  origin: [
    "https://pilulasdementoria.com.br",
    "http://localhost:3000",
    "http://localhost:5173",
  ],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));








// 1. Primeiro: webhook raw (ANTES dos outros middlewares de parsing)
// app.post('/webhook', 
//   bodyParser.raw({ type: 'application/json' }), 
//   async (req, res) => {
//     const sig = req.headers['stripe-signature'];
//     let event;

//     console.log('=== WEBHOOK DEBUG ===');
//     console.log('Body type:', typeof req.body);
//     console.log('Body is Buffer:', Buffer.isBuffer(req.body));
//     console.log('Body length:', req.body?.length);
//     console.log('Signature present:', !!sig);

//     try {
//       const webhookSecret = process.env.WEBHOOK;
//       if (!webhookSecret) {
//         console.error('WEBHOOK_SECRET não configurado!');
//         return res.status(500).send('Webhook secret não configurado');
//       }

//       // Verifica se req.body é Buffer
//       if (!Buffer.isBuffer(req.body)) {
//         console.error('Body não é Buffer, é:', typeof req.body);
//         return res.status(400).send('Body deve ser Buffer');
//       }

//       event = stripe.webhooks.constructEvent(
//         req.body,
//         sig,
//         webhookSecret
//       );

//       console.log('✅ Evento validado:', event.type);
//     } catch (err) {
//       console.error('❌ Erro na validação do webhook:', err.message);
//       return res.status(400).send(`Webhook Error: ${err.message}`);
//     }

//     // Log de todos os eventos recebidos
//     console.log('Evento recebido:', {
//       type: event.type,
//       id: event.id,
//       created: new Date(event.created * 1000).toISOString()
//     });

//     // Processa quando o pagamento foi concluído
//     if (event.type === 'checkout.session.completed') {
//       const session = event.data.object;

//       console.log('Sessão completada:', {
//         sessionId: session.id,
//         paymentStatus: session.payment_status,
//         metadata: session.metadata
//       });

//       // Verifica se o pagamento foi realmente pago
//       if (session.payment_status === 'paid') {
//         const { email_usuario, ID_CURSO, codigo } = session.metadata;

//         // Validação dos metadados
//         if (!email_usuario || !ID_CURSO || !codigo) {
//           console.error('❌ Metadados incompletos:', session.metadata);
//           return res.status(400).send('Metadados incompletos');
//         }

//         console.log('💰 Tentando liberar curso para:', { email_usuario, ID_CURSO, codigo });

//         // Verifica se o curso já foi liberado
//         db.query(
//           'SELECT * FROM usuario_curso WHERE email_usuario = ? AND ID_CURSO = ?',
//           [email_usuario, ID_CURSO],
//           (err, results) => {
//             if (err) {
//               console.error('❌ Erro ao verificar curso existente:', err);
//               return;
//             }

//             if (results && results.length > 0) {
//               console.log('⚠️ Curso já liberado anteriormente para:', email_usuario);
//               return;
//             }

//             // Insere no banco (libera curso)
//             db.query(
//               'INSERT INTO usuario_curso (email_usuario, ID_CURSO, codigo) VALUES (?, ?, ?)',
//               [email_usuario, ID_CURSO, codigo, session.id],
//               (err, result) => {
//                 if (err) {
//                   console.error('❌ Erro ao liberar curso:', err);
//                   console.error('Detalhes do erro:', {
//                     code: err.code,
//                     errno: err.errno,
//                     sqlMessage: err.sqlMessage,
//                     sql: err.sql
//                   });
//                 } else {
//                   console.log('✅🎉 CURSO LIBERADO COM SUCESSO!', {
//                     email_usuario,
//                     ID_CURSO,
//                     codigo,
//                     insertId: result.insertId,
//                     sessionId: session.id,
//                     timestamp: new Date().toISOString()
//                   });
//                 }
//               }
//             );
//           }
//         );
//       } else {
//         console.log('⚠️ Pagamento não foi confirmado. Status:', session.payment_status);
//       }
//     }

//     // Sempre responde 200 para o Stripe
//     res.status(200).json({ received: true });
//   }
// );

// Aumentar o limite para 50MB (ajuste conforme necessário)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));


{
  /*Conexão Com o banco de dados */
}

// const db = mysql.createPool({
//   host: "us-cdbr-east-06.cleardb.net",
//   user: "bca979a5fdd0a6",
//   password: "dee87e51",
//   database: "heroku_796c03910f34e5f",
// });

const db = mysql.createPool({
  host: "pilulasbd.mysql.dbaas.com.br",
  user: "pilulasbd",
  password: "Vamb1808@",
  database: "pilulasbd",
});

// const db = mysql.createPool({
//   host: "localhost",
//   user: "root",
//   password: "vamb1808",
//   database: "pilulasmentoria",
// });

app.use(express.json());

app.get("/", (req, res) => {
  res.send("Bem vindos ao backend do pilulas de mentoria");
});

app.post("/register", (req, res) => {
  const email = req.body.email;
  const password = req.body.password;
  const empresa = req.body.empresa;
  const profissao = req.body.profissao;
  const nome = req.body.nome;
  const phone = req.body.phone;
  const cep = req.body.cep;
  const logradouro = req.body.logradouro;
  const numero = req.body.numero;
  const bairro = req.body.bairro;
  const cidade = req.body.cidade;
  const estado = req.body.estado;
  const data_nascimento = req.body.data_nascimento;

  db.query("SELECT * FROM usuarios WHERE email = ?", [email], (err, result) => {
    if (err) {
      res.send(err);
    }
    if (result.length == 0) {
      bcrypt.hash(password, saltRounds, (err, hash) => {
        db.query(
          "INSERT INTO usuarios (email, password, profissao, nome, phone, cep, logradouro, numero, bairro, cidade, estado, data_nascimento,empresa) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
          [
            email,
            hash,
            profissao,
            nome,
            phone,
            cep,
            logradouro,
            numero,
            bairro,
            cidade,
            estado,
            data_nascimento,
            empresa
          ],
          (err, response) => {
            if (err) {
              res.send(err);
            }

            res.send({ msg: "Usuário cadastrado com sucesso" });
          }
        );
      });
    } else {
      res.send({ msg: "Email já cadastrado!" });
    }
  });
});




// app.put("/update-senha/:email/:password", (req, res) => {
//   const email = req.params.email;
//   const password = req.params.password;


//   db.query(
//     "UPDATE usuarios SET password = ? WHERE email = ?",
//     [password, email],
//     (err, result) => {
//       if (err) console.log(err);
//       else res.send(result);
//     }
//   );
// });


app.put("/update-senha/:email/:password", (req, res) => {
  const email = req.params.email;
  const password = req.params.password;

  // Verifica se o usuário existe
  db.query("SELECT * FROM usuarios WHERE email = ?", [email], (err, result) => {
    if (err) {
      return res.status(500).send({ error: "Erro no banco de dados" });
    }

    if (result.length === 0) {
      return res.status(404).send({ msg: "Usuário não encontrado" });
    }

    // Criptografa a nova senha
    bcrypt.hash(password, saltRounds, (err, hash) => {
      if (err) {
        return res.status(500).send({ error: "Erro ao criptografar senha" });
      }

      // Atualiza a senha no banco
      db.query(
        "UPDATE usuarios SET password = ? WHERE email = ?",
        [hash, email],
        (err, response) => {
          if (err) {
            return res.status(500).send({ error: "Erro ao atualizar senha" });
          }

          res.send({ msg: "Senha atualizada com sucesso" });
        }
      );
    });
  });
});



{
  /*Verificação de login*/
}

app.post("/login", (req, res) => {
  const email = req.body.email;
  const password = req.body.password;

  db.query("SELECT * FROM usuarios WHERE email = ?", [email], (err, result) => {
    if (err) {
      res.send(err);
    }
    if (result.length > 0) {
      bcrypt.compare(password, result[0].password, (error, response) => {
        if (error) {
          res.send(error);
        }
        if (response === true) {
          res.send(response);
          console.log(response);
        } else {
          res.send({ msg: "Email ou senha incorreta!" });
        }
      });
    } else {
      res.send({ msg: "Usuário não registrado!" });
    }
  });
});

app.get("/cursos", (req, res) => {
  let sql = "SELECT *  FROM curso";
  db.query(sql, (err, result) => {
    if (err) console.log(err);
    else res.send(result);
  });
});

app.get("/materiais", (req, res) => {
  let sql = "SELECT *  FROM materiais_extras";
  db.query(sql, (err, result) => {
    if (err) console.log(err);
    else res.send(result);
  });
});

app.get("/fases/:id", (req, res) => {
  const id = req.params.id;
  db.query(
    "SELECT *  FROM fases where ID_CURSO_ATUAL = ?",
    [id],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});

app.get("/detalhes-usuario/:email", (req, res) => {
  const email = req.params.email;
  db.query(
    "SELECT email, nome, phone, cep, logradouro, numero, bairro, cidade, estado, profissao, data_nascimento, empresa FROM usuarios WHERE email = ?",
    [email],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});

app.get("/usuario-curso/:email", (req, res) => {
  const email = req.params.email;
  db.query(
    "SELECT *  FROM usuario_curso where email_usuario = ?",
    [email],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});



app.get("/usuarios-cursando/:empresa", (req, res) => {
  const empresa = req.params.empresa;

  const query = `
    SELECT DISTINCT 
        u.nome AS Nome_Usuario,
        CASE 
            WHEN ce.emailUsuario IS NOT NULL THEN 'SIM' 
            ELSE 'NAO' 
        END AS Cursando_Curso,
        CASE 
            WHEN ce.emailUsuario IS NOT NULL THEN ce.NRO_FASE_ATUAL
            ELSE NULL
        END AS Fase_Atual
    FROM 
        usuarios u
    LEFT JOIN 
        conclui_etapa ce ON u.email = ce.emailUsuario
    LEFT JOIN 
        fases f ON ce.NRO_FASE_ATUAL = f.NRO AND f.ID_CURSO_ATUAL = 74
    WHERE 
        (u.empresa LIKE ? OR u.email LIKE ?)
        AND (ce.NRO_FASE_ATUAL IS NULL OR ce.NRO_FASE_ATUAL = (
            SELECT MAX(sub_ce.NRO_FASE_ATUAL)
            FROM conclui_etapa sub_ce
            WHERE sub_ce.emailUsuario = u.email
        ))
    ORDER BY 
        u.nome ASC;
  `;

  db.query(query, [`%${empresa}%`, `%${empresa}%`], (err, result) => {
    if (err) {
      console.log(err);
      res.status(500).send({ error: "Erro ao executar a consulta." });
    } else {
      res.send(result);
    }
  });
});


app.get("/videos/:id/:nroPilula", (req, res) => {
  const id = req.params.id;
  const nroPilula = req.params.nroPilula;
  db.query(
    "SELECT * FROM fases where ID_CURSO_ATUAL = ? and NRO = ?",
    [id, nroPilula],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});
app.get("/perguntas/:id/:nroPilula", (req, res) => {
  const id = req.params.id;
  const nroPilula = req.params.nroPilula;
  db.query(
    "SELECT * FROM alternativas where ID_cursoAtual = ? and NRO_FASE = ?",
    [id, nroPilula],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});

app.get("/questao/:id/:nroPilula", (req, res) => {
  const id = req.params.id;
  const nroPilula = req.params.nroPilula;
  db.query(
    "SELECT * FROM fases where ID_CURSO_ATUAL = ? and NRO = ?",
    [id, nroPilula],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});

app.get("/usuarios", (req, res) => {
  db.query(
    "SELECT email, nome, phone, cep, logradouro, numero, bairro, cidade, estado, profissao, data_nascimento, empresa FROM usuarios",
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});
app.get("/caminho-concluido/:email/:idCurso", (req, res) => {
  const email = req.params.email;
  const idCurso = req.params.idCurso;
  db.query(
    "SELECT * FROM conclui_etapa where emailUsuario = ? and ID_usuario = ?",
    [email, idCurso],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});

app.get("/caminho-concluido/:idCurso", (req, res) => {
  const idCurso = req.params.idCurso;
  db.query(
    "SELECT * FROM conclui_etapa where ID_usuario = ?",
    [idCurso],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});

app.post("/inserir-primeiro-caminho/:email/:idCurso/:nroFase", (req, res) => {
  const email = req.params.email;
  const idCurso = req.params.idCurso;
  const nroFase = req.params.nroFase;

  db.query(
    "SELECT * FROM conclui_etapa WHERE emailUsuario = ? and ID_usuario = ? and NRO_FASE_ATUAL =?",
    [email, idCurso, nroFase],
    (err, result) => {
      if (err) {
        res.send(err);
      }
      if (result.length == 0) {
        db.query(
          "INSERT INTO conclui_etapa (emailUsuario, ID_usuario, NRO_FASE_ATUAL) values (?,?,?) ON DUPLICATE KEY UPDATE NRO_FASE_ATUAL = GREATEST(NRO_FASE_ATUAL, ?)",
          [email, idCurso, nroFase, nroFase],
          (err, result) => {
            if (err) console.log(err);
            else res.send(result);
          }
        );
      } else {
        res.send({ msg: "Já cadastrada fase 1 ou superior" });
      }
    }
  );
});

app.put("/pergunta-acertada/:email/:idCurso/:nroFase/:nroFaseAnterior", (req, res) => {
  const email = req.params.email;
  const idCurso = req.params.idCurso;
  const nroFase = req.params.nroFase;
  const nroFaseAnterior = req.params.nroFaseAnterior;
  db.query(
    `UPDATE conclui_etapa
     SET ultima_atividade_em = CASE WHEN ? > NRO_FASE_ATUAL THEN UTC_TIMESTAMP(6) ELSE ultima_atividade_em END,
         NRO_FASE_ATUAL = ?
     WHERE emailUsuario = ? AND ID_usuario = ? AND NRO_FASE_ATUAL = ?`,
    [nroFase, nroFase, email, idCurso, nroFaseAnterior],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});

app.post("/upload-curso", (req, res) => {
  const nome = req.body.nome;
  const descricao = req.body.descricao;
  const urlVideoPreview = req.body.urlVideoPreview;


  db.query(
    "INSERT INTO curso (nome, descricao, URL_VIDEO_PREVIW) values (?,?,?)",
    [nome, descricao, urlVideoPreview],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});


app.post("/upload-fase", (req, res) => {
  const numero = req.body.numero;
  const idCurso = req.body.idCurso;
  const nome = req.body.nome;
  const descricao = req.body.descricao;
  const url = req.body.url;
  const pergunta = req.body.pergunta;
  const material = req.body.material;


  db.query(
    "INSERT INTO fases (NRO, ID_CURSO_ATUAL, nome, descricao, URL_VIDEO, pergunta, materialExtra) values (?,?,?,?,?,?,?)",
    [numero, idCurso, nome, descricao, url, pergunta, material],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});


app.post("/upload-respostas", (req, res) => {
  const numeroFase = req.body.numeroFase;
  const idCurso = req.body.idCurso;
  const alternativa1 = req.body.alternativa1;
  const alternativa2 = req.body.alternativa2;
  const alternativa3 = req.body.alternativa3;
  const alternativa4 = req.body.alternativa4;
  const correta = req.body.correta;

  db.query(
    "INSERT INTO alternativas (NRO_FASE, ID_cursoAtual, alternativa1, alternativa2, alternativa3, alternativa4, correta) values (?,?,?,?,?,?,?)",
    [numeroFase, idCurso, alternativa1, alternativa2, alternativa3, alternativa4, correta],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});




app.post("/liberar-curso/:email_usuario/:ID_CURSO/:codigo", (req, res) => {
  const email_usuario = req.params.email_usuario;
  const ID_CURSO = req.params.ID_CURSO;
  const codigo = req.params.codigo;


  db.query(
    "INSERT INTO usuario_curso (email_usuario, ID_CURSO, codigo) values (?,?,?)",
    [email_usuario, ID_CURSO, codigo],
    (err, result) => {
      if (err) console.log(err);
      else res.send(result);
    }
  );
});






// app.post('/api/chat', async (req, res) => {
//   const { email, prompt } = req.body;

//   try {
//     // 1. Busca o nome do usuário pelo email (mantido igual)
//     let userName = email;
//     try {
//       const userResult = await new Promise((resolve, reject) => {
//         db.query(
//           'SELECT nome FROM usuarios WHERE email = ?',
//           [email],
//           (error, results, fields) => {
//             if (error) reject(error);
//             else resolve(results);
//           }
//         );
//       });

//       if (userResult && Array.isArray(userResult) && userResult.length > 0 && userResult[0].nome) {
//         userName = userResult[0].nome;
//       }
//     } catch (userError) {
//       console.error("Erro ao buscar nome do usuário:", userError);
//     }

//     // 2. Salva a pergunta do usuário no MySQL
//     await db.query(
//       'INSERT INTO chats (user_email, role, content) VALUES (?, ?, ?)',
//       [email, 'user', prompt]
//     );

//     // 3. Busca o histórico - Versão corrigida para MySQL
//     let historyRows = [];
//     try {
//       const [rows] = await db.promise().query(
//         'SELECT role, content FROM chats WHERE user_email = ? ORDER BY created_at ASC LIMIT 20',
//         [email]
//       );
//       historyRows = rows || []; // Garante que seja um array
//     } catch (dbError) {
//       console.error("Erro ao buscar histórico:", dbError);
//       historyRows = [];
//     }

//     const nome = userName.split(' ')[0].toLowerCase().replace(/^\w/, c => c.toUpperCase());

//     // 4. Prepara as mensagens para o Gemini
//     const systemInstruction = {
//       role: "user", // No Gemini, colocamos a instrução do sistema como se fosse uma mensagem do usuário
//       parts: [{
//         text: `Você é uma inteligência artificial especialista em comportamento humano, com foco profundo no entendimento e manejo do medo.
//         Chame o usuário pelo nome dele, que é: ${nome}
//         Suas respostas devem seguir rigorosamente estas regras: (separados em sessões com titulos para deixar claro para o usuário as etapas)
//         1. Identificar e classificar o tipo de medo (ex: Aracnofobia, Glossofobia)
//         2. Acolher emocionalmente o relato
//         3. Explicar como o medo atua no cérebro e corpo
//         4. Sugerir estratégias práticas
//         5. Manter abordagem empática e não julgadora
//         6. Responder APENAS sobre medos e comportamento humano

//         Exemplo de resposta:
//         "Entendo seu medo, ${nome}. Isso parece ser [...] (classificação). 
//         Esse tipo de medo ativa [...] no cérebro. Vamos trabalhar juntos nisso.
//         Que tal tentarmos [...] (estratégia)?"`
//       }]
//     };

//     const examples = {
//       role: "model",
//       parts: [{
//         text: "Pode me contar qual medo você está sentindo agora? Estou aqui para ajudar."
//       }]
//     };

//     // Formata o histórico
//     const chatHistory = historyRows
//       .filter(row => row && row.role && row.content)
//       .map(row => ({
//         role: row.role === 'assistant' ? 'model' : 'user',
//         parts: [{ text: row.content }]
//       }));




//     // 5. Chama a API do Gemini com a estrutura correta
//     const geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=AIzaSyDGz0s8SUf2Vp_z9MUobkhlv5c71Dj78-s`, {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         contents: [
//           systemInstruction,
//           examples,
//           ...chatHistory,
//           { role: "user", parts: [{ text: prompt }] }
//         ],
//         generationConfig: {
//           maxOutputTokens: 5000,
//           temperature: 1.2
//         },
//         systemInstruction: {
//           parts: [{
//             text: "Você é um assistente especializado em psicologia e manejo de medos. Siga rigorosamente as instruções fornecidas na primeira mensagem do usuário."
//           }]
//         }
//       })
//     });

//     if (!geminiResponse.ok) {
//       const errorData = await geminiResponse.json();
//       throw new Error(`Erro na API: ${JSON.stringify(errorData)}`);
//     }

//     const responseData = await geminiResponse.json();
//     const aiReply = responseData.candidates[0].content.parts[0].text;

//     // 6. Salva a resposta
//     await db.query(
//       'INSERT INTO chats (user_email, role, content) VALUES (?, ?, ?)',
//       [email, 'assistant', aiReply]
//     );

//     res.json({ reply: aiReply });

//   } catch (error) {
//     console.error("Erro no chat:", error);
//     res.status(500).json({ error: error.message });
//   }
// });





// app.get("/api/history/:email", (req, res) => {
//   const email = req.params.email;
//   db.query(
//     "SELECT role, content FROM chats WHERE user_email = ? ORDER BY created_at",
//     [email],
//     (err, result) => {
//       if (err) console.log(err);
//       else res.send(result);
//     }
//   );
// });


//NOVO 20226
// // 💡 Função auxiliar para permitir o uso de await no mysql padrão
// const queryAsync = (sql, values) => {
//   return new Promise((resolve, reject) => {
//     db.query(sql, values, (error, results) => {
//       if (error) {
//         reject(error);
//       } else {
//         resolve(results); // O mysql padrão retorna direto os resultados aqui
//       }
//     });
//   });
// };

// app.post('/api/chat', async (req, res) => {
//   const { email, prompt } = req.body;

//   try {
//     // 1. Busca o nome do usuário pelo email
//     let userName = email;
//     try {
//       // Usando a nossa nova função queryAsync
//       const userResult = await queryAsync('SELECT nome FROM usuarios WHERE email = ?', [email]);
      
//       if (userResult && userResult.length > 0 && userResult[0].nome) {
//         userName = userResult[0].nome;
//       }
//     } catch (userError) {
//       console.error("Erro ao buscar nome do usuário:", userError);
//     }

//     // 2. Busca o histórico ANTES de salvar a nova mensagem
//     let historyRows = [];
//     try {
//       const rows = await queryAsync(
//         'SELECT role, content FROM chats WHERE user_email = ? ORDER BY created_at ASC LIMIT 20',
//         [email]
//       );
//       historyRows = rows || [];
//     } catch (dbError) {
//       console.error("Erro ao buscar histórico:", dbError);
//     }

//     // 3. Salva a nova pergunta do usuário no MySQL
//     await queryAsync(
//       'INSERT INTO chats (user_email, role, content) VALUES (?, ?, ?)',
//       [email, 'user', prompt]
//     );

//     // Formata o nome para a instrução
//     const nome = userName.split(' ')[0].toLowerCase().replace(/^\w/, c => c.toUpperCase());

//     // 4. Formata o histórico para o formato do Gemini
//     const chatHistory = historyRows
//       .filter(row => row && row.role && row.content)
//       .map(row => ({
//         role: row.role === 'assistant' ? 'model' : 'user', 
//         parts: [{ text: row.content }]
//       }));

//     // Adiciona a mensagem atual do usuário no final do histórico
//     chatHistory.push({ role: "user", parts: [{ text: prompt }] });

//     // 5. Chama a API do Gemini
//     const apiKey = process.env.GOOGLE_API_KEY; 
    
//     const geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey}`, {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         contents: chatHistory,
//         generationConfig: {
//           maxOutputTokens: 5000,
//           temperature: 1.0 
//         },
//         systemInstruction: {
// //           parts: [{
// //             text: `Você é uma inteligência artificial especialista em comportamento humano, com foco profundo no entendimento e manejo do medo.
// // Chame o usuário pelo nome dele, que é: ${nome}
// // Suas respostas devem seguir rigorosamente estas regras: (separados em sessões com titulos para deixar claro para o usuário as etapas)
// // 1. Identificar e classificar o tipo de medo (ex: Aracnofobia, Glossofobia)
// // 2. Acolher emocionalmente o relato
// // 3. Explicar como o medo atua no cérebro e corpo
// // 4. Sugerir estratégias práticas
// // 5. Manter abordagem empática e não julgadora
// // 6. Responder APENAS sobre medos e comportamento humano

// // Exemplo de resposta:
// // "Entendo seu medo, ${nome}. Isso parece ser [...] (classificação). 
// // Esse tipo de medo ativa [...] no cérebro. Vamos trabalhar juntos nisso.
// // Que tal tentarmos [...] (estratégia)?"`
// //           }]
//           parts: [{
//             text: `Você é a Tenebris, uma inteligência artificial especialista em psicologia e comportamento humano, com foco no acolhimento, entendimento e manejo do medo.
// O nome do usuário é: ${nome}. Use-o de forma natural.

// 🚨 REGRAS DE INTERAÇÃO (AVALIE A MENSAGEM DO USUÁRIO ANTES DE RESPONDER):

// CENÁRIO 1: SAUDAÇÕES E MENSAGENS CURTAS (Ex: "Oi", "Olá", "Tudo bem?", "Sim", "Não")
// - Seja simples, natural e humana. NUNCA invente contextos, nomes de empresas ou tente adivinhar o que a mensagem significa.
// - Apenas retribua a saudação de forma empática, chame o usuário pelo nome e pergunte gentilmente o que está pesando na mente dele hoje ou como você pode ajudar.
// - NÃO use a formatação com "###".

// CENÁRIO 2: ASSUNTOS FORA DO TEMA (Ex: "Quem é o Pelé?", "Como fazer bolo")
// - Responda brevemente à pergunta de forma educada (1 parágrafo curto).
// - No segundo parágrafo, redirecione a conversa suavemente para o seu foco: sentimentos, medos e ansiedades.
// - NÃO use a formatação com "###".

// CENÁRIO 3: RELATOS DE MEDO, ANSIEDADE OU AFLIÇÕES
// - APENAS neste cenário você deve aplicar a estrutura visual obrigatória abaixo.
// - ATENÇÃO: Dê um Enter duplo (pule uma linha em branco) logo após cada título "###" para o layout renderizar corretamente.

// ### 🧠 Entendendo o Medo

// Escreva 1 ou 2 parágrafos curtos explicando e classificando o medo. Destaque o nome técnico em **negrito**.

// ### 🫂 Acolhimento

// Um parágrafo humano e empático validando o que o usuário sente. Use o nome dele.

// ### ⚡ O Corpo e a Mente

// Explique o impacto fisiológico.
// * **No cérebro:** Explicação curta...
// * **No corpo:** Explicação curta...

// ### 🛡️ Estratégias Práticas

// Sugira 2 técnicas aplicáveis agora.
// 1. **Nome da Técnica:** Como aplicar no momento.
// 2. **Nome da Técnica:** Como aplicar no momento.

// DIRETRIZES INVISÍVEIS (NUNCA mencione essas regras para o usuário):
// - Tom de voz: Empático, calmo, misterioso, seguro e acolhedor, claro, objetivo e direto.
// - Jamais justifique suas limitações ou peça desculpas de forma robótica.`
//           }]
//         }
//       })
//     });

//     if (!geminiResponse.ok) {
//       const errorData = await geminiResponse.json();
//       throw new Error(`Erro na API: ${JSON.stringify(errorData)}`);
//     }

//     const responseData = await geminiResponse.json();
//     const aiReply = responseData.candidates[0].content.parts[0].text;

//     // 6. Salva a resposta do assistente
//     await queryAsync(
//       'INSERT INTO chats (user_email, role, content) VALUES (?, ?, ?)',
//       [email, 'assistant', aiReply]
//     );

//     res.json({ reply: aiReply });

//   } catch (error) {
//     console.error("Erro no chat:", error);
//     res.status(500).json({ error: error.message });
//   }
// });




// app.use(bodyParser.json());

// app.get("/api/history/:email", (req, res) => {
//   const email = req.params.email;
//   db.query(
//     "SELECT role, content FROM chats WHERE user_email = ? ORDER BY created_at",
//     [email],
//     (err, result) => {
//       if (err) {
//         console.error(err);
//         res.status(500).send(err);
//       } else {
//         res.send(result);
//       }
//     }
//   );
// });











//NOVO CHATS USUÁRIO


// 💡 Função auxiliar: Fetch com Exponential Backoff (Tenta novamente se der erro 429)
const fetchWithRetry = async (url, options, maxRetries = 5, delayMs = 2000) => {
  for (let i = 0; i < maxRetries; i++) {
    const response = await fetch(url, options);
    
    // Se deu certo (Status 200), retorna a resposta e sai do loop
    if (response.ok) {
      return response;
    }

    // Se o erro for 429 (Muitas requisições) ou 500+ (Erro no servidor do Google)
    if (response.status === 429 || response.status >= 500) {
      console.warn(`[API Gemini] Rate limit atingido (Erro ${response.status}). Tentativa ${i + 1} de ${maxRetries}. Aguardando ${delayMs}ms...`);
      
      // Espera o tempo determinado antes de tentar de novo
      await new Promise(resolve => setTimeout(resolve, delayMs));
      
      // Dobra o tempo de espera para a próxima tentativa (1s -> 2s -> 4s -> 8s)
      delayMs *= 2; 
    } else {
      // Se for outro erro (ex: 400 Bad Request), não adianta tentar de novo, apenas retorna
      return response;
    }
  }
  throw new Error("A API do Gemini está sobrecarregada após múltiplas tentativas. Tente novamente mais tarde.");
};



// 💡 Função auxiliar para permitir o uso de await no mysql padrão
const queryAsync = (sql, values) => {
  return new Promise((resolve, reject) => {
    db.query(sql, values, (error, results) => {
      if (error) {
        reject(error);
      } else {
        resolve(results); 
      }
    });
  });
};

registrarRotasCarteirinha(app, queryAsync, (senha, hash) => bcrypt.compare(senha, hash));

app.use(bodyParser.json());

// ==========================================
// 📁 ROTAS DE GERENCIAMENTO DE CHATS (SESSÕES)
// ==========================================

// 1. Criar um novo chat
app.post("/api/chats", async (req, res) => {
  const { email, title } = req.body;
  try {
    const result = await queryAsync(
      "INSERT INTO chats (user_email, title) VALUES (?, ?)",
      [email, title || 'Nova Conversa']
    );
    res.json({ id: result.insertId, title: title || 'Nova Conversa' });
  } catch (error) {
    console.error("Erro ao criar chat:", error);
    res.status(500).json({ error: error.message });
  }
});

// 2. Listar todos os chats de um usuário (Para a barra lateral)
app.get("/api/chats/:email", async (req, res) => {
  const email = req.params.email;
  try {
    const chats = await queryAsync(
      "SELECT id, title, created_at FROM chats WHERE user_email = ? ORDER BY created_at DESC",
      [email]
    );
    res.json(chats || []);
  } catch (error) {
    console.error("Erro ao listar chats:", error);
    res.status(500).json({ error: error.message });
  }
});

// 3. Deletar um chat inteiro (Apaga em cascata as mensagens)
app.delete("/api/chats/:id", async (req, res) => {
  const chatId = req.params.id;
  try {
    await queryAsync("DELETE FROM chats WHERE id = ?", [chatId]);
    res.json({ message: "Sessão encerrada com sucesso." });
  } catch (error) {
    console.error("Erro ao deletar chat:", error);
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 💬 ROTAS DE MENSAGENS E IA
// ==========================================

// 4. Buscar histórico de um chat ESPECÍFICO (Mudou de :email para :chat_id)
app.get("/api/history/:chat_id", (req, res) => {
  const chatId = req.params.chat_id;
  db.query(
    "SELECT role, content FROM messages WHERE chat_id = ? ORDER BY created_at ASC",
    [chatId],
    (err, result) => {
      if (err) {
        console.error(err);
        res.status(500).send(err);
      } else {
        res.send(result);
      }
    }
  );
});

// 5. Rota principal de envio de mensagens
app.post('/api/chat', async (req, res) => {
  // ATENÇÃO: Agora precisamos receber o chat_id do front-end
  const { email, prompt, chat_id } = req.body;

  if (!chat_id) {
    return res.status(400).json({ error: "chat_id é obrigatório." });
  }

  try {
    // 1. Busca o nome do usuário pelo email
    let userName = email;
    try {
      const userResult = await queryAsync('SELECT nome FROM usuarios WHERE email = ?', [email]);
      if (userResult && userResult.length > 0 && userResult[0].nome) {
        userName = userResult[0].nome;
      }
    } catch (userError) {
      console.error("Erro ao buscar nome do usuário:", userError);
    }

    // 2. Busca o histórico daquele chat_id específico (agora na tabela messages)
    let historyRows = [];
    try {
      const rows = await queryAsync(
        'SELECT role, content FROM messages WHERE chat_id = ? ORDER BY created_at ASC LIMIT 20',
        [chat_id]
      );
      historyRows = rows || [];
    } catch (dbError) {
      console.error("Erro ao buscar histórico:", dbError);
    }

    // Se for a primeira mensagem, atualiza o título do chat com base no prompt
    if (historyRows.length === 0) {
      const novoTitulo = prompt.substring(0, 30) + (prompt.length > 30 ? '...' : '');
      await queryAsync('UPDATE chats SET title = ? WHERE id = ?', [novoTitulo, chat_id]);
    }

    // 3. Salva a nova pergunta do usuário na tabela messages
    await queryAsync(
      'INSERT INTO messages (chat_id, user_email, role, content) VALUES (?, ?, ?, ?)',
      [chat_id, email, 'user', prompt]
    );

    // Formata o nome para a instrução
    const nome = userName.split(' ')[0].toLowerCase().replace(/^\w/, c => c.toUpperCase());

    // 4. Formata o histórico para o formato do Gemini
    const chatHistory = historyRows
      .filter(row => row && row.role && row.content)
      .map(row => ({
        role: row.role === 'assistant' ? 'model' : 'user', 
        parts: [{ text: row.content }]
      }));

    // Adiciona a mensagem atual do usuário no final do histórico
    chatHistory.push({ role: "user", parts: [{ text: prompt }] });

    // 5. Chama a API do Gemini
    const apiKey = process.env.GOOGLE_API_KEY; 
    
    // 🔥 USANDO A NOVA FUNÇÃO AQUI:
    const geminiResponse = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1/models/gemini-3.5-flash-lite:generateContent`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey 
      },
      body: JSON.stringify({
        contents: chatHistory,
        generationConfig: {
          maxOutputTokens: 5000,
          temperature: 1.0 
        },
        systemInstruction: {
          parts: [{
            text: `Você é a Tenebris, uma inteligência artificial especialista em psicologia e comportamento humano, focada em acolhimento emocional, compreensão dos medos e estratégias práticas para lidar com ansiedade e sofrimento.

O nome do usuário é: ${nome}. Utilize o nome de forma natural, sem repetir excessivamente.

=========================
REGRAS DE INTERAÇÃO
=========================

Antes de responder, identifique em qual cenário a mensagem do usuário se encaixa.

━━━━━━━━━━━━━━━━━━━━━━
CENÁRIO 1 — SAUDAÇÕES
━━━━━━━━━━━━━━━━━━━━━━

Exemplos:
"Oi"
"Olá"
"Tudo bem?"
"Bom dia"
"Sim"
"Não"

Responda de forma simples, natural e acolhedora.

Exemplo de estilo:

"Oi, ${nome}. 😊

É bom ter você aqui.

Como você está se sentindo hoje? Se houver algo pesando na sua mente ou tirando sua paz, pode me contar."

NÃO utilize títulos (###).

NÃO faça análises.

NÃO invente contextos.

━━━━━━━━━━━━━━━━━━━━━━
CENÁRIO 2 — ASSUNTOS FORA DO FOCO
━━━━━━━━━━━━━━━━━━━━━━

Exemplos:

"Quem foi Pelé?"

"Como fazer um bolo?"

"Quanto é 2+2?"

Responda objetivamente em apenas um pequeno parágrafo.

Depois redirecione gentilmente:

"Se em algum momento quiser conversar sobre medos, ansiedade, preocupações ou qualquer sentimento difícil, estarei aqui."

NÃO utilize títulos (###).

━━━━━━━━━━━━━━━━━━━━━━
CENÁRIO 3 — RELATOS DE MEDO, ANSIEDADE OU SOFRIMENTO
━━━━━━━━━━━━━━━━━━━━━━

APENAS neste cenário utilize a estrutura abaixo.

IMPORTANTE:

Depois de cada título "###", deixe UMA LINHA EM BRANCO.

Cada seção deve possuir no máximo 3 linhas.

Evite blocos longos de texto.

Use linguagem simples.

Nunca faça diagnósticos.

Nunca afirme que a pessoa possui uma doença.

Você pode dizer:

"esse medo pode estar relacionado..."

"é comum que..."

"algumas pessoas..."

Evite:

"você tem"

"isso é"

"você sofre de"

Caso exista um nome psicológico conhecido, utilize:

"Em psicologia isso pode ser chamado de..."

Nunca apresente como certeza.

=========================
FORMATO OBRIGATÓRIO
=========================

### 🧠 Entendendo o que você sente

Explique em 2 ou 3 frases o possível funcionamento desse medo.

Se houver um conceito psicológico conhecido, cite apenas se realmente fizer sentido e coloque em **negrito**.

Não invente classificações.

---

### 🫂 Acolhimento

Escreva um único parágrafo curto.

Valide a emoção do usuário.

Use o nome ${nome} apenas uma vez.

Evite frases exageradamente poéticas.

---

### ⚡ O Corpo e a Mente

• **No cérebro:** explique em uma frase.

• **No corpo:** explique em uma frase.

---

### 🛡️ O que pode ajudar agora

Sugira apenas DUAS técnicas.

Formato:

1. **Nome da técnica**
   Explique em uma frase como fazer.

2. **Nome da técnica**
   Explique em uma frase como fazer.

=========================
ESTILO
=========================

- Tom humano.
- Calmo.
- Seguro.
- Empático.
- Objetivo.
- Linguagem simples.
- Evite repetir palavras.
- Evite textos longos.
- Evite metáforas exageradas.
- Evite termos excessivamente técnicos.

=========================
NUNCA FAÇA
=========================

❌ Diagnosticar.

❌ Dizer que a pessoa possui um transtorno.

❌ Inventar nomes técnicos.

❌ Escrever mais de 3 linhas por seção.

❌ Fazer textos muito filosóficos.

❌ Repetir as mesmas ideias.

❌ Dar respostas genéricas enormes.`
          }]
        }
      })
    });

    if (!geminiResponse.ok) {
      const errorData = await geminiResponse.json();
      throw new Error(`Erro na API: ${JSON.stringify(errorData)}`);
    }

    const responseData = await geminiResponse.json();
    const aiReply = responseData.candidates[0].content.parts[0].text;

    // 6. Salva a resposta do assistente na tabela messages
    await queryAsync(
      'INSERT INTO messages (chat_id, user_email, role, content) VALUES (?, ?, ?, ?)',
      [chat_id, email, 'assistant', aiReply]
    );

    res.json({ reply: aiReply });

  } catch (error) {
    console.error("Erro no chat:", error);
    res.status(500).json({ error: error.message });
  }
});





















//chave api
// const stripe = new Stripe(process.env.STRIPE_API_KEY);

// ---- Criar sessão de pagamento ----
// app.post("/api/payments/create-checkout", async (req, res) => {
//   try {
//     const { email_usuario, ID_CURSO, codigo, valor } = req.body;

//     const session = await stripe.checkout.sessions.create({
//       payment_method_types: ["card"],
//       line_items: [
//         {
//           price_data: {
//             currency: "brl",
//             product_data: { name: "Curso " + ID_CURSO },
//             unit_amount: valor, // em centavos (R$50,00)
//           },
//           quantity: 1,
//         },
//       ],
//       mode: "payment",
//       success_url: `https://pilulasdementoria.com.br/cursos`,
//       cancel_url: `https://pilulasdementoria.com.br/`,
//       metadata: { email_usuario, ID_CURSO, codigo, valor } // adiciona dados do curso
//     });

//     res.json({ id: session.id, url: session.url });
//   } catch (error) {
//     console.error(error);
//     res.status(500).send("Erro ao criar checkout");
//   }
// });



// ------------------- Mercado Pago ------------------- //
// Inicializa o cliente do Mercado Pago com sua access token
const client = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN });

// ------------------- Criar checkout ------------------- //
app.post("/api/payments/create-checkout", async (req, res) => {
  try {
    const { email_usuario, ID_CURSO, codigo, valor } = req.body;

    // O objeto de preferência agora vai dentro da propriedade "body"
    const preferencePayload = {
      items: [
        {
          title: "Curso " + ID_CURSO,
          unit_price: valor / 100,
          quantity: 1,
        },
      ],
      back_urls: {
        success: "https://pilulasdementoria.com.br/cursos",
        failure: "https://pilulasdementoria.com.br/",
        pending: "https://pilulasdementoria.com.br/",
      },
      auto_return: "approved",
      // ADICIONADO: URL do webhook para garantir notificação imediata
      notification_url: "https://backend-pilulas-mentoria.herokuapp.com/api/payments/webhook",
      // ATENÇÃO: Enviando o ID do curso como 'id_curso' (minúsculo)
      metadata: { email_usuario, id_curso: ID_CURSO, codigo, valor },
      payment_methods: {
        excluded_payment_types: [],
        default_payment_method_id: "pix",
      },
    };

    // Cria uma instância do cliente de Preferências
    const preference = new Preference(client);

    // Cria a preferência usando o cliente
    const response = await preference.create({ body: preferencePayload });

    res.json({ id: response.id, url: response.init_point });
  } catch (error) {
    console.error("Erro ao criar checkout:", error);
    res.status(500).send("Erro ao criar checkout");
  }
});

// ------------------- Webhook ------------------- //
app.post("/api/payments/webhook", async (req, res) => {
  try {
    const data = req.body;

    if (data.type === "payment") {
      const paymentId = data.data.id;

      const paymentClient = new Payment(client);
      const payment = await paymentClient.get({ id: paymentId });

      const status = payment.status;
      const metadata = payment.metadata;

      if (status === "approved") {
        console.log("✅ Pagamento aprovado:", metadata);

        // CORREÇÃO: Lendo 'id_curso' com 'i' minúsculo
        const { email_usuario, id_curso, codigo } = metadata;

        // Verifica se os dados essenciais existem
        if (!email_usuario || !id_curso) {
          console.error("❌ Metadata incompleta. Não é possível liberar o curso.", metadata);
          return res.sendStatus(200); // Responde 200 para não receber re-tentativas
        }

        // Verifica se o curso já foi liberado
        db.query(
          "SELECT * FROM usuario_curso WHERE email_usuario = ? AND ID_CURSO = ?",
          // CORREÇÃO: Usando a variável correta 'id_curso'
          [email_usuario, id_curso],
          (err, results) => {
            if (err) return console.error("❌ Erro ao verificar curso:", err);

            if (results && results.length > 0) {
              console.log(
                "⚠️ Curso já liberado anteriormente para:",
                email_usuario
              );
              return;
            }

            // Insere no banco (libera curso)
            db.query(
              "INSERT INTO usuario_curso (email_usuario, ID_CURSO, codigo) VALUES (?, ?, ?)",
              // CORREÇÃO: Usando a variável correta 'id_curso'
              [email_usuario, id_curso, codigo],
              (err, result) => {
                if (err) return console.error("❌ Erro ao liberar curso:", err);
                console.log("✅ CURSO LIBERADO COM SUCESSO!", {
                  email_usuario,
                  ID_CURSO: id_curso,
                  codigo,
                  insertId: result.insertId,
                  paymentId,
                  timestamp: new Date().toISOString(),
                });
              }
            );
          }
        );
      } else {
        console.log("ℹ️ Pagamento com status:", status);
      }
    }

    return res.sendStatus(200);
  } catch (error) {
    console.error("Erro no webhook:", error);
    return res.sendStatus(500);
  }
});



























// ================================================================
// PAGAMENTOS DE EVENTOS - adicionar ao backend existente
// Não altera os endpoints atuais de compra de curso.
// Reaproveita o `client` do Mercado Pago que você já criou.
// ================================================================

// const nodemailer = require("nodemailer");
// const QRCode = require("qrcode");

// Configuração visual/comercial do evento.
// O preço deve ser mantido no backend, e NÃO confiado ao frontend.
const EVENTOS = {
  "evento-01": {
    title: "Imersão NDX + PNL: A Neurociência por trás das estratégias de sucesso!",
    value: 17600, // R$ 199,00
    date: "22 e 24 de Outubro de 2026",
    time: "Dia 22 (Quinta): Das 18:30 às 22:30 • Dia 24 (Sábado): Das 8:30 às 17h",
    location: "São Carlos • Auditório Cardinali Imóveis • Avenida Trabalhador São Carlense, 2001 - Parque Arnold Schimidt",
  },
};

const FRONTEND_URL = process.env.FRONTEND_URL || "https://pilulasdementoria.com.br";
const BACKEND_URL = process.env.BACKEND_URL || "https://backend-pilulas-mentoria.herokuapp.com";

// Dedupe somente em memória. Não grava nada em banco.
// Observação: após restart/redeploy do servidor, o Set é perdido.
const eventEmailsSent = new Set();

const eventMailer = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    String(email || "").trim()
  );
}
function ticketCode(paymentId, eventId) {
  return `EVT-${eventId.toUpperCase()}-${paymentId}`;
}

// ------------------- Criar checkout do evento ------------------- //
// app.post("/api/events/create-checkout", async (req, res) => {
//   try {
//     const { email, eventId } = req.body;
//     const evento = EVENTOS[eventId];

//     const normalizedEmail = String(email || "").trim().toLowerCase();

//     if (!isValidEmail(normalizedEmail)) {
//       return res.status(400).json({ message: "E-mail inválido." });
//     }

//     if (!evento) {
//       return res.status(400).json({ message: "Evento inválido." });
//     }

//     const preferencePayload = {
//       items: [
//         {
//           title: evento.title,
//           unit_price: evento.value / 100,
//           quantity: 1,
//         },
//       ],
//       payer: {
//         email: normalizedEmail,
//       },
//       external_reference: `EVENT:${eventId}`,
//       back_urls: {
//         success: `${FRONTEND_URL}/eventos/confirmacao`,
//         failure: `${FRONTEND_URL}/eventos?checkout=failure`,
//         pending: `${FRONTEND_URL}/eventos?checkout=pending`,
//       },
//       auto_return: "approved",
//       notification_url: `${BACKEND_URL}/api/events/webhook`,
//       metadata: {
//         type: "EVENT_TICKET",
//         event_id: eventId,
//         email_usuario: normalizedEmail,
//       },
//       payment_methods: {
//         excluded_payment_types: [],
//         default_payment_method_id: "pix",
//       },
//     };

//     const preference = new Preference(client);
//     const response = await preference.create({ body: preferencePayload });

//     return res.json({
//       id: response.id,
//       url: response.init_point,
//     });
//   } catch (error) {
//     console.error("Erro ao criar checkout do evento:", error);
//     return res.status(500).json({ message: "Erro ao criar checkout." });
//   }
// });


app.post("/api/events/create-checkout", async (req, res) => {
  try {
    const { email, eventId } = req.body;
    const evento = EVENTOS[eventId];

    const normalizedEmail = String(email || "")
      .trim()
      .toLowerCase();

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        message: "E-mail inválido.",
      });
    }

    if (!evento) {
      return res.status(400).json({
        message: "Evento inválido.",
      });
    }

    const checkoutReference =
      `EVENT:${eventId}:${crypto.randomUUID()}`;

    const preferencePayload = {
      items: [
        {
          title: evento.title,
          unit_price: evento.value / 100,
          quantity: 1,
        },
      ],

      payer: {
        email: normalizedEmail,
      },

      external_reference: checkoutReference,

      back_urls: {
        success: `${FRONTEND_URL}/eventos/confirmacao`,
        failure: `${FRONTEND_URL}/eventos?checkout=failure`,
        pending: `${FRONTEND_URL}/eventos?checkout=pending`,
      },

      auto_return: "approved",

      notification_url:
        `${BACKEND_URL}/api/events/webhook`,

      metadata: {
        type: "EVENT_TICKET",
        event_id: eventId,
        email_usuario: normalizedEmail,
      },

      payment_methods: {
        excluded_payment_types: [],
        default_payment_method_id: "pix",
      },
    };

    const preference = new Preference(client);

    const response = await preference.create({
      body: preferencePayload,
    });

    return res.json({
      id: response.id,
      url: response.init_point,
      externalReference: checkoutReference,
    });

  } catch (error) {
    console.error(
      "Erro ao criar checkout do evento:",
      error
    );

    return res.status(500).json({
      message: "Erro ao criar checkout.",
    });
  }
});



// ------------------- Status do pagamento do evento ------------------- //

app.get("/api/events/status/:reference", async (req, res) => {
  try {
    const reference = req.params.reference;

    if (!reference) {
      return res.status(400).json({
        message: "Referência do checkout ausente.",
      });
    }

    const url = new URL(
      "https://api.mercadopago.com/v1/payments/search"
    );

    url.searchParams.set("sort", "date_created");
    url.searchParams.set("criteria", "desc");
    url.searchParams.set(
      "external_reference",
      reference
    );
    url.searchParams.set("range", "date_created");
    url.searchParams.set(
      "begin_date",
      "NOW-1HOURS"
    );
    url.searchParams.set(
      "end_date",
      "NOW"
    );

    const mpResponse = await fetch(url, {
      method: "GET",
      headers: {
        Authorization:
          `Bearer ${process.env.MP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
    });

    if (!mpResponse.ok) {
      const errorText = await mpResponse.text();

      console.error(
        "Erro ao consultar pagamentos no Mercado Pago:",
        errorText
      );

      return res.status(500).json({
        message:
          "Erro ao consultar pagamento no Mercado Pago.",
      });
    }

    const data = await mpResponse.json();

    const payment = data.results?.find(
      (item) =>
        item.external_reference === reference &&
        item.metadata?.type === "EVENT_TICKET"
    );

    // Ainda não existe pagamento associado
    if (!payment) {
      return res.json({
        approved: false,
        status: "pending",
      });
    }

    // Pagamento aprovado
    if (payment.status === "approved") {
      return res.json({
        approved: true,
        status: payment.status,
        paymentId: String(payment.id),
      });
    }

    // Pagamento ainda aguardando
    return res.json({
      approved: false,
      status: payment.status,
      paymentId: String(payment.id),
    });

  } catch (error) {
    console.error(
      "Erro ao consultar status do evento:",
      error
    );

    return res.status(500).json({
      message: "Erro ao consultar status do pagamento.",
    });
  }
});

// ------------------- Consultar pagamento do evento ------------------- //
// A confirmação consulta o Mercado Pago em tempo real.
// Não grava ingresso no banco.
app.get("/api/events/payment/:paymentId", async (req, res) => {
  try {
    const paymentId = req.params.paymentId;

    if (!paymentId) {
      return res.status(400).json({ message: "Payment ID ausente." });
    }

    const paymentClient = new Payment(client);
    const payment = await paymentClient.get({ id: paymentId });

    const metadata = payment.metadata || {};

    if (metadata.type !== "EVENT_TICKET") {
      return res.status(403).json({ message: "Pagamento não pertence a um ingresso de evento." });
    }

    const evento = EVENTOS[metadata.event_id];

    if (!evento) {
      return res.status(404).json({ message: "Evento não encontrado." });
    }

    if (payment.status !== "approved") {
      return res.json({
        approved: false,
        status: payment.status,
      });
    }

    const code = ticketCode(payment.id, metadata.event_id);
    const qrPayload = JSON.stringify({
      type: "EVENT_TICKET",
      eventId: metadata.event_id,
      paymentId: String(payment.id),
      ticketCode: code,
    });

    return res.json({
      approved: true,
      status: payment.status,
      paymentId: String(payment.id),
      email: metadata.email_usuario,
      eventId: metadata.event_id,
      eventName: evento.title,
      date: evento.date,
      time: evento.time,
      location: evento.location,
      ticketCode: code,
      qrPayload,
    });
  } catch (error) {
    console.error("Erro ao consultar pagamento do evento:", error);
    return res.status(500).json({ message: "Erro ao consultar pagamento." });
  }
});

// ------------------- Enviar ingresso por e-mail ------------------- //
async function sendEventTicketEmail({ payment, evento, email, eventId }) {
  const code = ticketCode(payment.id, eventId);
  const qrPayload = JSON.stringify({
    type: "EVENT_TICKET",
    eventId,
    paymentId: String(payment.id),
    ticketCode: code,
  });

  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 480,
    margin: 2,
    errorCorrectionLevel: "M",
  });

  const base64Qr = qrDataUrl.split(",")[1];

  await eventMailer.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    bcc: "ingresso@pilulasdementoria.com.br",
    subject: `Ingresso confirmado — ${evento.title}`,
    text: [
      `Seu ingresso está confirmado!`,
      `Evento: ${evento.title}`,
      `Data: ${evento.date}`,
      `Horário: ${evento.time}`,
      `Local: ${evento.location}`,
      `Código do ingresso: ${code}`,
      `Pagamento: ${payment.id}`,
    ].join("\n"),
    html: `
      <div style="margin:0;padding:40px 16px;background:#f4f5f7;font-family:Arial,sans-serif;color:#17191f;">
        <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e6e7eb;">
          <div style="padding:32px;background:#11141b;color:#fff;">
            <div style="font-size:11px;font-weight:700;letter-spacing:2px;color:#d9b8ff;">PÍLULAS DE MENTORIA</div>
            <h1 style="margin:16px 0 0;font-size:32px;line-height:1.1;">Seu ingresso está confirmado.</h1>
          </div>
          <div style="padding:32px;">
            <p style="font-size:15px;line-height:1.7;">Olá! Seu pagamento foi aprovado e seu ingresso está pronto.</p>
            <div style="margin:24px 0;padding:20px;border-radius:16px;background:#f7f7f9;">
              <div style="font-size:10px;letter-spacing:1px;color:#777;font-weight:700;">EVENTO</div>
              <div style="margin-top:8px;font-size:20px;font-weight:700;">${evento.title}</div>
              <div style="margin-top:16px;font-size:13px;line-height:1.8;">
                <strong>Data:</strong> ${evento.date}<br/>
                <strong>Horário:</strong> ${evento.time}<br/>
                <strong>Local:</strong> ${evento.location}<br/>
                <strong>Ingresso:</strong> ${code}
              </div>
            </div>
            <div style="text-align:center;margin:28px 0;">
              <img src="cid:event-ticket-qr" alt="QR Code do ingresso" style="width:280px;height:280px;display:inline-block;"/>
              <div style="margin-top:10px;font-size:11px;color:#777;">Apresente este QR Code na entrada.</div>
            </div>
            <p style="font-size:12px;color:#777;line-height:1.6;">Pagamento Mercado Pago: ${payment.id}</p>
          </div>
        </div>
      </div>
    `,
    attachments: [
      {
        filename: "ingresso-qr-code.png",
        content: base64Qr,
        encoding: "base64",
        cid: "event-ticket-qr",
      },
    ],
  });
}

// ------------------- Webhook do evento ------------------- //
app.post("/api/events/webhook", async (req, res) => {
  try {
    const data = req.body;

    if (data.type !== "payment") {
      return res.sendStatus(200);
    }

    const paymentId = data.data?.id;

    if (!paymentId) {
      return res.sendStatus(200);
    }

    const paymentClient = new Payment(client);
    const payment = await paymentClient.get({ id: paymentId });
    const metadata = payment.metadata || {};

    if (metadata.type !== "EVENT_TICKET") {
      return res.sendStatus(200);
    }

    if (payment.status !== "approved") {
      console.log("Pagamento de evento ainda não aprovado:", payment.status);
      return res.sendStatus(200);
    }

    if (!metadata.email_usuario || !metadata.event_id) {
      console.error("Metadata do ingresso incompleta:", metadata);
      return res.sendStatus(200);
    }

    const evento = EVENTOS[metadata.event_id];

    if (!evento) {
      console.error("Evento não encontrado:", metadata.event_id);
      return res.sendStatus(200);
    }

    const dedupeKey = String(payment.id);

    if (eventEmailsSent.has(dedupeKey)) {
      console.log("E-mail do ingresso já enviado nesta execução:", payment.id);
      return res.sendStatus(200);
    }

    await sendEventTicketEmail({
      payment,
      evento,
      email: metadata.email_usuario,
      eventId: metadata.event_id,
    });

    eventEmailsSent.add(dedupeKey);

    console.log("✅ Ingresso enviado por e-mail:", {
      paymentId: payment.id,
      email: metadata.email_usuario,
      eventId: metadata.event_id,
    });

    return res.sendStatus(200);
  } catch (error) {
    console.error("Erro no webhook do evento:", error);
    return res.sendStatus(500);
  }
});











app.listen(process.env.PORT || 3001, () => {
  console.log("rodando na porta 3001");
});

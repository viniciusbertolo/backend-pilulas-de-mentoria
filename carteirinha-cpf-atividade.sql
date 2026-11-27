ALTER TABLE usuarios
  ADD COLUMN cpf CHAR(11) NULL;

ALTER TABLE conclui_etapa
  ADD COLUMN ultima_atividade_em DATETIME(6) NULL,
  ADD INDEX ix_conclui_etapa_email_atividade (emailUsuario, ultima_atividade_em);

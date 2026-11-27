ALTER TABLE usuarios
  ADD COLUMN codigo_comprovante CHAR(32) NULL,
  ADD UNIQUE KEY uq_usuarios_codigo_comprovante (codigo_comprovante);

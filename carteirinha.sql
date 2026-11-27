ALTER TABLE usuarios
  ADD COLUMN matricula CHAR(15) NULL,
  ADD COLUMN foto MEDIUMBLOB NULL,
  ADD UNIQUE KEY uq_usuarios_matricula (matricula);

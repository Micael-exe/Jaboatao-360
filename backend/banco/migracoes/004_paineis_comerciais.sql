CREATE TABLE IF NOT EXISTS fichas_comerciais (
  conta_id CHAR(36) PRIMARY KEY,
  nome VARCHAR(180) NOT NULL, ramo VARCHAR(100) NOT NULL, bairro VARCHAR(120) NOT NULL,
  descricao VARCHAR(900) NOT NULL, endereco VARCHAR(200) NOT NULL,
  horario VARCHAR(160) NOT NULL, contato VARCHAR(160) NOT NULL, foto VARCHAR(1200) NOT NULL,
  situacao ENUM('rascunho','em_analise') NOT NULL, versao INT UNSIGNED NOT NULL,
  FOREIGN KEY (conta_id) REFERENCES contas(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS servicos_empresa (
  id CHAR(36) PRIMARY KEY, empresa_id CHAR(36) NOT NULL,
  titulo VARCHAR(140) NOT NULL, descricao VARCHAR(900) NOT NULL,
  disponibilidade VARCHAR(160) NOT NULL, ativo BOOLEAN NOT NULL, versao INT UNSIGNED NOT NULL,
  INDEX (empresa_id, titulo), FOREIGN KEY (empresa_id) REFERENCES contas(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS perguntas_servico (
  id CHAR(36) PRIMARY KEY, servico_id CHAR(36) NOT NULL, visitante_id CHAR(36) NOT NULL,
  pergunta VARCHAR(700) NOT NULL, resposta VARCHAR(900), criada_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (servico_id, criada_em), INDEX (visitante_id, criada_em),
  FOREIGN KEY (servico_id) REFERENCES servicos_empresa(id) ON DELETE CASCADE,
  FOREIGN KEY (visitante_id) REFERENCES contas(id) ON DELETE CASCADE
) ENGINE=InnoDB;

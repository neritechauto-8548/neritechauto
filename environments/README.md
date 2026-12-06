# Ambientes NERITECH AUTO

Esta pasta é a referência local para DEV, HML e PRD. Os três `.env.example` compartilham as mesmas 276 variáveis, organizadas por categoria e documentadas sem credenciais reais. A matriz completa de consumidores está em [VARIABLES.md](VARIABLES.md).

Cada `.env` real é ignorado pelo Git. Nunca inclua credenciais, certificados, cookies ou sessões em commit. Os arquivos locais HML e PRD estão estruturalmente preparados, mas permanecem sem credenciais e bloqueados para iniciar, executar migrations ou testes.

## Seleção e execução

No PowerShell, consulte o ambiente escolhido com:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/environments/select-environment.ps1 -Environment dev
```

Valide a conexão somente leitura com:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/environments/validate-environment.ps1 -Environment dev
```

No Bash, use:

```bash
bash scripts/environments/select-environment.sh dev
bash scripts/environments/validate-environment.sh dev
```

Para iniciar ou parar serviços locais:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/environments/start-dev.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/environments/stop-dev.ps1
```

```bash
bash scripts/dev/start.sh
bash scripts/dev/stop.sh
```

Os scripts de `scripts/dev/` aceitam apenas DEV. Selecionar HML ou PRD valida os marcadores de profile, mas não libera execução. Os arquivos locais DEV/HML/PRD não são carregados simultaneamente: cada script escolhe um único caminho e sobrescreve as variáveis presentes nele.

## Atualização de variáveis

Ao adicionar uma variável, atualize o consumidor, rode `scripts/environments/gerar-exemplos.ps1` para refazer exemplos e matriz, e preencha somente o `.env` do ambiente correspondente. O gerador lê nomes de variáveis para inventário, não grava valores reais nos exemplos e não sobrescreve `.env` existentes.

O `.env.example` da raiz continua disponível para ferramentas legadas que esperam um arquivo na raiz. Para DEV, use exclusivamente `environments/dev/.env`. O `docker-compose.yml` tem fluxo separado e não deve ser usado para iniciar HML/PRD nesta tarefa.

## Rollback e backups

Antes de qualquer alteração de configuração, faça uma cópia protegida fora do repositório. Para recuperar, restaure apenas o arquivo necessário após conferir o destino. Não copie variáveis de banco local ou SMTP remoto para o ambiente DEV Supabase sem validar que pertencem ao serviço correto.

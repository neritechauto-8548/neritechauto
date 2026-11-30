# Backup e recuperação

Foi realizado e restaurado em banco descartável o backup DEV descrito em `BANCO-DE-DADOS.md`. Ele está fora do Git e contém dados potencialmente pessoais: não compartilhar nem enviar.

Política de backup contínuo, criptografia, retenção, RPO e RTO não está aprovada nem provisionada. Defina esses parâmetros com infraestrutura para cada ambiente; teste restauração periódica em banco descartável. Não restaurar automaticamente sobre database existente.

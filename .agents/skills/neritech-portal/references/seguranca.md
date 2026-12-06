# Segurança e privacidade
## Modelo de ameaças
Mapear ativos, atores, pontos de entrada, fronteiras entre navegador/BFF/API/banco, autenticação, vínculo, objetos e tenants. Priorizar OWASP ASVS, API Security, dependências e LGPD conforme aplicabilidade. Registrar ameaças, mitigação, evidência e risco residual.
## Gates obrigatórios
- Identidade: política aprovada de senha/código, armazenamento seguro de credenciais, expiração, uso único, limitação de tentativas/reenvio, resposta não enumerável, sessão revogável. Verificar cookies/tokens conforme arquitetura, CSRF quando aplicável, XSS, CORS restrito e cache privado.
- Autorização: deny by default; checar identidade, vínculo ativo e escopo em cada operação e objeto no backend. Testar BOLA/IDOR, alteração de tenant, vínculo expirado/revogado, acesso direto à API, arquivos e exports, manipulação de IDs e perfis. Não confiar na UI.
- Dados: minimizar payloads, filtrar logs, TLS no ambiente aplicável, segredos fora do Git e bundle, evitar dados reais em QA. Não misturar bancos ou sessões. Testar segregação de caches, storage e consultas.
- Entradas: validar e parametrizar SQL, uploads conforme escopo (tipo/tamanho, nome seguro, autorização de leitura), evitar SSRF, path traversal e mass assignment. Não executar ataques em terceiros ou produção; usar fixtures DEV isoladas.
- Dependências: revisar lockfiles e scanners disponíveis; não executar correções automáticas destrutivas. Classificar severidade, explorar somente em ambiente autorizado, corrigir e retestar. Vulnerabilidades bloqueantes ou autorização sem evidência implicam NO-GO.
- Privacidade: distinguir revisão técnica de parecer jurídico; não declarar certificação LGPD. Registrar lacunas e responsáveis. Não gravar PII/segredos nos artefatos de evidência.

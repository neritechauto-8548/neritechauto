# Catálogo compartilhável de especialistas
Inventário remoto em 04/12/2026: .agents/skills contém neritech-auto v1.3.1; instalação local/global do Codex não foi acessível. neritech-docs é a única nova skill própria desta entrega. Especialistas externos abaixo são candidatos, não instalados. Não há cópias de terceiros neste pacote.
| Candidato | Origem | Licença do repositório verificada em 04/12 | Uso documental |
|---|---|---|---|
| grill-with-docs, domain-modeling, to-prd, tdd e outras de engenharia | https://github.com/mattpocock/skills | MIT | Requisitos, domínio, ADR, critérios; confirmar nomes e dependências da versão instalada |
| supabase-postgres-best-practices | https://github.com/supabase/agent-skills | MIT | PostgreSQL |
| impeccable | https://github.com/pbakaus/impeccable | Apache-2.0 | Crítica e direção visual |
| ui-ux-pro-max | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | MIT | Design System |
| react-best-practices, web-design-guidelines (confirmar nomes na versão) | https://github.com/vercel-labs/agent-skills | A verificar por pacote | Frontend, acessibilidade |
| skills oficiais e plugins | https://developers.openai.com/plugins/concepts/skills | Verificar por pacote | Segurança, documentação e frontend |
Outros candidatos não confirmados individualmente: writing-technical-documentation, documentation-and-adrs, codebase-design, code-review, diagnosing-bugs, security-best-practices, security-threat-model/threat-model, define-security-policy, frontend-design, canvas-design, playwright, Stripe, Cloudflare e especialistas Java/Angular/Docker/CI/CD. Não invente comandos/IDs. Use referências internas e fontes oficiais na ausência.
## Descoberta e instalação segura
No runtime Codex, inventarie skills de projeto, usuário, plugins e sistema pela interface/configuração suportada; encontre SKILL.md real e metadados. Antes de instalar, verifique origem, commit/tag, licença do arquivo e dependências, scripts, compatibilidade, manutenção e permissões. Não instale duplicatas nem execute scripts desconhecidos. Instale somente no escopo autorizado e registre versão/commit, caminho e resultado. Reutilize biblioteca sem copiar instruções para o orquestrador. Se especialista recomendar edição de código, prevalece escopo documental.
Padrão de pasta e frontmatter: https://developers.openai.com/plugins/concepts/skills ; https://developers.openai.com/blog/skills-agents-sdk ; https://developers.openai.com/api/reference/cli . Carregamento seletivo: metadados → SKILL.md → referências necessárias. Não confundir uma referência interna com skill instalada nem acesso a plugin no ChatGPT com disponibilidade no Codex.

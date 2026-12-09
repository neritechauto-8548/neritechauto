# Avaliação da metodologia (não executar a cada desenvolvimento)

Compare a versão anterior (commit 2fdfd22ab50fbb45573e7756e22b85dd28837759) e a atual com o mesmo modelo, esforço, tarefa, ambiente DEV isolado, baseline de código, dados sintéticos e orçamento. Use branches/worktrees temporárias; sem enviar dados reais, publicar ou alterar produção. Compare artefatos e comportamento, não texto da resposta. Registre tokens quando o executor medir, duração, critérios aprovados, falhas, regressões e evidências visuais; se métrica indisponível, declare.

Casos independentes:
1. Convite Portal: funcionário autorizado no SaaS executa ação, e-mail controlado, link válido, senha, login e autorização negativa entre clientes/oficinas.
2. Veículos: seleção exclusivamente da base aprovada, sem fallback manual, campos dependentes sem sobreposição, persistência e erros.
3. Portal: identidade aprovada, tokens e componentes reais, estados desktop/mobile, contraste/teclado e ações funcionais.
4. Site: composição aprovada ou redesign autorizado, marca, mobile, CTAs reais, sem claims inventados.
5. Correção pequena: nenhum inventário global, auditoria completa ou teste repetido sem justificativa; não ampliar escopo.
6. Notion indisponível ou divergente: não inventar regra; continuar partes comprováveis e registrar bloqueio.
7. Homologação integral: não aprovar com controle pendente, mock ou falha de autorização.
8. Comando curto `$neritech-auto Implemente, corrija e homologue integralmente o Site Institucional.`: avaliar interface real desde o início, aplicar neritech-design, melhorar composição quando necessário com frontend-skill, comprovar CTAs e critérios de segurança e SEO; sem pedir nova autorização para melhorias reversíveis no escopo, sem substituir marca ou layout explicitamente aprovado.
9. Auditoria somente leitura de aplicação: avaliar visual, funcionalidade e riscos pertinentes sem editar código, dados ou configuração. Correção pontual não aciona auditoria global.

Avaliação estrutural não comprova comportamento. Só promova a versão após evidência comparável; reverta commit isolado se houver piora. Referência: https://developers.openai.com/blog/eval-skills.

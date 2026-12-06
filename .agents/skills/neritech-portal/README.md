# neritech-portal v2.0.0 — pacote reconstruído

Skill exclusiva do Portal do Cliente APP-003, em português brasileiro. O manifesto foi recuperado da versão 1.0 e ampliado conforme os requisitos conhecidos da versão 2.0. Os demais arquivos foram reconstruídos, não são cópias verificadas do ZIP original.

## Instalação e validação no Codex

1. A skill está organizada em `.agents/skills/neritech-portal/` no repositório `neritechauto-8548/neritechauto`. Para instalação manual, extraia o ZIP e copie a pasta inteira, preservando alterações válidas.
2. Na raiz do repositório execute `python .agents/skills/neritech-portal/scripts/validate_package.py` (Windows: `py` também pode ser usado).
3. Abra uma nova sessão do Codex na branch `neritech/master`. Confirme que a skill aparece no seletor e que o Notion está conectado. Consulte https://developers.openai.com/codex/skills/ e use `$skill-creator` se disponível para revisar a skill.
4. Execute os cenários de leitura de `assets/avaliacao-skill.md` antes de autorizar alterações reais. Versione apenas os arquivos da instalação; publique conforme autorização.

## Comandos

- `$neritech-portal Implemente e homologue integralmente o Portal do Cliente seguindo o Notion.`
- `$neritech-portal Retome do último checkpoint e continue até concluir.`
- `$neritech-portal Homologue integralmente a tela Meus Veículos.`
- `$neritech-portal Audite e corrija a UX/UI e acessibilidade do Portal.`
- `$neritech-portal Audite a segurança do Portal sem alterar código.`

## Revisão de instalação — 06/12/2026

- Branch e baseline remotos verificados; neritech-auto 1.3.1 e neritech-docs existentes, preservadas. Por determinação expressa do responsável, AGENTS.md permanece intacto. Use neritech-portal para APP-003, sem duplicar as demais skills.
- Leitura das páginas oficiais principal e do Portal confirmada via integração Notion desta sessão; checkpoint REC-PORT-2026-12-05-06, sete telas, onze decisões e oito ADRs. A conexão do Codex ainda precisa ser validada no próprio executor.
- ZIP original anexado: script estático executado com aprovação dos 19 arquivos, manifesto, referências locais, formatos e 22 competências. Conferir novamente a versão remota no Codex.
- Codex e skill-creator não estão disponíveis neste executor. O acionamento explícito e implícito, os 16 cenários de comportamento e a instalação de especialistas externos ainda precisam ser validados. Não há homologação integral nem execução de código de produto.

## Dependências e evidências

O catálogo contém 22 competências e candidatas, não instalações realizadas. Notion, GitHub, DEV e ferramentas de testes precisam estar disponíveis no executor. A metodologia de 42 seções e os requisitos completos devem ser consultados em suas fontes canônicas. Não inclui credenciais, bibliotecas de terceiros ou código de produto.

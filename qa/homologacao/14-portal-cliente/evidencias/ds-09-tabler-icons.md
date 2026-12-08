# Adoção DS-09 — Tabler Icons

- **Data:** 08/12/2026 (UTC).
- **Escopo:** Portal do Cliente 2.0, sete telas oficiais e interfaces auxiliares presentes no App Router/components.
- **Alteração:** imports de ícones migrados em 23 arquivos TSX; shell e seletor de tema já usavam Tabler. `lucide-react` removido de `package.json` e lockfile.
- **Verificação estática:** não restam imports ou referências a `lucide-react` no código-fonte do Portal (busca excluindo dependências instaladas); imports usam `@tabler/icons-react`.
- **Validação:** `npm run typecheck` e `npm run build` passaram após a migração; build Next.js 16.4.3 gerou as rotas estáticas/dinâmicas existentes.
- **Resultado:** DS-09 aprovado em nível de adoção no código. A inspeção visual individual de semântica, tamanho e contraste dos ícones em todos os estados/resoluções permanece pendente e está separada da aprovação do controle de importação.

# Domínio — regras e reconciliação
Decisões conhecidas, confirmar vigência no Notion: portal unificado com uma conta e múltiplas oficinas autorizadas; menu completo com sete telas; entrada híbrida por convite ou cadastro independente; senha ou código temporário por e-mail; cadastro essencial; vínculo por código, link e QR Code; autorização híbrida; cadastro de veículos exclusivo pela oficina. Não deduzir as outras decisões nem nomes das sete telas; obter da fonte oficial.

## Controles por domínio (confirmar escopo aprovado)
- Identidade: normalizar identificadores conforme regra oficial, evitar duplicidade e enumeração; verificar posse do e-mail, expiração/uso único do código, revogação, reenvio, recuperação e transições do convite.
- Vínculo: validar autorização, estado, validade e escopo do token; concorrência, repetição, revogação, troca de oficina e conta desvinculada. Nunca confiar em ID de oficina vindo do cliente.
- Veículos: dados vêm da oficina; restringir visualização ao vínculo autorizado e aos veículos elegíveis; validar alterações de propriedade e histórico conforme regra aprovada. Não oferecer cadastro pelo portal contra decisão vigente.
- Serviços, orçamentos, histórico, documentos, solicitações e demais fluxos: somente quando constarem no escopo aprovado. Validar estado, permissões, transições, consistência, idempotência, auditabilidade, notificação e efeitos no SaaS. Não expor notas internas, dados de terceiros ou preços não publicados.
- Privacidade: consentimento/base legal conforme documentação revisada, minimização, acesso e correção, retenção, exclusão quando aplicável e auditoria. Não inventar prazos legais ou consentimento obrigatório genérico.

## Casos críticos
Duas oficinas, dois clientes, conta multi-vínculo, vínculos revogados/pendentes, IDs manipulados, sessão expirada, convite reutilizado, envio repetido, corridas concorrentes e tentativa de acessar dados de terceiro. Sempre combinar cenários positivos e negativos com verificação de persistência e efeitos no SaaS.

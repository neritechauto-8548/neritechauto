package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.AssinaturaEmpresa;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.domain.enums.StatusAssinatura;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.trial.service.TrialPolicy;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AutorizacaoAssinaturaService {
    private static final Set<String> METODOS_LEITURA = Set.of("GET", "HEAD", "OPTIONS");
    private final AssinaturaEmpresaRepository assinaturaRepository;
    private final EmpresaRepository empresaRepository;

    public Decisao avaliar(Long empresaId, String metodo, String caminho, Authentication autenticacao) {
        boolean adminPlataforma = autenticacao != null && autenticacao.getAuthorities().stream()
                .anyMatch(a -> "ADMIN_PLATAFORMA".equals(a.getAuthority()));
        if (adminPlataforma && (caminho.equals("/v1/admin/assinaturas")
                || caminho.startsWith("/v1/admin/assinaturas/"))) return Decisao.permitir();
        if (rotaEssencial(caminho) || METODOS_LEITURA.contains(metodo.toUpperCase())) return Decisao.permitir();

        Empresa empresa = empresaRepository.findById(empresaId).orElse(null);
        if (empresa != null && Boolean.TRUE.equals(empresa.getBloqueioComercialAdmin())) {
            return Decisao.pagamento("O acesso comercial foi suspenso pela administração da plataforma.");
        }
        if (empresa != null && Boolean.TRUE.equals(empresa.getIsencaoCobrancaInterna())) return Decisao.permitir();

        AssinaturaEmpresa a = assinaturaRepository.findFirstByEmpresaIdOrderByDataFimDesc(empresaId).orElse(null);
        if (a == null) return Decisao.pagamento("Assinatura necessária para operações de escrita.");

        if (a.getStatus() == StatusAssinatura.TESTE) {
            return com.neritech.saas.trial.service.TrialPolicy.isExpired(a)
                    ? Decisao.pagamento("Período de teste encerrado.") : Decisao.permitir();
        }
        if (a.getStatus() == StatusAssinatura.ATIVO) {
            if (Boolean.TRUE.equals(a.getCancelamentoAoFimPeriodo()) && a.getDataFim() != null
                    && !a.getDataFim().isBefore(java.time.LocalDate.now(TrialPolicy.ZONE))) return Decisao.permitir();
            if (Boolean.TRUE.equals(a.getCancelamentoAoFimPeriodo())) {
                return Decisao.pagamento("A vigência da assinatura encerrada.");
            }
            return Decisao.permitir();
        }
        if (a.getStatus() == StatusAssinatura.ATRASADO) {
            LocalDateTime limite = a.getGracePeriodEndsAt();
            return limite != null && TrialPolicy.now().isBefore(limite) ? Decisao.permitir()
                    : Decisao.pagamento("Pagamento pendente. Regularize a assinatura para continuar.");
        }
        return Decisao.pagamento("A assinatura não permite novas operações até a regularização.");
    }

    private boolean rotaEssencial(String path) {
        return path.startsWith("/auth/") || path.startsWith("/public/")
                || path.startsWith("/v1/assinatura/") || path.equals("/v1/assinatura")
                || path.startsWith("/v1/suporte/") || path.startsWith("/v1/exportacoes/")
                || path.startsWith("/v1/atendimento/") || path.startsWith("/actuator/health/");
    }

    public record Decisao(boolean permitido, int httpStatus, String mensagem) {
        static Decisao permitir() { return new Decisao(true, 200, ""); }
        static Decisao pagamento(String mensagem) { return new Decisao(false, 402, mensagem); }
    }
}

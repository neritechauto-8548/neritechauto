package com.neritech.saas.gestaoUsuarios.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UsuarioResponse {

    private Long id;
    private Long empresaId;
    private String nomeCompleto;
    private String login;
    private String email;
    private boolean ativo;
    private boolean bloqueado;
    private LocalDateTime ultimoAcesso;
    private LocalDateTime conviteTokenExpira;
    private boolean convitePendente;
    private Integer versao;
    
    private Long grupoId;
    private String grupoNome;
    private boolean administrador;
    private java.util.Set<String> permissions;
    
    // Perfil data
    private String cargo;
    private String departamento;
    private String telefone;
    private String avatarUrl;
    
    private Integer planoNivel;
    private boolean assinaturaAtiva;
    private com.neritech.saas.empresa.domain.enums.StatusAssinatura subscriptionStatus;
    private String stripeUrl;
    private java.util.Map<String, Object> preferencias;
    private Long funcionarioId;
    private String funcionarioNome;
    private Long cargoId;
    private String cargoNome;
}

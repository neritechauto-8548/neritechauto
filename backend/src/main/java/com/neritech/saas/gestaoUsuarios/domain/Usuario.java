package com.neritech.saas.gestaoUsuarios.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

import java.time.LocalDateTime;

@Entity
@Table(name = "usuarios")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@org.hibernate.annotations.Filter(name = "tenantFilter", condition = "empresa_id = :tenantId")
public class Usuario extends TenantEntity {

    @Builder.Default
    @Column(name = "chave_stripe_ref", nullable = false, unique = true, columnDefinition = "uuid")
    private java.util.UUID chaveStripeRef = java.util.UUID.randomUUID();

    @Column(name = "nome_completo", nullable = false)
    private String nomeCompleto;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false, length = 80)
    private String login;

    @Column(nullable = false)
    private String senha;

    @Builder.Default
    private Boolean ativo = true;

    @Column(name = "data_exclusao")
    private LocalDateTime dataExclusao;

    @Column(name = "convite_pendente", nullable = false)
    private boolean convitePendente;

    @Builder.Default
    private Boolean bloqueado = false;

    @Column(name = "data_bloqueio")
    private LocalDateTime dataBloqueio;

    @Column(name = "motivo_bloqueio")
    private String motivoBloqueio;

    @Column(name = "deve_trocar_senha")
    @Builder.Default
    private Boolean deveTrocarSenha = false;

    @Column(name = "ultimo_acesso")
    private LocalDateTime ultimoAcesso;

    @OneToOne(mappedBy = "usuario", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private PerfilUsuario perfil;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "grupo_id", nullable = false)
    private GrupoUsuario grupo;
}

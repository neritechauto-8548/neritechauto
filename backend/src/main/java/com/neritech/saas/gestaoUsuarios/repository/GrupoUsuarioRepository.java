package com.neritech.saas.gestaoUsuarios.repository;

import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface GrupoUsuarioRepository extends JpaRepository<GrupoUsuario, Long> {
    List<GrupoUsuario> findAllByEmpresaId(Long empresaId);
    Optional<GrupoUsuario> findByIdAndEmpresaId(Long id, Long empresaId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select g from GrupoUsuario g where g.id=:id and g.empresaId=:empresaId")
    Optional<GrupoUsuario> bloquearPorIdEEmpresaId(@Param("id") Long id, @Param("empresaId") Long empresaId);
    boolean existsByEmpresaIdAndDescricaoIgnoreCase(Long empresaId, String descricao);
    boolean existsByEmpresaIdAndDescricaoIgnoreCaseAndIdNot(Long empresaId, String descricao, Long id);

    @Query("select g from GrupoUsuario g where g.empresaId=:empresaId and " +
            "(:q = '' or lower(g.descricao) like lower(concat('%',:q,'%'))) and (:ativo is null or g.ativo=:ativo)")
    Page<GrupoUsuario> search(@Param("empresaId") Long empresaId, @Param("q") String q,
                              @Param("ativo") Boolean ativo, Pageable pageable);

    @Query("select count(u) from Usuario u where u.empresaId=:empresaId and u.grupo.id=:grupoId")
    long countUsers(@Param("empresaId") Long empresaId, @Param("grupoId") Long grupoId);

    @Query("select count(u) from Usuario u where u.empresaId=:empresaId and u.ativo=true and u.bloqueado=false " +
            "and upper(u.grupo.descricao) in ('ADMIN','ADMINISTRADOR','SUPER_ADMIN') and u.grupo.ativo=true and u.grupo.id<>:grupoId")
    long countAdminsOutsideGroup(@Param("empresaId") Long empresaId, @Param("grupoId") Long grupoId);
}

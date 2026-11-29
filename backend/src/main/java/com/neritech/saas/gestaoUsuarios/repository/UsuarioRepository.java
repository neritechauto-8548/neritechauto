package com.neritech.saas.gestaoUsuarios.repository;

import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UsuarioRepository extends JpaRepository<Usuario, Long> {
    @Query("select u from Usuario u where lower(trim(u.email)) = lower(trim(:email))")
    Optional<Usuario> findByEmailIgnoreCase(String email);
    Optional<Usuario> findByLoginIgnoreCase(String login);
    Optional<Usuario> findByLoginIgnoreCaseAndEmpresaId(String login, Long empresaId);
    @Query("""
            select u from Usuario u where lower(trim(u.email)) = lower(trim(:email))
                or (lower(u.login) = lower(trim(:login)) and u.dataExclusao is null
                    and not exists (select e.id from Usuario e where lower(trim(e.email)) = lower(trim(:email)))
                    and (select count(v.id) from Usuario v where lower(v.login) = lower(trim(:login))
                        and v.dataExclusao is null) = 1)
            """)
    Optional<Usuario> findByEmailIgnoreCaseOrLoginIgnoreCase(String email, String login);
    @Query("select count(u.id) > 0 from Usuario u where lower(trim(u.email)) = lower(trim(:email))")
    boolean existsByEmailIgnoreCase(String email);
    
    boolean existsByEmailIgnoreCaseAndEmpresaId(String email, Long empresaId);
    boolean existsByLoginIgnoreCaseAndEmpresaId(String login, Long empresaId);
    Optional<Usuario> findByEmailIgnoreCaseAndEmpresaId(String email, Long empresaId);
    Optional<Usuario> findByIdAndEmpresaId(Long id, Long empresaId);
    @Query(value = "select id from usuarios where id = :id for update", nativeQuery = true)
    Optional<Long> bloquearIdentidade(Long id);
    @EntityGraph(attributePaths = {"grupo", "perfil"})
    java.util.List<Usuario> findAllByEmpresaId(Long empresaId);
    @org.springframework.data.jpa.repository.Query("select u from Usuario u join u.grupo g " +
            "where u.empresaId = :empresaId and u.ativo = true and u.bloqueado = false and u.dataExclusao is null and u.convitePendente = false " +
            "and g.ativo = true and g.sistema = true and upper(g.descricao) in " +
            "('ADMIN','ADMINISTRADOR','SUPER_ADMIN','" + com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario.ADMINISTRADOR_GERAL + "')")
    java.util.List<Usuario> findAdministradoresAtivosDaEmpresa(
            @org.springframework.data.repository.query.Param("empresaId") Long empresaId);
    @EntityGraph(attributePaths = {"grupo", "perfil"})
    @Query("""
            select u from Usuario u join u.grupo g
            where u.empresaId = :empresaId and u.dataExclusao is null
                and (:ativo is null or u.ativo = :ativo)
                and (:grupoId is null or g.id = :grupoId)
                and (lower(u.nomeCompleto) like lower(:q) escape '!' or lower(u.email) like lower(:q) escape '!'
                    or lower(u.login) like lower(:q) escape '!' or lower(g.descricao) like lower(:q) escape '!')
            """)
    org.springframework.data.domain.Page<Usuario> searchByTenant(
            @org.springframework.data.repository.query.Param("empresaId") Long empresaId,
            @org.springframework.data.repository.query.Param("q") String q,
            @org.springframework.data.repository.query.Param("ativo") Boolean ativo,
            @org.springframework.data.repository.query.Param("grupoId") Long grupoId,
            org.springframework.data.domain.Pageable pageable);
    @Query(value = """
            select count(*) from usuarios u join grupos_usuarios g on g.id = u.grupo_id and g.empresa_id = u.empresa_id
            where u.empresa_id = :empresaId and u.ativo and not u.bloqueado and u.data_exclusao is null and not u.convite_pendente
                and g.ativo and g.sistema and upper(g.descricao) in ('ADMIN','ADMINISTRADOR','SUPER_ADMIN','ADMINISTRADOR_GERAL')
                and not exists (select 1 from funcionarios f where f.empresa_id = u.empresa_id and f.usuario_id = u.id
                    and f.status in ('INATIVO','DEMITIDO','APOSENTADO'))
            """, nativeQuery = true)
    long countActiveAdmins(@org.springframework.data.repository.query.Param("empresaId") Long empresaId);

    @org.springframework.data.jpa.repository.Query("SELECT u.id, u.nomeCompleto FROM Usuario u WHERE u.id IN :ids AND u.empresaId = :empresaId")
    java.util.List<Object[]> findNomesCompletosByIdsAndEmpresaId(@org.springframework.data.repository.query.Param("ids") java.util.Collection<Long> ids, @org.springframework.data.repository.query.Param("empresaId") Long empresaId);
}


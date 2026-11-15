package com.neritech.saas.comunicacao.repository;

import com.neritech.saas.comunicacao.domain.TemplateComunicacao;
import com.neritech.saas.comunicacao.domain.enums.TipoTemplate;
import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TemplateComunicacaoRepository extends JpaRepository<TemplateComunicacao, Long> {

    Page<TemplateComunicacao> findByEmpresaId(Long empresaId, Pageable pageable);

    Page<TemplateComunicacao> findByEmpresaIdAndAtivo(Long empresaId, Boolean ativo, Pageable pageable);

    Page<TemplateComunicacao> findByEmpresaIdAndTipoTemplate(Long empresaId, TipoTemplate tipoTemplate,
            Pageable pageable);

    Page<TemplateComunicacao> findByEmpresaIdAndTipoTemplateAndPublicoCrmIsNotNullAndAtivoTrue(
            Long empresaId, TipoTemplate tipoTemplate, Pageable pageable);

    java.util.Optional<TemplateComunicacao> findByIdAndEmpresaIdAndTipoTemplateAndPublicoCrmIsNotNull(
            Long id, Long empresaId, TipoTemplate tipoTemplate);

    boolean existsByEmpresaIdAndTipoTemplateAndPublicoCrmAndAtivoTrueAndNomeIgnoreCase(
            Long empresaId, TipoTemplate tipoTemplate, PublicoCrmTemplate publicoCrm, String nome);

    boolean existsByEmpresaIdAndTipoTemplateAndPublicoCrmAndAtivoTrueAndNomeIgnoreCaseAndIdNot(
            Long empresaId, TipoTemplate tipoTemplate, PublicoCrmTemplate publicoCrm, String nome, Long id);

    boolean existsByEmpresaIdAndNome(Long empresaId, String nome);

    boolean existsByEmpresaIdAndNomeIgnoreCase(Long empresaId, String nome);

    boolean existsByEmpresaIdAndNomeIgnoreCaseAndIdNot(Long empresaId, String nome, Long id);
}


package com.neritech.saas.estoque.repository;

import com.neritech.saas.estoque.domain.MovimentacaoEstoque;
import com.neritech.saas.estoque.domain.enums.TipoMovimentacao;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface MovimentacaoEstoqueRepository extends JpaRepository<MovimentacaoEstoque, Long> {
    Optional<MovimentacaoEstoque> findByIdAndEmpresaId(Long id, Long empresaId);

    Page<MovimentacaoEstoque> findByEmpresaId(Long empresaId, Pageable pageable);

    Page<MovimentacaoEstoque> findByEmpresaIdAndProdutoId(Long empresaId, Long produtoId, Pageable pageable);

    Page<MovimentacaoEstoque> findByEmpresaIdAndTipoMovimentacao(Long empresaId, TipoMovimentacao tipo,
            Pageable pageable);

    java.util.List<MovimentacaoEstoque> findByEmpresaIdAndDocumentoTipoAndDocumentoIdAndTipoMovimentacao(
            Long empresaId, String documentoTipo, Long documentoId, TipoMovimentacao tipoMovimentacao);
}


package com.neritech.saas.rh.repository;


import com.neritech.saas.rh.domain.DocumentoFuncionario;
import com.neritech.saas.rh.domain.enums.TipoDocumento;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface DocumentoFuncionarioRepository extends JpaRepository<DocumentoFuncionario, Long> {

    @Query("""
            select d from DocumentoFuncionario d, Funcionario f
            where f.id=d.funcionarioId and f.empresaId=:empresaId and d.id=:id
            """)
    Optional<DocumentoFuncionario> buscarNaEmpresa(@Param("id") Long id, @Param("empresaId") Long empresaId);

    List<DocumentoFuncionario> findByFuncionarioId(Long funcionarioId);

    List<DocumentoFuncionario> findByTipoDocumento(TipoDocumento tipoDocumento);

    List<DocumentoFuncionario> findByFuncionarioIdAndTipoDocumento(Long funcionarioId, TipoDocumento tipoDocumento);

    List<DocumentoFuncionario> findByFuncionarioIdAndVerificado(Long funcionarioId, Boolean verificado);
}

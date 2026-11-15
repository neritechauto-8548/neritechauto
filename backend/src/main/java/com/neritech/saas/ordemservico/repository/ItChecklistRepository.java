package com.neritech.saas.ordemservico.repository;

import com.neritech.saas.ordemservico.domain.ItChecklist;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository("ordemServicoItChecklistRepository")
public interface ItChecklistRepository extends JpaRepository<ItChecklist, Long> {
    List<ItChecklist> findByChecklist_Id(Long checklistId);
    @org.springframework.data.jpa.repository.Query("select i from OrdemServicoItChecklist i where i.checklist.empresaId = :empresaId order by i.id")
    org.springframework.data.domain.Page<ItChecklist> findByEmpresaId(@org.springframework.data.repository.query.Param("empresaId") Long empresaId, org.springframework.data.domain.Pageable pageable);
    @org.springframework.data.jpa.repository.Query("select i from OrdemServicoItChecklist i where i.id = :id and i.checklist.empresaId = :empresaId")
    java.util.Optional<ItChecklist> findByIdAndEmpresaId(@org.springframework.data.repository.query.Param("id") Long id, @org.springframework.data.repository.query.Param("empresaId") Long empresaId);
    @org.springframework.data.jpa.repository.Query("select i from OrdemServicoItChecklist i where i.checklist.id = :checklistId and i.checklist.empresaId = :empresaId order by i.id")
    List<ItChecklist> findByChecklistIdAndEmpresaId(@org.springframework.data.repository.query.Param("checklistId") Long checklistId, @org.springframework.data.repository.query.Param("empresaId") Long empresaId);
    void deleteByChecklist_Id(Long checklistId);

    boolean existsByChecklist_IdAndDsItChecklistIgnoreCase(Long checklistId, String dsItChecklist);

    boolean existsByChecklist_IdAndDsItChecklistIgnoreCaseAndIdNot(Long checklistId, String dsItChecklist, Long id);
}

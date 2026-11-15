package com.neritech.saas.comunicacao.repository;

import com.neritech.saas.comunicacao.domain.ItQuestionarioOpcao;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ItQuestionarioOpcaoRepository extends JpaRepository<ItQuestionarioOpcao, Long> {
    List<ItQuestionarioOpcao> findByPerguntaIdOrderBySequenciaAsc(Long perguntaId);
    void deleteByPerguntaId(Long perguntaId);
}

package com.neritech.saas.produtoServico.controller;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/v1/grupos-pecas")
@PreAuthorize("isAuthenticated()")
public class GrupoPecaController {
    private final JdbcTemplate jdbc;
    private final UsuarioRepository usuarios;
    private final ObjectMapper mapper;
    public GrupoPecaController(JdbcTemplate jdbc, UsuarioRepository usuarios, ObjectMapper mapper) { this.jdbc = jdbc; this.usuarios = usuarios; this.mapper = mapper; }

    public record Subgrupo(Long id, String descricao) {}
    public record Grupo(Long id, String descricao, Long areaId, String area, Boolean ativo,
            List<Subgrupo> subgrupos, Integer versao) {}
    public record Entrada(String descricao, Long areaId, Boolean ativo, Integer versao, List<Subgrupo> subgrupos) {}

    @GetMapping("/areas")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_grupo_visualizar_grupos') or hasAuthority('perm_grupo_adicionar_grupos') or hasAuthority('perm_grupo_editar_grupos') or hasAuthority('perm_grupo_relatorio_grupos')")
    public List<Map<String,Object>> listarAreas() {
        return jdbc.queryForList("select id, descricao from departamentos_contabio where empresa_id=? and ativo=true order by descricao, id",
                TenantAccess.requireCurrent());
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_grupo_visualizar_grupos') or hasAuthority('perm_grupo_adicionar_grupos') or hasAuthority('perm_grupo_editar_grupos') or hasAuthority('perm_grupo_excluir_grupos') or hasAuthority('perm_grupo_relatorio_grupos')")
    public List<Grupo> listar(@RequestParam(required=false) String busca, @RequestParam(required=false) Boolean ativo) {
        Long empresa = TenantAccess.requireCurrent();
        String termo = busca == null ? "" : busca.trim();
        return jdbc.query("""
            select g.id, g.descricao, g.area_id, a.descricao area, g.ativo, g.versao
              from grupos_pecas g join departamentos_contabio a on a.id=g.area_id and a.empresa_id=g.empresa_id
             where g.empresa_id=? and g.ativo=? and (?='' or lower(g.descricao) like lower('%'||?||'%')
                    or lower(a.descricao) like lower('%'||?||'%')
                    or exists(select 1 from subgrupos_pecas s where s.empresa_id=g.empresa_id and s.grupo_id=g.id and lower(s.descricao) like lower('%'||?||'%')))
             order by lower(g.descricao), g.id
            """, (rs, n) -> montar(rs.getLong("id"), rs.getString("descricao"), rs.getLong("area_id"),
                rs.getString("area"), rs.getBoolean("ativo"), rs.getInt("versao"), empresa),
                empresa, !Boolean.FALSE.equals(ativo), termo, termo, termo, termo);
    }

    private Grupo montar(Long id, String descricao, Long areaId, String area, Boolean ativo, Integer versao, Long empresa) {
        List<Subgrupo> subs = jdbc.query("select id, descricao from subgrupos_pecas where empresa_id=? and grupo_id=? order by id",
            (rs,n) -> new Subgrupo(rs.getLong("id"), rs.getString("descricao")), empresa, id);
        return new Grupo(id, descricao, areaId, area, ativo, subs, versao);
    }

    @PostMapping
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_grupo_adicionar_grupos')")
    public Grupo criar(@RequestBody Entrada entrada) {
        Long empresa = TenantAccess.requireCurrent();
        validar(entrada, empresa, null);
        Long id = jdbc.queryForObject("insert into grupos_pecas(empresa_id,descricao,area_id,ativo) values(?,?,?,?) returning id",
            Long.class, empresa, entrada.descricao().trim(), entrada.areaId(), !Boolean.FALSE.equals(entrada.ativo()));
        salvarSubgrupos(id, empresa, entrada.subgrupos());
        auditar(id, "INSERT", Map.of("descricao", entrada.descricao().trim(), "areaId", entrada.areaId(), "ativo", !Boolean.FALSE.equals(entrada.ativo())));
        return obter(id, empresa);
    }

    @PutMapping("/{id}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_grupo_editar_grupos')")
    public Grupo atualizar(@PathVariable Long id, @RequestBody Entrada entrada) {
        Long empresa = TenantAccess.requireCurrent();
        validar(entrada, empresa, id);
        if (entrada.versao() == null || jdbc.update("update grupos_pecas set descricao=?, area_id=?, ativo=?, versao=versao+1, data_atualizacao=current_timestamp where id=? and empresa_id=? and versao=?",
            entrada.descricao().trim(), entrada.areaId(), !Boolean.FALSE.equals(entrada.ativo()), id, empresa, entrada.versao()) != 1)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O grupo mudou desde a consulta. Atualize a lista e tente novamente.");
        salvarSubgrupos(id, empresa, entrada.subgrupos());
        auditar(id, "UPDATE", Map.of("descricao", entrada.descricao().trim(), "areaId", entrada.areaId(), "ativo", !Boolean.FALSE.equals(entrada.ativo())));
        return obter(id, empresa);
    }

    private void validar(Entrada e, Long empresa, Long atual) {
        if (e == null || e.descricao() == null || e.descricao().isBlank() || e.descricao().trim().length()>200)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Informe a descrição do grupo (até 200 caracteres).");
        if (e.areaId() == null || jdbc.queryForObject("select count(*) from departamentos_contabio where id=? and empresa_id=? and ativo=true", Integer.class,e.areaId(),empresa)==0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Selecione uma área ativa da sua empresa.");
        if (jdbc.queryForObject("select count(*) from grupos_pecas where empresa_id=? and lower(trim(descricao))=lower(trim(?)) and (cast(? as bigint) is null or id<>?)",Integer.class,empresa,e.descricao(),atual,atual)>0)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Já existe um grupo com essa descrição.");
        if (e.subgrupos()!=null) {
            Set<String> nomes=new HashSet<>();
            for (Subgrupo s:e.subgrupos()) if(s==null || s.descricao()==null || s.descricao().isBlank() || s.descricao().trim().length()>200 || !nomes.add(s.descricao().trim().toLowerCase(Locale.ROOT)))
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"Preencha descrições válidas e únicas para os subgrupos (até 200 caracteres).");
        }
    }

    private void salvarSubgrupos(Long grupo, Long empresa, List<Subgrupo> subs) {
        if (subs==null) return;
        Set<Long> recebidos=new HashSet<>();
        for(Subgrupo s:subs) {
            if(s.id()==null) {
                Long id=jdbc.queryForObject("insert into subgrupos_pecas(empresa_id,grupo_id,descricao) values(?,?,?) returning id",Long.class,empresa,grupo,s.descricao().trim());
                recebidos.add(id);
            } else {
                if(jdbc.update("update subgrupos_pecas set descricao=?,versao=versao+1,data_atualizacao=current_timestamp where id=? and grupo_id=? and empresa_id=?",s.descricao().trim(),s.id(),grupo,empresa)!=1)
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Subgrupo não encontrado neste grupo.");
                recebidos.add(s.id());
            }
        }
        if(recebidos.isEmpty()) jdbc.update("delete from subgrupos_pecas where empresa_id=? and grupo_id=?",empresa,grupo);
        else jdbc.update("delete from subgrupos_pecas where empresa_id=? and grupo_id=? and id not in ("+String.join(",",Collections.nCopies(recebidos.size(),"?"))+")",concat(empresa,grupo,recebidos));
    }
    private Object[] concat(Long empresa, Long grupo, Set<Long> ids) { List<Object> args=new ArrayList<>(List.of(empresa,grupo)); args.addAll(ids); return args.toArray(); }

    private void auditar(Long id, String operacao, Object dados) {
        var auth=SecurityContextHolder.getContext().getAuthentication();
        var ator=auth==null?Optional.<com.neritech.saas.gestaoUsuarios.domain.Usuario>empty():usuarios.findByEmailIgnoreCaseAndEmpresaId(auth.getName(),TenantAccess.requireCurrent());
        if(ator.isEmpty()) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Usuário autenticado não identificado para auditoria.");
        try {
            jdbc.update("""
                insert into logs_alteracoes(empresa_id,tabela_afetada,registro_id,operacao,campos_alterados,valores_novos,usuario_responsavel,contexto_operacao,data_alteracao)
                values(?,?,?,?,'[]',?,?, 'PECAS_GRUPOS',current_timestamp)
                """,TenantAccess.requireCurrent(),"grupos_pecas",id,operacao,mapper.writeValueAsString(dados),ator.get().getId());
        } catch(JsonProcessingException e) { throw new IllegalStateException("Auditoria indisponível.",e); }
    }

    private Grupo obter(Long id, Long empresa) {
        try {
            var m=jdbc.queryForMap("select g.id,g.descricao,g.area_id,a.descricao area,g.ativo,g.versao from grupos_pecas g join departamentos_contabio a on a.id=g.area_id and a.empresa_id=g.empresa_id where g.id=? and g.empresa_id=?",id,empresa);
            return montar(((Number)m.get("id")).longValue(),(String)m.get("descricao"),((Number)m.get("area_id")).longValue(),(String)m.get("area"),(Boolean)m.get("ativo"),((Number)m.get("versao")).intValue(),empresa);
        } catch(org.springframework.dao.EmptyResultDataAccessException e) { throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Grupo não encontrado."); }
    }

    @DeleteMapping("/{id}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_grupo_excluir_grupos')")
    @org.springframework.web.bind.annotation.ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id) {
        Long empresa=TenantAccess.requireCurrent();
        String descricao;
        try { descricao=jdbc.queryForObject("select descricao from grupos_pecas where id=? and empresa_id=?",String.class,id,empresa); }
        catch(org.springframework.dao.EmptyResultDataAccessException e) { throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Grupo não encontrado."); }
        try { if(jdbc.update("delete from grupos_pecas where id=? and empresa_id=?",id,empresa)!=1) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Grupo não encontrado."); }
        catch(DataIntegrityViolationException e) { throw new ResponseStatusException(HttpStatus.CONFLICT,"O grupo está vinculado a registros e não pode ser excluído."); }
        auditar(id,"DELETE",Map.of("descricao",descricao));
    }
}

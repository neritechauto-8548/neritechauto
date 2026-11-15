package com.neritech.saas.ordemservico.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PatioMidiaService {
    private final JdbcTemplate jdbc;
    private final UsuarioRepository usuarios;
    private final Path raiz;
    public PatioMidiaService(JdbcTemplate jdbc,UsuarioRepository usuarios,
            @Value("${PATIO_MEDIA_DIR:uploads/patio/atividades}") String diretorio) {
        this.jdbc=jdbc;this.usuarios=usuarios;this.raiz=Paths.get(diretorio).toAbsolutePath().normalize();
    }

    @Transactional
    public Midia upload(long atividadeId,MultipartFile file,String visibilidade) {
        long empresa=TenantAccess.requireCurrent(); long user=usuarioAtual(empresa);
        if(jdbc.queryForObject("select count(*) from patio_atividades where empresa_id=? and id=? and estado='ATIVA'",Integer.class,empresa,atividadeId)==0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Atividade ativa não encontrada");
        if(file==null||file.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Selecione uma imagem ou vídeo");
        String mime=file.getContentType()==null?"":file.getContentType().toLowerCase(Locale.ROOT);
        String extension; long max;
        switch(mime){case "image/png"->{extension="png";max=5*1024*1024L;}case "image/jpeg"->{extension="jpg";max=5*1024*1024L;}case "image/webp"->{extension="webp";max=5*1024*1024L;}case "video/mp4"->{extension="mp4";max=30*1024*1024L;}default->throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,"Use PNG, JPG, WEBP ou vídeo MP4");}
        if(file.getSize()>max)throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"Arquivo excede o limite permitido");
        try {
            byte[] bytes=file.getBytes();
            if(mime.equals("image/png")&&!signature(bytes,0x89,0x50,0x4e,0x47)
                    || mime.equals("image/jpeg")&&!signature(bytes,0xff,0xd8,0xff)
                    || mime.equals("video/mp4")&&!containsFtyp(bytes))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"O conteúdo do arquivo não corresponde ao formato informado");
            String relative=empresa+"/"+atividadeId+"/"+UUID.randomUUID()+"."+extension;
            Path target=raiz.resolve(relative).normalize(); if(!target.startsWith(raiz)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Caminho de arquivo inválido");
            Files.createDirectories(target.getParent()); Files.write(target,bytes);
            try {
                Long id=jdbc.queryForObject("insert into patio_atividade_midias (empresa_id,atividade_id,usuario_id,nome_arquivo,caminho_armazenamento,tipo_mime,tamanho_bytes,visibilidade) values (?,?,?,?,?,?,?,?) returning id",
                    Long.class,empresa,atividadeId,user,limparNome(file.getOriginalFilename()),relative,mime,file.getSize(),"INTERNO".equals(visibilidade)?"INTERNO":"TODOS");
                return buscar(id,empresa);
            } catch(RuntimeException e){Files.deleteIfExists(target);throw e;}
        } catch(IOException e){throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Não foi possível guardar a mídia",e);}
    }

    @Transactional(readOnly=true)
    public List<Midia> listar(long atividadeId){long empresa=TenantAccess.requireCurrent();
        if(jdbc.queryForObject("select count(*) from patio_atividades where empresa_id=? and id=?",Integer.class,empresa,atividadeId)==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Atividade não encontrada");
        return jdbc.query("select id,atividade_id,nome_arquivo,tipo_mime,tamanho_bytes,visibilidade,data_cadastro from patio_atividade_midias where empresa_id=? and atividade_id=? order by data_cadastro,id",
            (rs,n)->new Midia(rs.getLong("id"),rs.getLong("atividade_id"),rs.getString("nome_arquivo"),rs.getString("tipo_mime"),rs.getLong("tamanho_bytes"),rs.getString("visibilidade"),rs.getTimestamp("data_cadastro").toLocalDateTime()),empresa,atividadeId);}

    @Transactional(readOnly=true)
    public ArquivoDownload download(long id){long empresa=TenantAccess.requireCurrent();
        return jdbc.query("select caminho_armazenamento,tipo_mime,nome_arquivo from patio_atividade_midias where empresa_id=? and id=?",
            (rs,n)->new Arquivo(rs.getString(1),rs.getString(2),rs.getString(3)),empresa,id).stream().findFirst().map(a->{Path p=raiz.resolve(a.caminho()).normalize();if(!p.startsWith(raiz)||!Files.isRegularFile(p))throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Mídia não encontrada");return new ArquivoDownload(new FileSystemResource(p),a.mime(),a.nome());}).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Mídia não encontrada"));}

    @Transactional
    public void excluir(long id){long empresa=TenantAccess.requireCurrent(); Arquivo a=jdbc.query("select caminho_armazenamento,tipo_mime,nome_arquivo from patio_atividade_midias where empresa_id=? and id=?",(rs,n)->new Arquivo(rs.getString(1),rs.getString(2),rs.getString(3)),empresa,id).stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Mídia não encontrada"));jdbc.update("delete from patio_atividade_midias where empresa_id=? and id=?",empresa,id);try{Path p=raiz.resolve(a.caminho()).normalize();if(p.startsWith(raiz))Files.deleteIfExists(p);}catch(IOException e){throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Não foi possível remover o arquivo",e);}}

    private Midia buscar(long id,long empresa){return jdbc.query("select id,atividade_id,nome_arquivo,tipo_mime,tamanho_bytes,visibilidade,data_cadastro from patio_atividade_midias where empresa_id=? and id=?",(rs,n)->new Midia(rs.getLong("id"),rs.getLong("atividade_id"),rs.getString("nome_arquivo"),rs.getString("tipo_mime"),rs.getLong("tamanho_bytes"),rs.getString("visibilidade"),rs.getTimestamp("data_cadastro").toLocalDateTime()),empresa,id).stream().findFirst().orElseThrow();}
    private long usuarioAtual(long empresa){var auth=SecurityContextHolder.getContext().getAuthentication();if(auth==null||!auth.isAuthenticated())throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Usuário autenticado obrigatório");return usuarios.findByEmailIgnoreCaseAndEmpresaId(auth.getName(),empresa).orElseThrow(()->new ResponseStatusException(HttpStatus.FORBIDDEN,"Usuário fora da empresa autenticada")).getId();}
    private static boolean signature(byte[] b,int... sig){if(b.length<sig.length)return false;for(int i=0;i<sig.length;i++)if((b[i]&0xff)!=sig[i])return false;return true;}
    private static boolean containsFtyp(byte[] b){return b.length>12&&b[4]=='f'&&b[5]=='t'&&b[6]=='y'&&b[7]=='p';}
    private static String limparNome(String s){if(s==null||s.isBlank())return "arquivo";String n=Paths.get(s).getFileName().toString().replaceAll("[\\r\\n\\\\/]","_");return n.length()>255?n.substring(n.length()-255):n;}
    public record Midia(Long id,Long atividadeId,String nomeArquivo,String tipoMime,long tamanhoBytes,String visibilidade,java.time.LocalDateTime dataCadastro){}
    public record Arquivo(String caminho,String mime,String nome){}
    public record ArquivoDownload(Resource recurso,String mime,String nome){}
}

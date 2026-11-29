package com.neritech.saas.empresa.mapper;

import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.dto.EmpresaRequest;
import com.neritech.saas.empresa.dto.EmpresaResponse;

public class EmpresaMapper {

    public static Empresa toEntity(EmpresaRequest dto) {
        Empresa e = new Empresa();
        e.setNomeFantasia(dto.getNomeFantasia());
        e.setRazaoSocial(dto.getRazaoSocial());
        e.setCnpj(dto.getCnpj());
        if (dto.getTipoPessoa() != null) e.setTipoPessoa(dto.getTipoPessoa().trim().toUpperCase(java.util.Locale.ROOT));
        e.setCepCadastro(dto.getCepCadastro());
        e.setInscricaoEstadual(dto.getInscricaoEstadual());
        e.setInscricaoMunicipal(dto.getInscricaoMunicipal());
        e.setEmail(dto.getEmail());
        e.setTelefone(dto.getTelefone());
        e.setSite(dto.getSite());
        e.setDataAbertura(dto.getDataAbertura());
        e.setObservacoes(dto.getObservacoes());
        if (dto.getTipoEmpresa() != null) e.setTipoEmpresa(dto.getTipoEmpresa());
        // Novos cadastros não podem definir status ou hierarquia via payload.
        return e;
    }

    public static void updateEntity(Empresa target, EmpresaRequest dto) {
        target.setNomeFantasia(dto.getNomeFantasia());
        target.setRazaoSocial(dto.getRazaoSocial());
        target.setCnpj(dto.getCnpj());
        if (dto.getTipoPessoa() != null) target.setTipoPessoa(dto.getTipoPessoa().trim().toUpperCase(java.util.Locale.ROOT));
        if (dto.getCepCadastro() != null) target.setCepCadastro(dto.getCepCadastro());
        target.setInscricaoEstadual(dto.getInscricaoEstadual());
        target.setInscricaoMunicipal(dto.getInscricaoMunicipal());
        if (dto.getEmail() != null) target.setEmail(dto.getEmail());
        if (dto.getTelefone() != null) target.setTelefone(dto.getTelefone());
        target.setSite(dto.getSite());
        target.setDataAbertura(dto.getDataAbertura());
        target.setObservacoes(dto.getObservacoes());
        // Status e hierarquia são campos internos: atualizações comuns não podem alterá-los.
        if (dto.getTipoEmpresa() != null) target.setTipoEmpresa(dto.getTipoEmpresa());
        // Hierarquia é protegida pelo serviço e nunca é aplicada pelo mapper genérico.
    }

    public static EmpresaResponse toResponse(Empresa e) {
        EmpresaResponse r = new EmpresaResponse();
        r.setId(e.getId());
        r.setVersao(e.getVersao());
        r.setNomeFantasia(e.getNomeFantasia());
        r.setRazaoSocial(e.getRazaoSocial());
        r.setCnpj(e.getCnpj());
        r.setTipoPessoa(e.getTipoPessoa());
        r.setCepCadastro(e.getCepCadastro());
        r.setInscricaoEstadual(e.getInscricaoEstadual());
        r.setInscricaoMunicipal(e.getInscricaoMunicipal());
        r.setEmail(e.getEmail());
        r.setTelefone(e.getTelefone());
        r.setSite(e.getSite());
        r.setDataAbertura(e.getDataAbertura());
        r.setObservacoes(e.getObservacoes());
        r.setAtivo(e.getAtivo());
        r.setTipoEmpresa(e.getTipoEmpresa());
        r.setEmpresaPrincipal(e.getEmpresaPrincipal());
        // O frontend precisa apenas saber se há logomarca; nunca expor o caminho local.
        r.setLogoPath(e.getLogoPath() == null || e.getLogoPath().isBlank() ? null : "available");
        return r;
    }
}

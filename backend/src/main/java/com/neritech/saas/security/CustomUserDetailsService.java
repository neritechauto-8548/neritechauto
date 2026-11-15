package com.neritech.saas.security;

import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.service.GrupoUsuarioService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UsuarioRepository usuarioRepository;
    private final GrupoUsuarioService grupoUsuarioService;

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String login) throws UsernameNotFoundException {
        Usuario usuario = usuarioRepository.findByEmailIgnoreCaseOrLoginIgnoreCase(login, login)
                .orElseThrow(() -> new UsernameNotFoundException("Usuário não encontrado"));

        Set<GrantedAuthority> authorities = new HashSet<>();

        var grupo = usuario.getGrupo();
        if (grupo != null && Boolean.TRUE.equals(grupo.getAtivo())) {
            if (grupo.administradorDoSistema()) {
                authorities.add(new SimpleGrantedAuthority("ROLE_ADMIN"));
            }
            grupoUsuarioService.permissoesAtivas(grupo.getId(), usuario.getEmpresaId())
                    .forEach(permissao -> authorities.add(new SimpleGrantedAuthority(permissao)));
        }

        return User.builder()
                .username(usuario.getEmail())
                .password(usuario.getSenha())
                .disabled(!usuario.getAtivo())
                .accountExpired(false)
                .credentialsExpired(false)
                .accountLocked(usuario.getBloqueado())
                .authorities(authorities)
                .build();
    }
}

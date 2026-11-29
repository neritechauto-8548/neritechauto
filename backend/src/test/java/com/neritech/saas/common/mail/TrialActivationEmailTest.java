package com.neritech.saas.common.mail;

import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Properties;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

class TrialActivationEmailTest {
    @Test
    void entregaLinkDeAtivacaoPeloSmtpLocal() throws Exception {
        try (var smtp = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            smtp.setSoTimeout(5000);
            var mensagem = new CompletableFuture<String>();
            Thread.startVirtualThread(() -> receberMensagem(smtp, mensagem));

            var sender = new JavaMailSenderImpl();
            sender.setHost(smtp.getInetAddress().getHostAddress());
            sender.setPort(smtp.getLocalPort());
            sender.getJavaMailProperties().setProperty("mail.smtp.timeout", "5000");
            sender.getJavaMailProperties().setProperty("mail.smtp.connectiontimeout", "5000");
            var email = new EmailService(sender);
            ReflectionTestUtils.setField(email, "fromEmail", "sistema@neritech.test");
            ReflectionTestUtils.setField(email, "frontendUrl", "https://app.neritech.test");

            email.sendTrialActivation("responsavel@neritech.test", "Pessoa & QA",
                    "Oficina QA", "NeriTech Ultra", LocalDate.of(2026, 11, 25),
                    LocalDate.of(2026, 12, 9), "token-sintetico");

            String mime = mensagem.get(5, TimeUnit.SECONDS);
            var entregue = new MimeMessage(Session.getInstance(new Properties()),
                    new ByteArrayInputStream(mime.getBytes(StandardCharsets.ISO_8859_1)));
            assertThat(entregue.getAllRecipients()).extracting(Object::toString)
                    .containsExactly("responsavel@neritech.test");
            assertThat(entregue.getSubject()).contains("Seu acesso está disponível");
            var texto = encontrarParte(entregue, "text/plain");
            assertThat(texto).isNotNull();
            assertThat(String.valueOf(texto.getContent()))
                    .contains("Oficina QA", "NeriTech Ultra", "25/11/2026 a 09/12/2026", "48 horas",
                            "https://app.neritech.test/auth/reset-password#token=token-sintetico");
            var html = encontrarParte(entregue, "text/html");
            assertThat(html).isNotNull();
            assertThat(String.valueOf(html.getContent())).contains("Ativar minha conta", "cid:neritech-logo", "Pessoa &amp; QA");
            var logo = encontrarParte(entregue, "image/png");
            assertThat(logo).isNotNull();
            assertThat(logo.getHeader("Content-ID")).containsExactly("<neritech-logo>");
        }
    }

    private Part encontrarParte(Part parte, String tipo) throws Exception {
        if (parte.isMimeType(tipo)) return parte;
        if (parte.isMimeType("multipart/*")) {
            var anexo = (Multipart) parte.getContent();
            for (int indice = 0; indice < anexo.getCount(); indice++) {
                var encontrada = encontrarParte(anexo.getBodyPart(indice), tipo);
                if (encontrada != null) return encontrada;
            }
        }
        return null;
    }

    private void receberMensagem(ServerSocket smtp, CompletableFuture<String> mensagem) {
        try (var socket = smtp.accept();
             var entrada = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.ISO_8859_1));
             var saida = socket.getOutputStream()) {
            socket.setSoTimeout(5000);
            responder(saida, "220 SMTP local de teste");
            for (String comando; (comando = entrada.readLine()) != null;) {
                if ("QUIT".equals(comando)) {
                    responder(saida, "221 Encerrando");
                    return;
                }
                if ("DATA".equals(comando)) {
                    responder(saida, "354 Envie a mensagem");
                    var texto = new StringBuilder();
                    for (String linha; (linha = entrada.readLine()) != null && !".".equals(linha);) {
                        texto.append(linha).append("\r\n");
                    }
                    mensagem.complete(texto.toString());
                }
                responder(saida, "250 OK");
            }
        } catch (Exception falha) {
            mensagem.completeExceptionally(falha);
        }
    }

    private void responder(OutputStream saida, String linha) throws java.io.IOException {
        saida.write((linha + "\r\n").getBytes(StandardCharsets.US_ASCII));
        saida.flush();
    }
}

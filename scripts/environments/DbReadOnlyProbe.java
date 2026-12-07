import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.net.ConnectException;
import java.net.NoRouteToHostException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.security.cert.CertificateException;
import javax.net.ssl.SSLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;
import java.util.Locale;

/** Consulta somente leitura para validar a conexão PostgreSQL do ambiente escolhido. */
public final class DbReadOnlyProbe {
    private DbReadOnlyProbe() {}

    private static String consulta(Connection conexao, String sql) throws SQLException {
        try (Statement statement = conexao.createStatement(); ResultSet resultado = statement.executeQuery(sql)) {
            resultado.next();
            return resultado.getString(1);
        }
    }

    public static void main(String[] args) {
        Properties propriedades = new Properties();
        propriedades.setProperty("user", System.getenv("NERITECH_DB_USER"));
        propriedades.setProperty("password", System.getenv("NERITECH_DB_PASSWORD"));

        try (Connection conexao = DriverManager.getConnection(System.getenv("NERITECH_DB_URL"), propriedades)) {
            conexao.setReadOnly(true);
            System.out.println("CONNECTION=OK");
            System.out.println("DATABASE=" + consulta(conexao, "select current_database()"));
            System.out.println("USER=" + consulta(conexao, "select current_user"));
            System.out.println("SCHEMA=" + consulta(conexao, "select current_schema()"));
            System.out.println("POSTGRES_VERSION=" + consulta(conexao, "select current_setting('server_version')"));
            System.out.println("PUBLIC_TABLES=" + consulta(conexao,
                    "select count(*)::text from information_schema.tables " +
                    "where table_schema='public' and table_type='BASE TABLE'"));

            boolean historicoFlyway = Boolean.parseBoolean(consulta(conexao,
                    "select (to_regclass('public.flyway_schema_history') is not null)::text"));
            System.out.println("FLYWAY_HISTORY=" + (historicoFlyway ? "present" : "absent"));
            if (historicoFlyway) {
                System.out.println("FLYWAY_ROWS=" + consulta(conexao,
                        "select count(*)::text from public.flyway_schema_history"));
                System.out.println("FLYWAY_SUCCESSFUL=" + consulta(conexao,
                        "select count(*)::text from public.flyway_schema_history where success"));
                System.out.println("FLYWAY_LATEST=" + consulta(conexao,
                        "select coalesce((select version from public.flyway_schema_history " +
                        "where success order by installed_rank desc limit 1), 'none')"));
            }
            System.out.println("SSL_MODE=require");
        } catch (SQLException erro) {
            System.out.println("CONNECTION=FAILED");
            System.out.println("SQLSTATE=" + (erro.getSQLState() == null ? "unavailable" : erro.getSQLState()));
            StringBuilder mensagens = new StringBuilder();
            List<String> tipos = new ArrayList<>();
            boolean falhaTls = false;
            boolean falhaRede = false;
            for (Throwable atual = erro; atual != null; atual = atual.getCause()) {
                if (atual.getMessage() != null) mensagens.append(' ').append(atual.getMessage());
                tipos.add(atual.getClass().getSimpleName());
                falhaTls |= atual instanceof SSLException || atual instanceof CertificateException;
                falhaRede |= atual instanceof ConnectException || atual instanceof SocketTimeoutException
                        || atual instanceof UnknownHostException || atual instanceof NoRouteToHostException;
            }
            System.out.println("CAUSE_TYPES=" + String.join(",", tipos));
            String detalhe = mensagens.toString().toLowerCase(Locale.ROOT);
            if ("28P01".equals(erro.getSQLState())) {
                System.out.println("DETAIL=Falha de autenticação PostgreSQL; confira usuário e senha locais.");
            } else if (falhaTls || detalhe.contains("certificate") || detalhe.contains("root certificate")
                    || detalhe.contains("pkix")
                    || detalhe.contains("ssl") || detalhe.contains("tls") || detalhe.contains("handshake")) {
                System.out.println("DETAIL=TLS verify-full falhou; confira a CA confiável instalada para o host.");
            } else if (falhaRede || detalhe.contains("timed out") || detalhe.contains("timeout")
                    || detalhe.contains("refused") || detalhe.contains("no route")
                    || detalhe.contains("network is unreachable") || detalhe.contains("unknown host")) {
                System.out.println("DETAIL=Host/porta PostgreSQL não alcançáveis pela rede antes da autenticação.");
            } else if (erro.getSQLState() != null && erro.getSQLState().startsWith("08")) {
                System.out.println("DETAIL=Conexão PostgreSQL indisponível antes da autenticação.");
            } else {
                System.out.println("DETAIL=Consulta PostgreSQL falhou; nenhum dado foi alterado.");
            }
            System.exit(2);
        }
    }
}

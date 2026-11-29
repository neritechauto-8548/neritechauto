import java.sql.*;
public class NeriDbReadOnly {
 public static void main(String[] args) throws Exception {
  String pass=System.getenv("NERI_DB_PASSWORD");
  try(Connection c=DriverManager.getConnection("jdbc:postgresql://localhost:5434/nerisys?prepareThreshold=0&preparedStatementCacheQueries=0&preparedStatementCacheSizeMiB=0","postgres",pass); Statement s=c.createStatement()) {
   s.setQueryTimeout(5);
   try(ResultSet r=s.executeQuery("select current_database(), current_schema(), current_user")){r.next();System.out.println("DATABASE="+r.getString(1)+" SCHEMA="+r.getString(2)+" USER="+r.getString(3));}
   try(ResultSet r=s.executeQuery("select version from flyway_schema_history where success order by installed_rank desc limit 1")){System.out.println(r.next()?"FLYWAY_VERSION="+r.getString(1):"FLYWAY_VERSION=none");}
  }
 }
}

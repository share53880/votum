// CloudBase Run uses the PostgreSQL HTTP/RPC API, not a VPC/direct PostgreSQL
// connection. Apply the checked-in SQL files through the CloudBase SQL console.
throw new Error("Direct Drizzle migrations are disabled. Apply migrations/0000_votum_core.sql and migrations/0001_cloudbase_http_security.sql in CloudBase PostgreSQL.");

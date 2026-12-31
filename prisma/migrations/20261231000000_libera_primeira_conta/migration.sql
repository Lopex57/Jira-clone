-- Uso único: por 48 horas, a primeira conta criada pode escolher outra senha pela tela de cadastro.
-- Não altera a senha atual. Em um banco vazio, não faz nada.
INSERT INTO "PasswordReset" ("id", "userId", "tokenHash", "expiresAt")
SELECT 'libera-' || "id", "id", 'cadastro:' || "id", (now() AT TIME ZONE 'utc') + interval '48 hours'
FROM "User" ORDER BY "createdAt" LIMIT 1;

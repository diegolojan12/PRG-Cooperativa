-- Vínculo con la Cooperativa (2026-12). Socio: compró certificados de aportación, tiene número de socio y
-- vota en la asamblea. Cliente: tiene una cuenta, pero no certificados. Lo informa la API al reconocer la cuenta;
-- vacío mientras la cuenta no esté verificada o si la API aún no lo dijo.
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS vinculo TEXT CHECK (vinculo IN ('SOCIO', 'CLIENTE'));

BEGIN;

ALTER TABLE est_movimento_local ADD COLUMN IF NOT EXISTS saldo_antes integer;
ALTER TABLE est_movimento_local ADD COLUMN IF NOT EXISTS saldo_contado integer;
ALTER TABLE est_movimento_local ADD COLUMN IF NOT EXISTS motivo_ajuste varchar(200);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'est_movimento_local_ajuste_check') THEN
    ALTER TABLE est_movimento_local ADD CONSTRAINT est_movimento_local_ajuste_check CHECK (
      (saldo_antes IS NULL AND saldo_contado IS NULL AND motivo_ajuste IS NULL)
      OR (
        origem_id IS NULL AND quantidade = 0
        AND saldo_antes IS NOT NULL AND saldo_contado IS NOT NULL AND motivo_ajuste IS NOT NULL
        AND saldo_antes >= 0 AND saldo_contado BETWEEN 0 AND 1000000
        AND saldo_antes <> saldo_contado AND char_length(btrim(motivo_ajuste)) >= 3
      )
    );
  END IF;
END $$;

COMMIT;

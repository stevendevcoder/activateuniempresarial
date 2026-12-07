-- Geolocalización voluntaria y aproximada (EP móvil).
-- El cliente redondea a tres decimales antes de enviar estos datos.
ALTER TABLE users.pausa_event
    ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_pausa_event_latitude') THEN
        ALTER TABLE users.pausa_event
            ADD CONSTRAINT chk_pausa_event_latitude CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_pausa_event_longitude') THEN
        ALTER TABLE users.pausa_event
            ADD CONSTRAINT chk_pausa_event_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);
    END IF;
END $$;

import { MigrationInterface, QueryRunner } from "typeorm";

/** Almacena solo coordenadas ya redondeadas por el cliente, nunca precisión ni ubicación continua. */
export class ApproximatePauseLocation1760200000000 implements MigrationInterface {
    name = "ApproximatePauseLocation1760200000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE users.pausa_event
            ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
            ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION
        `);
        await queryRunner.query(`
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
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE users.pausa_event DROP CONSTRAINT IF EXISTS chk_pausa_event_latitude`);
        await queryRunner.query(`ALTER TABLE users.pausa_event DROP CONSTRAINT IF EXISTS chk_pausa_event_longitude`);
        await queryRunner.query(`ALTER TABLE users.pausa_event DROP COLUMN IF EXISTS latitude`);
        await queryRunner.query(`ALTER TABLE users.pausa_event DROP COLUMN IF EXISTS longitude`);
    }
}

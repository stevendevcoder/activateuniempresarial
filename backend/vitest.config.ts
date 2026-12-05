import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["tests/**/*.spec.ts"],
        environment: "node",
        globals: true,
        testTimeout: 30000,
        // Levanta base + API antes de la suite y las cierra al terminar.
        globalSetup: ["tests/global-setup.ts"],
        hookTimeout: 120000,
        // Varios archivos comparten la misma base y el mismo servidor: en
        // paralelo se pisan los datos sembrados.
        fileParallelism: false,
    },
});

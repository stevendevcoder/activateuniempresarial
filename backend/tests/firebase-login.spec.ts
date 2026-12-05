/**
 * Pruebas unitarias del login por identidad externa verificada.
 *
 * No tocan red ni base: se inyectan dobles de los repositorios. Lo que se
 * verifica es la política: solo un usuario local activo obtiene token, y el
 * token emitido lleva sus claims reales.
 */
import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import { AuthService } from "../src/modules/auth/application/auth.service";
import type { UserRepository } from "../src/modules/auth/infrastructure/persistence/user.repository";
import type { RoleRepository } from "../src/modules/roles/infrastructure/persistence/role.repository";

/** Usuario local de prueba, ya con rol asignado. */
const activeUser = {
    id: 7,
    email: "worker@test.com",
    password: "hash",
    status: 1,
    idRole: 2,
    idArea: 3,
    roleName: "Trabajador",
};

function buildService(user: typeof activeUser | null) {
    const userRepo = {
        findByEmail: async () => user,
    } as unknown as UserRepository;
    const roleRepo = {
        findPermissionNamesByRole: async () => ["routines:read"],
    } as unknown as RoleRepository;
    return new AuthService(userRepo, roleRepo);
}

describe("AuthService.loginWithVerifiedEmail", () => {
    it("emite un token con los claims del usuario local", async () => {
        const token = await buildService(activeUser).loginWithVerifiedEmail("worker@test.com");
        const payload = jwt.decode(token) as Record<string, unknown>;

        expect(payload["id"]).toBe(7);
        expect(payload["email"]).toBe("worker@test.com");
        expect(payload["role"]).toBe("Trabajador");
        expect(payload["permissions"]).toEqual(["routines:read"]);
    });

    it("rechaza un correo que no existe en la base local", async () => {
        await expect(buildService(null).loginWithVerifiedEmail("nadie@test.com")).rejects.toThrow(
            "Credenciales Inválidas"
        );
    });

    it("rechaza un usuario inactivo", async () => {
        await expect(
            buildService({ ...activeUser, status: 0 }).loginWithVerifiedEmail("worker@test.com")
        ).rejects.toThrow("Credenciales Inválidas");
    });
});

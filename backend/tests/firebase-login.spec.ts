/**
 * Pruebas unitarias del login por identidad externa verificada.
 *
 * No tocan red ni base: se inyectan dobles de los repositorios. Se verifica la
 * política completa: un usuario desconocido se da de alta como Trabajador, un
 * usuario inactivo no entra y el token emitido lleva los claims reales.
 */
import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import { AuthService } from "../src/modules/auth/application/auth.service";
import type { UserRepository } from "../src/modules/auth/infrastructure/persistence/user.repository";
import type { RoleRepository } from "../src/modules/roles/infrastructure/persistence/role.repository";

interface StoredUser {
    id: number;
    name: string;
    email: string;
    password: string;
    status: number;
    idRole: number | null;
    roleName: string | null;
    idArea: number | null;
    areaName: string | null;
    photo: string | null;
}

/** Usuario local de prueba, ya con rol asignado. */
const activeUser: StoredUser = {
    id: 7,
    name: "Worker",
    email: "worker@test.com",
    password: "hash",
    status: 1,
    idRole: 2,
    roleName: "Trabajador",
    idArea: 3,
    areaName: "Tecnología",
    photo: null,
};

/** Repositorios en memoria: simulan la tabla de usuarios y la de roles. */
function buildService(initial: StoredUser[]) {
    const users = [...initial];

    const userRepo = {
        findByEmail: async (email: string) => users.find((u) => u.email === email) ?? null,
        create: async (input: Omit<StoredUser, "id">) => {
            users.push({ ...input, id: users.length + 10 });
            return users.length;
        },
    } as unknown as UserRepository;

    const roleRepo = {
        findPermissionNamesByRole: async () => ["routines:read"],
        findByName: async (name: string) => ({ id: 2, name, description: "", status: 1 }),
    } as unknown as RoleRepository;

    return { service: new AuthService(userRepo, roleRepo), users };
}

describe("AuthService.loginWithVerifiedEmail", () => {
    it("emite un token con los claims del usuario local existente", async () => {
        const { service } = buildService([activeUser]);
        const payload = jwt.decode(await service.loginWithVerifiedEmail("worker@test.com")) as Record<string, unknown>;

        expect(payload["id"]).toBe(7);
        expect(payload["email"]).toBe("worker@test.com");
        expect(payload["role"]).toBe("Trabajador");
        expect(payload["permissions"]).toEqual(["routines:read"]);
    });

    it("da de alta un correo nuevo como Trabajador sin área", async () => {
        const { service, users } = buildService([]);
        const token = await service.loginWithVerifiedEmail("nueva@google.com", "Nueva Persona");
        const payload = jwt.decode(token) as Record<string, unknown>;

        expect(users).toHaveLength(1);
        expect(users[0].email).toBe("nueva@google.com");
        expect(users[0].name).toBe("Nueva Persona");
        expect(users[0].roleName).toBe("Trabajador");
        expect(users[0].idArea).toBeNull();
        expect(payload["role"]).toBe("Trabajador");
    });

    it("guarda una contraseña inutilizable, no la del proveedor", async () => {
        const { service, users } = buildService([]);
        await service.loginWithVerifiedEmail("nueva@google.com");

        // Es un hash bcrypt, nunca un valor conocido por el usuario.
        expect(users[0].password.startsWith("$2")).toBe(true);
        expect(users[0].password).not.toBe("");
    });

    it("no duplica el usuario si ya existe", async () => {
        const { service, users } = buildService([activeUser]);
        await service.loginWithVerifiedEmail("worker@test.com");
        expect(users).toHaveLength(1);
    });

    it("rechaza un usuario inactivo", async () => {
        const { service } = buildService([{ ...activeUser, status: 0 }]);
        await expect(service.loginWithVerifiedEmail("worker@test.com")).rejects.toThrow(
            "Credenciales Inválidas"
        );
    });
});

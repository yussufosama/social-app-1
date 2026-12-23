import "./setup"
import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import type { Server } from "node:http"
import type { AddressInfo } from "node:net"
import { create_app } from "../app"
import { redis_client } from "../common/service/redis.service"
import { role_enum } from "../common/enums/user.enum"
import type { IUser, new_user } from "../common/interface/user.interface"
import type { IUserRepository } from "../database/repository/user.repository"

// Keeps users in a Map, so the tests do not need MongoDB (Redis is real)
class memory_repository implements IUserRepository {
    private users = new Map<string, IUser>()
    async create(data: new_user) {
        let user = { ...data, id: randomUUID(), role: role_enum.user, is_verified: false }
        this.users.set(user.id, user)
        return user
    }
    async find_by_email(email: string) {
        return [...this.users.values()].find((user) => user.email === email) ?? null
    }
    async find_by_id(id: string) {
        return this.users.get(id) ?? null
    }
    async mark_verified(id: string) {
        this.users.get(id)!.is_verified = true
    }
}

const codes = new Map<string, string>()
const password = "correct-horse"
let server: Server
let url: string

before(async () => {
    await redis_client.connect()
    let app = create_app({
        users: new memory_repository(),
        send_code: async ({ to, code }) => { codes.set(to, code) },
        request_limit: 1000,
    })
    server = app.listen(0)
    await new Promise((resolve) => server.once("listening", resolve))
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

after(async () => {
    server.close()
    await redis_client.close()
})

const post = async (path: string, body: unknown) => {
    let res = await fetch(url + path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body),
    })
    return { status: res.status, body: await res.json() as any }
}
const get_me = async (token?: string) => {
    let res = await fetch(`${url}/auth/me`, { headers: token ? { authorization: `Bearer ${token}` } : {} })
    return { status: res.status, body: await res.json() as any }
}
const signup = (email: string) => post("/auth/signup", { name: "Test User", email, password, confirm_password: password })
const ready_user = async (email: string) => {
    await signup(email)
    await post("/auth/verify-email", { email, code: codes.get(email) })
    return (await post("/auth/login", { email, password })).body.data
}
const wrong_code = (email: string) => codes.get(email) === "000000" ? "111111" : "000000"

test("signup, verify, login and profile", async () => {
    let email = "full@test.com"
    let created = await signup("  FULL@test.com ")
    assert.equal(created.status, 201)
    assert.equal(created.body.data.email, email)
    assert.equal("password" in created.body.data, false)
    assert.equal((await post("/auth/login", { email, password })).status, 403)
    assert.equal((await post("/auth/verify-email", { email, code: codes.get(email) })).status, 200)
    let login = await post("/auth/login", { email, password })
    assert.equal(login.status, 200)
    let me = await get_me(login.body.data.access_token)
    assert.equal(me.status, 200)
    assert.equal(me.body.data.email, email)
    assert.equal("password" in me.body.data, false)
})

test("wrong password and unknown email get the same answer", async () => {
    await ready_user("wrong@test.com")
    let wrong = await post("/auth/login", { email: "wrong@test.com", password: "not-it" })
    let unknown = await post("/auth/login", { email: "nobody@test.com", password: "not-it" })
    assert.equal(wrong.status, 401)
    assert.deepEqual(wrong, unknown)
})

test("bad signup data and repeated email are refused", async () => {
    let bad = await post("/auth/signup", { name: "A", email: "nope", password: "short", confirm_password: "other" })
    assert.equal(bad.status, 400)
    assert.ok(bad.body.details.length >= 3)
    await signup("twice@test.com")
    assert.equal((await signup("twice@test.com")).status, 409)
})

test("the code is blocked after 5 wrong tries", async () => {
    let email = "tries@test.com"
    await signup(email)
    for (let i = 0; i < 5; i++) {
        assert.equal((await post("/auth/verify-email", { email, code: wrong_code(email) })).status, 400)
    }
    assert.equal((await post("/auth/verify-email", { email, code: codes.get(email) })).status, 429)
    assert.equal((await post("/auth/resend-code", { email })).status, 429)
})

test("a refresh token works once", async () => {
    let first = await ready_user("refresh@test.com")
    let second = await post("/auth/refresh", { refresh_token: first.refresh_token })
    assert.equal(second.status, 200)
    assert.equal((await post("/auth/refresh", { refresh_token: first.refresh_token })).status, 401)
    assert.equal((await get_me(second.body.data.access_token)).status, 200)
})

test("logout ends the session", async () => {
    let { refresh_token } = await ready_user("logout@test.com")
    assert.equal((await post("/auth/logout", { refresh_token })).status, 200)
    assert.equal((await post("/auth/refresh", { refresh_token })).status, 401)
})

test("missing, fake and wrong-type tokens are refused", async () => {
    let { refresh_token } = await ready_user("tokens@test.com")
    assert.equal((await get_me()).status, 401)
    assert.equal((await get_me("fake")).status, 401)
    assert.equal((await get_me(refresh_token)).status, 401)
})

test("broken JSON and unknown routes give clear errors", async () => {
    assert.equal((await post("/auth/login", "{oops")).status, 400)
    assert.equal((await post("/nothing", {})).status, 404)
})

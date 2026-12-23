import jwt, { type JwtPayload } from "jsonwebtoken"
import { randomUUID } from "node:crypto"
import { env } from "../../config/env.service"
import { unauthorized_error } from "../exception/error.exception"
import type { role_enum } from "../enums/user.enum"

export const access_seconds = 15 * 60
export const refresh_seconds = 7 * 24 * 60 * 60

export const create_access_token = ({ id, role }: { id: string; role: role_enum }) => {
    return jwt.sign({ role }, env.access_secret, { subject: id, expiresIn: access_seconds })
}

// session_id lets us cancel one refresh token without touching the others
export const create_refresh_token = (user_id: string) => {
    let session_id = randomUUID()
    let token = jwt.sign({}, env.refresh_secret, {
        subject: user_id,
        jwtid: session_id,
        expiresIn: refresh_seconds,
    })
    return { token, session_id }
}

const verify = (token: string, secret: string) => {
    try {
        return jwt.verify(token, secret, { algorithms: ["HS256"] }) as JwtPayload
    } catch {
        throw new unauthorized_error("Token is invalid or expired")
    }
}

export const verify_access_token = (token: string) => {
    let data = verify(token, env.access_secret)
    return { id: data.sub as string, role: data.role as role_enum }
}

export const verify_refresh_token = (token: string) => {
    let data = verify(token, env.refresh_secret)
    return { user_id: data.sub as string, session_id: data.jti as string }
}

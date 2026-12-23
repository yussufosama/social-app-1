import type { role_enum } from "../enums/user.enum"

export interface IUser {
    id: string
    name: string
    email: string
    password: string
    role: role_enum
    is_verified: boolean
}

export type new_user = Pick<IUser, "name" | "email" | "password">

// What we send to the client: never the password
export type public_user = Omit<IUser, "password">

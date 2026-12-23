import { z } from "zod"

const email = z.string().trim().toLowerCase().pipe(z.email())

export const signup_schema = z.object({
    name: z.string().trim().min(2).max(50),
    email,
    // bcrypt only reads the first 72 bytes, so longer passwords are refused
    password: z.string().min(8).refine((value) => Buffer.byteLength(value) <= 72, "Password is too long"),
    confirm_password: z.string(),
}).refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
})

export const login_schema = z.object({ email, password: z.string().min(1) })
export const email_schema = z.object({ email })
export const verify_schema = z.object({ email, code: z.string().regex(/^\d{6}$/, "Code must be 6 digits") })
export const refresh_schema = z.object({ refresh_token: z.string().min(1) })

export type signup_dto = z.infer<typeof signup_schema>
export type login_dto = z.infer<typeof login_schema>
export type verify_dto = z.infer<typeof verify_schema>

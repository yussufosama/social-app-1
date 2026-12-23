import nodemailer from "nodemailer"
import { env } from "../../config/env.service"

export type send_code = (data: { to: string; code: string }) => Promise<void>

const has_email = Boolean(env.email_user && env.email_pass)

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: env.email_user, pass: env.email_pass },
})

export const send_code_email: send_code = async ({ to, code }) => {
    if (!has_email) {
        console.log(`[dev] code for ${to}: ${code}`)
        return
    }
    await transporter.sendMail({
        from: env.email_user,
        to,
        subject: "Your verification code",
        text: `Your code is ${code}. It works for 10 minutes.`,
    })
}

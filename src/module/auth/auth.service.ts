import type { IUser, public_user } from "../../common/interface/user.interface"
import type { IUserRepository } from "../../database/repository/user.repository"
import type { send_code } from "../../common/service/email.service"
import type { login_dto, signup_dto, verify_dto } from "./dto/auth.dto"
import { bad_request_error, conflict_error, forbidden_error, not_found_error, unauthorized_error } from "../../common/exception/error.exception"
import { compare_hash, generate_hash } from "../../common/service/hash.service"
import { create_access_token, create_refresh_token, verify_refresh_token } from "../../common/service/token.service"
import otp_service_instance from "../../common/service/otp.service"
import session_service_instance from "../../common/service/session.service"

export class auth_service {
    constructor(private users: IUserRepository, private send_code: send_code) {}

    async signup({ name, email, password }: signup_dto) {
        if (await this.users.find_by_email(email)) {
            throw new conflict_error("Email is already used")
        }
        let user = await this.users.create({ name, email, password: await generate_hash(password) })
        await this.send_new_code(user)
        return this.hide_password(user)
    }

    async verify_email({ email, code }: verify_dto) {
        let user = await this.users.find_by_email(email)
        // Same message as a wrong code, so nobody can test which emails are registered
        if (!user || user.is_verified) {
            throw new bad_request_error("Code is wrong or expired")
        }
        await otp_service_instance.check(user.id, code)
        await this.users.mark_verified(user.id)
    }

    async resend_code(email: string) {
        let user = await this.users.find_by_email(email)
        if (user && !user.is_verified) {
            await this.send_new_code(user)
        }
    }

    async login({ email, password }: login_dto) {
        let user = await this.users.find_by_email(email)
        let is_match = user && await compare_hash({ plain_text: password, hash_text: user.password })
        if (!user || !is_match) {
            throw new unauthorized_error("Email or password is wrong")
        }
        if (!user.is_verified) {
            throw new forbidden_error("Verify your email first")
        }
        return await this.start_session(user)
    }

    // Each refresh token works once: the old one is deleted and a new pair is made
    async refresh(refresh_token: string) {
        let { user_id, session_id } = verify_refresh_token(refresh_token)
        if (!await session_service_instance.use_once(user_id, session_id)) {
            throw new unauthorized_error("Session ended, log in again")
        }
        let user = await this.users.find_by_id(user_id)
        if (!user) {
            throw new unauthorized_error("Session ended, log in again")
        }
        return await this.start_session(user)
    }

    async logout(refresh_token: string) {
        let { user_id, session_id } = verify_refresh_token(refresh_token)
        await session_service_instance.use_once(user_id, session_id)
    }

    async get_profile(user_id: string) {
        let user = await this.users.find_by_id(user_id)
        if (!user) {
            throw new not_found_error("User not found")
        }
        return this.hide_password(user)
    }

    private async start_session(user: IUser) {
        let { token, session_id } = create_refresh_token(user.id)
        await session_service_instance.save(user.id, session_id)
        return { access_token: create_access_token(user), refresh_token: token }
    }

    private async send_new_code(user: IUser) {
        let code = await otp_service_instance.create(user.id)
        await this.send_code({ to: user.email, code })
    }

    private hide_password({ password, ...user }: IUser): public_user {
        return user
    }
}

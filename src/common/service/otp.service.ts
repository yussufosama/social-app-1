import { createHmac, randomInt, timingSafeEqual } from "node:crypto"
import { env } from "../../config/env.service"
import { redis_client } from "./redis.service"
import { bad_request_error, too_many_requests_error } from "../exception/error.exception"

const otp_seconds = 10 * 60
const resend_seconds = 60
const max_tries = 5

export class otp_service {
    // We save a hash, so reading Redis does not reveal the code
    private hash(user_id: string, code: string) {
        return createHmac("sha256", env.access_secret).update(`${user_id}:${code}`).digest("hex")
    }

    async create(user_id: string) {
        // NX = set only if the key is not there, so this works as a 60 second lock
        let can_send = await redis_client.set(`otp:wait:${user_id}`, "1", { NX: true, EX: resend_seconds })
        if (!can_send) {
            throw new too_many_requests_error("Wait a minute before asking for a new code")
        }
        let code = String(randomInt(0, 1_000_000)).padStart(6, "0")
        await redis_client
            .multi()
            .set(`otp:code:${user_id}`, this.hash(user_id, code), { EX: otp_seconds })
            .set(`otp:tries:${user_id}`, "0", { EX: otp_seconds })
            .exec()
        return code
    }

    async check(user_id: string, code: string) {
        let saved = await redis_client.get(`otp:code:${user_id}`)
        if (!saved) {
            throw new bad_request_error("Code is wrong or expired")
        }
        let tries = await redis_client.incr(`otp:tries:${user_id}`)
        if (tries > max_tries) {
            await this.remove(user_id)
            throw new too_many_requests_error("Too many wrong tries, ask for a new code")
        }
        let is_match = timingSafeEqual(Buffer.from(saved), Buffer.from(this.hash(user_id, code)))
        if (!is_match) {
            throw new bad_request_error("Code is wrong or expired")
        }
        await this.remove(user_id)
    }

    private async remove(user_id: string) {
        await redis_client.del([`otp:code:${user_id}`, `otp:tries:${user_id}`])
    }
}

const otp_service_instance = new otp_service()
export default otp_service_instance

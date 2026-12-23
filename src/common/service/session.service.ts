import { redis_client } from "./redis.service"
import { refresh_seconds } from "./token.service"

// One key per logged-in device. No key = the refresh token no longer works.
export class session_service {
    private key(user_id: string, session_id: string) {
        return `session:${user_id}:${session_id}`
    }

    async save(user_id: string, session_id: string) {
        await redis_client.set(this.key(user_id, session_id), "1", { EX: refresh_seconds })
    }

    // Deletes the session and says if it was there. DEL is atomic, so only one request can win.
    async use_once(user_id: string, session_id: string) {
        let deleted = await redis_client.del(this.key(user_id, session_id))
        return deleted === 1
    }
}

const session_service_instance = new session_service()
export default session_service_instance

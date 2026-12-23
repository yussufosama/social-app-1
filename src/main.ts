import { create_app } from "./app"
import { env } from "./config/env.service"
import { database_connection } from "./database/connection"
import { user_repository } from "./database/repository/user.repository"
import { redis_connection } from "./common/service/redis.service"
import { send_code_email } from "./common/service/email.service"

const start = async () => {
    // Connect first, so the server never accepts requests it cannot answer
    await database_connection()
    await redis_connection()

    const app = create_app({ users: new user_repository(), send_code: send_code_email })
    app.listen(env.port, () => {
        console.log(`Server is running on port ${env.port}`)
    })
}

start().catch((error) => {
    console.error("Could not start the server:", error)
    process.exit(1)
})

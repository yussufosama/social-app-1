import express, { type Request, type Response } from "express"
import cors from "cors"
import { rateLimit } from "express-rate-limit"
import { auth_service } from "./module/auth/auth.service"
import { create_auth_router } from "./module/auth/auth.controller"
import type { IUserRepository } from "./database/repository/user.repository"
import type { send_code } from "./common/service/email.service"
import { success_response } from "./common/exception/success.response"
import { global_error_handler, route_not_found } from "./common/middleware/error.middleware"

interface IAppOptions {
    users: IUserRepository
    send_code: send_code
    request_limit?: number
}

export const create_app = ({ users, send_code, request_limit = 100 }: IAppOptions) => {
    const app = express()

    app.use(cors())
    app.use(rateLimit({
        windowMs: 10 * 60 * 1000, // 10 minutes
        limit: request_limit,
        message: { message: "Too many requests, try again later" },
    }))
    app.use(express.json({ limit: "100kb" }))

    app.get("/", (_req: Request, res: Response) => {
        success_response({ res, message: "Server is running" })
    })
    app.use("/auth", create_auth_router(new auth_service(users, send_code)))

    app.use(route_not_found)
    app.use(global_error_handler)
    return app
}

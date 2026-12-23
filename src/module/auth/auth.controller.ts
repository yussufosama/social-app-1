import { Router, type Request, type Response } from "express"
import type { auth_service } from "./auth.service"
import type { IReq } from "../../common/interface/request.interface"
import { auth } from "../../common/middleware/auth.middleware"
import { validate_body } from "../../common/middleware/validation.middleware"
import { success_response } from "../../common/exception/success.response"
import { email_schema, login_schema, refresh_schema, signup_schema, verify_schema } from "./dto/auth.dto"

export const create_auth_router = (service: auth_service) => {
    const router = Router()

    router.post("/signup", validate_body(signup_schema), async (req: Request, res: Response) => {
        let data = await service.signup(req.body)
        success_response({ res, status: 201, message: "Account created, check your email for the code", data })
    })

    router.post("/verify-email", validate_body(verify_schema), async (req: Request, res: Response) => {
        await service.verify_email(req.body)
        success_response({ res, message: "Email verified" })
    })

    router.post("/resend-code", validate_body(email_schema), async (req: Request, res: Response) => {
        await service.resend_code(req.body.email)
        success_response({ res, message: "If this account needs a code, we sent one" })
    })

    router.post("/login", validate_body(login_schema), async (req: Request, res: Response) => {
        let data = await service.login(req.body)
        success_response({ res, message: "Logged in", data })
    })

    router.post("/refresh", validate_body(refresh_schema), async (req: Request, res: Response) => {
        let data = await service.refresh(req.body.refresh_token)
        success_response({ res, message: "New tokens created", data })
    })

    router.post("/logout", validate_body(refresh_schema), async (req: Request, res: Response) => {
        await service.logout(req.body.refresh_token)
        success_response({ res, message: "Logged out" })
    })

    router.get("/me", auth, async (req: IReq, res: Response) => {
        let data = await service.get_profile(req.user!.id)
        success_response({ res, data })
    })

    return router
}

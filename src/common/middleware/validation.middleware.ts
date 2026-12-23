import type { NextFunction, Request, Response } from "express"
import type { ZodType } from "zod"
import { bad_request_error } from "../exception/error.exception"

export const validate_body = (schema: ZodType) => {
    return (req: Request, _res: Response, next: NextFunction) => {
        let result = schema.safeParse(req.body)
        if (!result.success) {
            let details = result.error.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message,
            }))
            throw new bad_request_error("Validation error", details)
        }
        // Keep the cleaned data: trimmed, lowercased, and without unknown fields
        req.body = result.data
        next()
    }
}

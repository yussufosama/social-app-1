import type { IUser, new_user } from "../../common/interface/user.interface"
import { conflict_error } from "../../common/exception/error.exception"
import { user_model } from "../model/user.model"

// The auth service only knows this list, not Mongoose. The tests use another version of it.
export interface IUserRepository {
    create(data: new_user): Promise<IUser>
    find_by_email(email: string): Promise<IUser | null>
    find_by_id(id: string): Promise<IUser | null>
    mark_verified(id: string): Promise<void>
}

type user_document = InstanceType<typeof user_model>

export class user_repository implements IUserRepository {
    private to_user(doc: user_document): IUser {
        return {
            id: String(doc._id),
            name: doc.name,
            email: doc.email,
            password: doc.password,
            role: doc.role,
            is_verified: doc.is_verified,
        }
    }

    async create(data: new_user) {
        try {
            return this.to_user(await user_model.create(data))
        } catch (error) {
            // 11000 = MongoDB "duplicate key": two signups with one email at the same moment
            if ((error as { code?: number }).code === 11000) {
                throw new conflict_error("Email is already used")
            }
            throw error
        }
    }

    async find_by_email(email: string) {
        let doc = await user_model.findOne({ email })
        return doc ? this.to_user(doc) : null
    }

    async find_by_id(id: string) {
        let doc = await user_model.findById(id)
        return doc ? this.to_user(doc) : null
    }

    async mark_verified(id: string) {
        await user_model.updateOne({ _id: id }, { is_verified: true })
    }
}

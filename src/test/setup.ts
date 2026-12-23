// Test settings. Imported first, so env.service reads these values.
process.env.MONGO_URI = "mongodb://not-used-in-tests"
process.env.REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6379"
process.env.SALT_ROUNDS = "4"
process.env.ACCESS_SECRET = "a".repeat(40)
process.env.REFRESH_SECRET = "b".repeat(40)
process.env.EMAIL_USER = ""
process.env.EMAIL_PASS = ""

import userModel from "../models/user.model.js"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import config from "../config/config.js"
import sessionModel from "../models/session.model.js"

const register = async (req, res, next) => {

    const { userName, email, password } = req.body

    const isUserAlreadyExist = await userModel.findOne({
        $or: [
            { userName },
            { email }
        ]
    })

    if (isUserAlreadyExist) {
        return res.status(409).json({
            message: "Username or email is already registered"
        })
    }

    const hashPassword = await bcrypt.hash(password, 10)

    const user = await userModel.create({
        userName,
        email,
        password: hashPassword
    })

    const refreshToken = jwt.sign(
        {
            userId: user._id
        },
        config.JWT_SECRET,
        {
            expiresIn: "15d"
        })

    const refreshTokenHash = await bcrypt.hash(refreshToken, 10)

    const session = await sessionModel.create({
        user: user._id,
        refreshTokenHash,
        ip: req.ip,
        userAgent: req.headers["user-agent"]
    })

    const accessToken = jwt.sign(
        {
            userId: user._id,
            sessionId: session._id
        },
        config.JWT_SECRET,
        {
            expiresIn: "15m"
        })

    res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        maxAge: 15 * 24 * 60 * 60 * 1000
    })

    res.status(201).json({
        message: "User registered successfully",
        user: {
            username: user.userName,
            email: user.email
        },
        accessToken
    })

}

const login = async (req, res, next) => {
    const { email, password } = req.body

    const user = await userModel.findOne({ email })

    if (!user) {
        return res.status(401).json({
            message: "Invalid email or password"
        })
    }


    const isValidPassword = await bcrypt.compare(password, user.password)


    if (!isValidPassword) {
        return res.status(401).json({
            message: "Invalid email or password"
        })
    }

    const refreshToken = jwt.sign({
        userId: user._id,
    },
        config.JWT_SECRET,
        {
            expiresIn: "7d"
        }
    )

    const refreshTokenHash = await bcrypt.hash(refreshToken, 10)

    await sessionModel.updateMany(
        { user: user._id, revoked: false },
        { revoked: true }
    )

    const session = await sessionModel.create({
        user: user._id,
        refreshTokenHash,
        ip: req.ip,
        userAgent: req.headers["user-agent"]
    })



    const accessToken = jwt.sign(
        {
            userId: user._id,
            sessionId: session._id,
        },
        config.JWT_SECRET,
        {
            expiresIn: "15m"
        }

    )

    res.cookie("refreshToken", refreshToken,
        {
            httpOnly: true,
            secure: true,
            sameSite: "strict",
            maxAge: 15 * 24 * 60 * 60 * 1000
        }
    )

    res.status(200).json({
        message: "Logged in Successfully",
        user: {
            email: user.email,
            userName: user.userName
        },
        accessToken
    })
}

const refreshToken = async (req, res, next) => {

    const refreshToken = req.cookies.refreshToken

    if (!refreshToken) {
        return res.status(401).json({
            message: "Token not found"
        })
    }

    const decoded = jwt.verify(refreshToken, config.JWT_SECRET)

    const session = await sessionModel.findOne({
        user: decoded.userId,
        revoked: false
    })

    if (!session) {
        return res.status(401).json({
            message: "Invalid refresh token"
        })
    }

    const isValid = await bcrypt.compare(refreshToken, session.refreshTokenHash)

    if (!isValid) {
        return res.status(401).json({
            message: "Invalid refresh token"
        })
    }

    const accessToken = jwt.sign(
        {
            userId: decoded.userId,
            sessionId: session._id
        },
        config.JWT_SECRET,
        {
            expiresIn: "15m"
        }
    )

    const newRefreshToken = jwt.sign(
        {
            userId: decoded.userId
        },
        config.JWT_SECRET,
        {
            expiresIn: "15d"
        }
    )

    const newRefreshTokenHash = await bcrypt.hash(newRefreshToken, 10)

    session.refreshTokenHash = newRefreshTokenHash
    await session.save()

    res.cookie("refreshToken", newRefreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        maxAge: 15 * 24 * 60 * 60 * 1000
    })

    res.status(200).json({
        message: "Access token refreshed successfully",
        accessToken
    })
}

const logout = async (req, res, next) => {

    const refreshToken = req.cookies.refreshToken
    console.log(refreshToken)

    if (!refreshToken) {
        return res.status(400).json({
            message: "Refresh token not found"
        })
    }

    const decoded = jwt.verify(refreshToken, config.JWT_SECRET)
    console.log(decoded)
    const session = await sessionModel.findOne({
        user: decoded.userId,
        revoked: false
    })
    console.log(session)
    if (!session) {
        return res.status(400).json({
            message: "Invalid refresh token"
        })
    }

    const isValid = await bcrypt.compare(refreshToken, session.refreshTokenHash)
    console.log("isValid:", isValid)
    console.log("token length:", refreshToken.length)
    console.log("hash:", session.refreshTokenHash)
    if (!isValid) {
        return res.status(400).json({
            message: "Invalid refresh token"
        })
    }

    session.revoked = true
    await session.save()

    res.clearCookie("refreshToken")

    res.status(200).json({
        message: "Logged out successfully"
    })
}

const logoutAll = async (req, res, next) => {
    const refreshToken = req.cookies.refreshToken

    if (!refreshToken) {
        return res.status(400).json({
            message: "Refresh token not found"
        })
    }

    const decoded = jwt.verify(refreshToken, config.JWT_SECRET)

    await sessionModel.updateMany({
        user: decoded._id,
        revoked: false
    }, {
        revoked: true
    })

    res.clearCookie("refreshToken")

    res.status(200).json({
        message: "Logged out from all devices successfully"
    })
}

export default { register, login, refreshToken, logout, logoutAll }
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { sendEmail } = require('../utils/email');

// Generate secure 6-digit numeric OTP and its SHA-256 hash
const generateOTP = () => {
  const otp = crypto.randomInt(100000, 999999).toString();
  const hash = crypto.createHash('sha256').update(otp).digest('hex');
  return { otp, hash };
};

// Helper to generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'fallback_jwt_secret_key', {
    expiresIn: process.env.JWT_EXPIRE || '30d'
  });
};

// @desc    Register a new user
// @route   POST /api/v1/auth/signup
// @access  Public
const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    // Check if user already exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({
        success: false,
        error: 'User already exists with this email'
      });
    }

    // Generate Verification OTP and hash
    const { otp, hash } = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

    // Create user in database (unverified by default)
    const user = await User.create({
      name,
      email,
      password,
      isVerified: false,
      verificationOTP: hash,
      verificationOTPExpires: otpExpiry,
      verificationOTPAttempts: 0
    });

    if (user) {
      // Send verification email
      try {
        await sendEmail({
          to: user.email,
          subject: 'WealthFlow - Verify Your Email Address',
          htmlContent: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="color: #7c3aed; text-align: center;">Welcome to WealthFlow!</h2>
              <p>Hi ${user.name},</p>
              <p>Thank you for registering. Please verify your email address by entering the following 6-digit One-Time Password (OTP):</p>
              <div style="background-color: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 15px; text-align: center; margin: 20px 0;">
                <span style="font-size: 28px; font-weight: bold; letter-spacing: 5px; color: #7c3aed;">${otp}</span>
              </div>
              <p style="color: #64748b; font-size: 12px; text-align: center;">This OTP is valid for 10 minutes. Do not share this code with anyone.</p>
            </div>
          `
        });
      } catch (emailErr) {
        console.error('Failed to send verification email during signup:', emailErr);
      }

      res.status(201).json({
        success: true,
        message: 'Verification OTP sent to your email. Please verify.',
        email: user.email
      });
    } else {
      res.status(400).json({
        success: false,
        error: 'Invalid user data'
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/v1/auth/login
// @access  Public
const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find user and explicitly include password field and verification fields
    const user = await User.findOne({ email }).select('+password +verificationOTP +verificationOTPExpires +verificationOTPAttempts');

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    // Check if password matches
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    // Check if email is verified
    if (!user.isVerified) {
      // Generate a new OTP automatically on unverified login
      try {
        const { otp, hash } = generateOTP();
        const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

        user.verificationOTP = hash;
        user.verificationOTPExpires = otpExpiry;
        user.verificationOTPAttempts = 0;
        await user.save();

        await sendEmail({
          to: user.email,
          subject: 'WealthFlow - Verify Your Email Address',
          htmlContent: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="color: #7c3aed; text-align: center;">WealthFlow - Email Verification</h2>
              <p>Hi ${user.name},</p>
              <p>Please verify your email address to log in. Your One-Time Password (OTP) is:</p>
              <div style="background-color: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 15px; text-align: center; margin: 20px 0;">
                <span style="font-size: 28px; font-weight: bold; letter-spacing: 5px; color: #7c3aed;">${otp}</span>
              </div>
              <p style="color: #64748b; font-size: 12px; text-align: center;">This OTP is valid for 10 minutes.</p>
            </div>
          `
        });
      } catch (emailErr) {
        console.error('Failed to send login verification email:', emailErr);
      }

      return res.status(401).json({
        success: false,
        error: 'Please verify your email address to log in. A verification code has been sent.',
        requiresVerification: true,
        email: user.email
      });
    }

    res.status(200).json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        token: generateToken(user._id)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user profile
// @route   GET /api/v1/auth/profile
// @access  Private
const getUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      res.status(200).json({
        success: true,
        data: {
          _id: user._id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt
        }
      });
    } else {
      res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile details
// @route   PUT /api/v1/auth/profile
// @access  Private
const updateUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Update fields
    user.name = req.body.name || user.name;
    
    // If updating email, check if email is already taken
    if (req.body.email && req.body.email !== user.email) {
      const emailExists = await User.findOne({ email: req.body.email });
      if (emailExists) {
        return res.status(400).json({
          success: false,
          error: 'Email already in use'
        });
      }
      user.email = req.body.email;
    }

    const updatedUser = await user.save();

    res.status(200).json({
      success: true,
      data: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        token: generateToken(updatedUser._id) // Return new token
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user password
// @route   PUT /api/v1/auth/password
// @access  Private
const updateUserPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'Please provide current and new passwords'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'New password must be at least 6 characters long'
      });
    }

    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Check current password
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Incorrect current password'
      });
    }

    // Save new password
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify email using OTP
// @route   POST /api/v1/auth/verify-email
// @access  Public
const verifyEmail = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        error: 'Please provide email and OTP code'
      });
    }

    const user = await User.findOne({ email }).select('+verificationOTP +verificationOTPExpires +verificationOTPAttempts');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        error: 'Email is already verified'
      });
    }

    // Check if OTP exists
    if (!user.verificationOTP) {
      return res.status(400).json({
        success: false,
        error: 'No active OTP found. Please request a new code.'
      });
    }

    // Check if OTP has expired
    if (new Date() > user.verificationOTPExpires) {
      // Clear expired OTP
      user.verificationOTP = undefined;
      user.verificationOTPExpires = undefined;
      user.verificationOTPAttempts = 0;
      await user.save();
      return res.status(400).json({
        success: false,
        error: 'Verification code has expired. Please request a new one.'
      });
    }

    // Hash user-submitted OTP to compare with DB
    const inputHash = crypto.createHash('sha256').update(otp.toString()).digest('hex');

    if (user.verificationOTP !== inputHash) {
      user.verificationOTPAttempts += 1;
      
      if (user.verificationOTPAttempts >= 3) {
        // Invalidate OTP after 3 attempts
        user.verificationOTP = undefined;
        user.verificationOTPExpires = undefined;
        user.verificationOTPAttempts = 0;
        await user.save();
        return res.status(400).json({
          success: false,
          error: 'Too many incorrect attempts. This code has been invalidated. Please request a new one.'
        });
      }

      await user.save();
      return res.status(400).json({
        success: false,
        error: `Incorrect verification code. ${3 - user.verificationOTPAttempts} attempts remaining.`
      });
    }

    // OTP matches! Verify the email
    user.isVerified = true;
    user.verificationOTP = undefined;
    user.verificationOTPExpires = undefined;
    user.verificationOTPAttempts = 0;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Email verified successfully',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        token: generateToken(user._id)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resend verification OTP
// @route   POST /api/v1/auth/resend-otp
// @access  Public
const resendOTP = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Please provide email'
      });
    }

    const user = await User.findOne({ email }).select('+verificationOTP +verificationOTPExpires +verificationOTPAttempts');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        error: 'Email is already verified'
      });
    }

    // Enforce 60-second cooldown rate-limiting
    if (user.verificationOTPExpires) {
      const timeRemaining = user.verificationOTPExpires.getTime() - Date.now();
      const timePassed = (10 * 60 * 1000) - timeRemaining; // total 10 min minus remaining
      if (timePassed > 0 && timePassed < 60 * 1000) {
        const cooldown = Math.ceil((60 * 1000 - timePassed) / 1000);
        return res.status(429).json({
          success: false,
          error: `Please wait ${cooldown} seconds before requesting another code.`
        });
      }
    }

    // Generate new OTP
    const { otp, hash } = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

    user.verificationOTP = hash;
    user.verificationOTPExpires = otpExpiry;
    user.verificationOTPAttempts = 0;
    await user.save();

    // Send verification email
    try {
      await sendEmail({
        to: user.email,
        subject: 'WealthFlow - Verify Your Email Address',
        htmlContent: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #7c3aed; text-align: center;">WealthFlow Verification Code</h2>
            <p>Hi ${user.name},</p>
            <p>Your new One-Time Password (OTP) for verification is:</p>
            <div style="background-color: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 15px; text-align: center; margin: 20px 0;">
              <span style="font-size: 28px; font-weight: bold; letter-spacing: 5px; color: #7c3aed;">${otp}</span>
            </div>
            <p style="color: #64748b; font-size: 12px; text-align: center;">This OTP is valid for 10 minutes. Do not share this code.</p>
          </div>
        `
      });
    } catch (emailErr) {
      console.error('Failed to send verification email resend:', emailErr);
      return res.status(500).json({
        success: false,
        error: 'Failed to send verification email. Please try again.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Verification OTP resent successfully.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Request Password Reset (Send OTP)
// @route   POST /api/v1/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Please provide email'
      });
    }

    const user = await User.findOne({ email }).select('+resetOTP +resetOTPExpires +resetOTPAttempts');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'No account found with this email address'
      });
    }

    // Generate Reset OTP
    const { otp, hash } = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    user.resetOTP = hash;
    user.resetOTPExpires = otpExpiry;
    user.resetOTPAttempts = 0;
    await user.save();

    // Send reset email
    try {
      await sendEmail({
        to: user.email,
        subject: 'WealthFlow - Reset Your Password',
        htmlContent: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #7c3aed; text-align: center;">Reset Your Password</h2>
            <p>Hi ${user.name},</p>
            <p>You requested a password reset. Please enter the following 6-digit One-Time Password (OTP) to reset your password:</p>
            <div style="background-color: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 15px; text-align: center; margin: 20px 0;">
              <span style="font-size: 28px; font-weight: bold; letter-spacing: 5px; color: #7c3aed;">${otp}</span>
            </div>
            <p style="color: #64748b; font-size: 12px; text-align: center;">This OTP is valid for 10 minutes. If you did not request this, please ignore this email.</p>
          </div>
        `
      });
    } catch (emailErr) {
      console.error('Failed to send reset password email:', emailErr);
      return res.status(500).json({
        success: false,
        error: 'Failed to send password reset email. Please try again.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Password reset OTP sent to your email.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password using OTP
// @route   POST /api/v1/auth/reset-password
// @access  Public
const resetPassword = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'Please fill in all fields (email, OTP code, new password)'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 6 characters long'
      });
    }

    const user = await User.findOne({ email }).select('+resetOTP +resetOTPExpires +resetOTPAttempts');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Check if reset OTP exists
    if (!user.resetOTP) {
      return res.status(400).json({
        success: false,
        error: 'No active password reset OTP found. Please request a new code.'
      });
    }

    // Check if expired
    if (new Date() > user.resetOTPExpires) {
      user.resetOTP = undefined;
      user.resetOTPExpires = undefined;
      user.resetOTPAttempts = 0;
      await user.save();
      return res.status(400).json({
        success: false,
        error: 'Password reset code has expired. Please request a new one.'
      });
    }

    // Hash input OTP
    const inputHash = crypto.createHash('sha256').update(otp.toString()).digest('hex');

    if (user.resetOTP !== inputHash) {
      user.resetOTPAttempts += 1;

      if (user.resetOTPAttempts >= 3) {
        user.resetOTP = undefined;
        user.resetOTPExpires = undefined;
        user.resetOTPAttempts = 0;
        await user.save();
        return res.status(400).json({
          success: false,
          error: 'Too many incorrect attempts. This reset code has been invalidated. Please request a new one.'
        });
      }

      await user.save();
      return res.status(400).json({
        success: false,
        error: `Incorrect code. ${3 - user.resetOTPAttempts} attempts remaining.`
      });
    }

    // Code matches, update password and clear resetOTP fields
    user.password = newPassword;
    user.resetOTP = undefined;
    user.resetOTPExpires = undefined;
    user.resetOTPAttempts = 0;
    
    // Also make sure they are verified if they reset their password successfully
    user.isVerified = true; 
    
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successfully. You can now log in with your new password.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  updateUserPassword,
  verifyEmail,
  resendOTP,
  forgotPassword,
  resetPassword
};

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a name'],
      trim: true,
      maxlength: [50, 'Name cannot be more than 50 characters']
    },
    email: {
      type: String,
      required: [true, 'Please add an email'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Please add a valid email'
      ]
    },
    password: {
      type: String,
      required: [true, 'Please add a password'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false // Exclude password from query results by default
    },
    isVerified: {
      type: Boolean,
      default: false
    },
    verificationOTP: {
      type: String,
      select: false
    },
    verificationOTPExpires: {
      type: Date,
      select: false
    },
    verificationOTPAttempts: {
      type: Number,
      default: 0,
      select: false
    },
    resetOTP: {
      type: String,
      select: false
    },
    resetOTPExpires: {
      type: Date,
      select: false
    },
    resetOTPAttempts: {
      type: Number,
      default: 0,
      select: false
    }
  },
  {
    timestamps: true
  }
);

// Encrypt password using bcrypt before saving user
userSchema.pre('save', async function () {
  if (!this.isModified('password')) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);

const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // One budget limit settings record per user
      index: true
    },
    monthlyLimit: {
      type: Number,
      required: [true, 'Please add a monthly spending limit'],
      min: [0, 'Monthly budget limit cannot be negative'],
      default: 0
    },
    alertEnabled: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Budget', budgetSchema);

const mongoose = require('mongoose');

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investment', 'Bonus', 'Other'];
const EXPENSE_CATEGORIES = ['Food', 'Shopping', 'Bills', 'Travel', 'Entertainment', 'Health', 'Education', 'Rent', 'Other'];

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true // Index for fast lookup by user
    },
    title: {
      type: String,
      required: [true, 'Please add a transaction title'],
      trim: true,
      maxlength: [100, 'Title cannot be more than 100 characters']
    },
    category: {
      type: String,
      required: [true, 'Please add a category'],
      trim: true,
      validate: {
        validator: function (value) {
          // If transaction is income, check against income categories. Else, check expense categories.
          if (this.type === 'income') {
            return INCOME_CATEGORIES.includes(value);
          } else if (this.type === 'expense') {
            return EXPENSE_CATEGORIES.includes(value);
          }
          return false;
        },
        message: props => `${props.value} is not a valid category for the selected transaction type.`
      }
    },
    amount: {
      type: Number,
      required: [true, 'Please add an amount'],
      min: [0.01, 'Amount must be greater than 0']
    },
    type: {
      type: String,
      required: [true, 'Please specify transaction type (income or expense)'],
      enum: {
        values: ['income', 'expense'],
        message: '{VALUE} is not supported. Must be either income or expense.'
      }
    },
    date: {
      type: Date,
      required: [true, 'Please add a date'],
      default: Date.now,
      index: true // Index for quick sorting and date-range queries
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot be more than 500 characters']
    }
  },
  {
    timestamps: true
  }
);

// Compound index to speed up filtering by user, type, category, and date
transactionSchema.index({ userId: 1, type: 1, category: 1, date: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);

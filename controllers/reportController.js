const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const mongoose = require('mongoose');

// Helper to get start and end dates of the current month
const getCurrentMonthDateRange = () => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  return { startOfMonth, endOfMonth };
};

// @desc    Get financial summary (Total Income, Total Expense, Balance, Savings Rate, and Budget Alert status)
// @route   GET /api/v1/reports/summary
// @access  Private
const getSummary = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { startOfMonth, endOfMonth } = getCurrentMonthDateRange();

    // Aggregation for ALL-TIME and CURRENT MONTH totals
    const summaryData = await Transaction.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: null,
          totalIncome: {
            $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] }
          },
          totalExpense: {
            $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] }
          },
          // Current month totals
          monthIncome: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$type', 'income'] },
                    { $gte: ['$date', startOfMonth] },
                    { $lte: ['$date', endOfMonth] }
                  ]
                },
                '$amount',
                0
              ]
            }
          },
          monthExpense: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$type', 'expense'] },
                    { $gte: ['$date', startOfMonth] },
                    { $lte: ['$date', endOfMonth] }
                  ]
                },
                '$amount',
                0
              ]
            }
          }
        }
      }
    ]);

    // Set defaults if no transaction exists
    const totals = summaryData[0] || {
      totalIncome: 0,
      totalExpense: 0,
      monthIncome: 0,
      monthExpense: 0
    };

    const totalBalance = totals.totalIncome - totals.totalExpense;
    
    // Savings rate = ((Income - Expense) / Income) * 100
    // If Income is 0, savings rate is 0. If it's negative (expenses > income), savings rate is 0 (or negative).
    let savingsRate = 0;
    if (totals.totalIncome > 0) {
      savingsRate = ((totals.totalIncome - totals.totalExpense) / totals.totalIncome) * 100;
      savingsRate = parseFloat(savingsRate.toFixed(2));
      if (savingsRate < 0) savingsRate = 0; // Cap floor at 0 for savings rate display
    }

    // Get user budget
    let budget = await Budget.findOne({ userId });
    if (!budget) {
      // Create a default budget limit of 0 if it doesn't exist
      budget = await Budget.create({ userId, monthlyLimit: 0, alertEnabled: false });
    }

    // Determine if user has exceeded monthly budget
    const budgetExceeded = budget.monthlyLimit > 0 && totals.monthExpense > budget.monthlyLimit;

    res.status(200).json({
      success: true,
      data: {
        allTime: {
          totalIncome: totals.totalIncome,
          totalExpense: totals.totalExpense,
          balance: totalBalance,
          savingsRate
        },
        currentMonth: {
          income: totals.monthIncome,
          expense: totals.monthExpense,
          balance: totals.monthIncome - totals.monthExpense
        },
        budget: {
          limit: budget.monthlyLimit,
          alertEnabled: budget.alertEnabled,
          isExceeded: budgetExceeded,
          spentPercentage: budget.monthlyLimit > 0 
            ? parseFloat(((totals.monthExpense / budget.monthlyLimit) * 100).toFixed(2))
            : 0
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get monthly analytics (income vs expense trends)
// @route   GET /api/v1/reports/monthly
// @access  Private
const getMonthlyAnalytics = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Group transactions by month for the last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const monthlyTrends = await Transaction.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          date: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' }
          },
          income: {
            $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] }
          },
          expense: {
            $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] }
          }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    // Format the result for easy charting
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const formattedData = monthlyTrends.map(item => {
      return {
        month: `${months[item._id.month - 1]} ${item._id.year}`,
        income: item.income,
        expense: item.expense,
        savings: item.income - item.expense
      };
    });

    res.status(200).json({
      success: true,
      data: formattedData
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get category-wise analytics (expense breakdown)
// @route   GET /api/v1/reports/categories
// @access  Private
const getCategoryAnalytics = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { startOfMonth, endOfMonth } = getCurrentMonthDateRange();

    const categoryBreakdown = await Transaction.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          type: 'expense',
          date: { $gte: startOfMonth, $lte: endOfMonth } // Limit to current month
        }
      },
      {
        $group: {
          _id: '$category',
          value: { $sum: '$amount' }
        }
      },
      {
        $project: {
          name: '$_id',
          value: 1,
          _id: 0
        }
      },
      {
        $sort: { value: -1 }
      }
    ]);

    res.status(200).json({
      success: true,
      data: categoryBreakdown
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get budget status details
// @route   GET /api/v1/reports/budget
// @access  Private
const getBudgetStatus = async (req, res, next) => {
  try {
    const userId = req.user._id;
    
    let budget = await Budget.findOne({ userId });
    if (!budget) {
      budget = await Budget.create({ userId, monthlyLimit: 0, alertEnabled: false });
    }

    res.status(200).json({
      success: true,
      data: budget
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update budget settings
// @route   PUT /api/v1/reports/budget
// @access  Private
const updateBudget = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { monthlyLimit, alertEnabled } = req.body;

    let budget = await Budget.findOne({ userId });

    if (budget) {
      budget.monthlyLimit = monthlyLimit !== undefined ? monthlyLimit : budget.monthlyLimit;
      budget.alertEnabled = alertEnabled !== undefined ? alertEnabled : budget.alertEnabled;
      await budget.save();
    } else {
      budget = await Budget.create({
        userId,
        monthlyLimit: monthlyLimit || 0,
        alertEnabled: alertEnabled !== undefined ? alertEnabled : true
      });
    }

    res.status(200).json({
      success: true,
      data: budget
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSummary,
  getMonthlyAnalytics,
  getCategoryAnalytics,
  getBudgetStatus,
  updateBudget
};

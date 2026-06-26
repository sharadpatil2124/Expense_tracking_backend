const express = require('express');
const router = express.Router();
const {
  getSummary,
  getMonthlyAnalytics,
  getCategoryAnalytics,
  getBudgetStatus,
  updateBudget
} = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');
const { budgetValidator } = require('../middleware/validationMiddleware');

// All report and budget endpoints require authentication
router.use(protect);

router.get('/summary', getSummary);
router.get('/monthly', getMonthlyAnalytics);
router.get('/categories', getCategoryAnalytics);

router.route('/budget')
  .get(getBudgetStatus)
  .put(budgetValidator, updateBudget);

module.exports = router;

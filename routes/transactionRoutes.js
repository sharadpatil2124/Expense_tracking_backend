const express = require('express');
const router = express.Router();
const {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction
} = require('../controllers/transactionController');
const { protect } = require('../middleware/authMiddleware');
const { transactionValidator } = require('../middleware/validationMiddleware');

// All transaction endpoints require authentication
router.use(protect);

router.route('/')
  .get(getTransactions)
  .post(transactionValidator, createTransaction);

router.route('/:id')
  .get(getTransactionById)
  .put(transactionValidator, updateTransaction)
  .delete(deleteTransaction);

module.exports = router;

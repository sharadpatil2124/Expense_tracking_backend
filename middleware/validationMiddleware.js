const {
  validateSignup,
  validateLogin,
  validateTransaction,
  validateBudget
} = require('../utils/validators');

const signupValidator = (req, res, next) => {
  const { isValid, errors } = validateSignup(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      error: errors.join('. ')
    });
  }
  next();
};

const loginValidator = (req, res, next) => {
  const { isValid, errors } = validateLogin(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      error: errors.join('. ')
    });
  }
  next();
};

const transactionValidator = (req, res, next) => {
  const { isValid, errors } = validateTransaction(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      error: errors.join('. ')
    });
  }
  next();
};

const budgetValidator = (req, res, next) => {
  const { isValid, errors } = validateBudget(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      error: errors.join('. ')
    });
  }
  next();
};

module.exports = {
  signupValidator,
  loginValidator,
  transactionValidator,
  budgetValidator
};

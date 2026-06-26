const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investment', 'Bonus', 'Other'];
const EXPENSE_CATEGORIES = ['Food', 'Shopping', 'Bills', 'Travel', 'Entertainment', 'Health', 'Education', 'Rent', 'Other'];

const validateSignup = (data) => {
  const errors = [];
  const { name, email, password } = data;

  if (!name || name.trim() === '') {
    errors.push('Name is required');
  } else if (name.length > 50) {
    errors.push('Name cannot exceed 50 characters');
  }

  if (!email || email.trim() === '') {
    errors.push('Email is required');
  } else {
    const emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;
    if (!emailRegex.test(email)) {
      errors.push('Please provide a valid email address');
    }
  }

  if (!password || password.length < 6) {
    errors.push('Password must be at least 6 characters long');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

const validateLogin = (data) => {
  const errors = [];
  const { email, password } = data;

  if (!email || email.trim() === '') {
    errors.push('Email is required');
  }
  if (!password) {
    errors.push('Password is required');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

const validateTransaction = (data) => {
  const errors = [];
  const { title, category, amount, type, date } = data;

  if (!title || title.trim() === '') {
    errors.push('Title is required');
  } else if (title.length > 100) {
    errors.push('Title cannot exceed 100 characters');
  }

  if (!type) {
    errors.push('Transaction type (income/expense) is required');
  } else if (!['income', 'expense'].includes(type)) {
    errors.push('Type must be either income or expense');
  }

  if (amount === undefined || amount === null) {
    errors.push('Amount is required');
  } else {
    const parsedAmount = Number(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      errors.push('Amount must be a positive number greater than 0');
    }
  }

  if (!category || category.trim() === '') {
    errors.push('Category is required');
  } else if (type === 'income' && !INCOME_CATEGORIES.includes(category)) {
    errors.push(`Invalid income category. Choose from: ${INCOME_CATEGORIES.join(', ')}`);
  } else if (type === 'expense' && !EXPENSE_CATEGORIES.includes(category)) {
    errors.push(`Invalid expense category. Choose from: ${EXPENSE_CATEGORIES.join(', ')}`);
  }

  if (date) {
    const parsedDate = new Date(date);
    if (isNaN(parsedDate.getTime())) {
      errors.push('Invalid date format');
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

const validateBudget = (data) => {
  const errors = [];
  const { monthlyLimit } = data;

  if (monthlyLimit === undefined || monthlyLimit === null) {
    errors.push('Monthly limit is required');
  } else {
    const parsedLimit = Number(monthlyLimit);
    if (isNaN(parsedLimit) || parsedLimit < 0) {
      errors.push('Monthly limit must be a positive number or zero');
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

module.exports = {
  validateSignup,
  validateLogin,
  validateTransaction,
  validateBudget
};

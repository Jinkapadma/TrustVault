const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function normalizeString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateEmail(rawEmail) {
  if (typeof rawEmail !== 'string') {
    return { valid: false, error: 'Email address must be a valid string.' };
  }
  const email = rawEmail.trim().toLowerCase();
  if (!email) {
    return { valid: false, error: 'Email address is required.' };
  }
  if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  return { valid: true, email };
}

function validatePassword(rawPassword) {
  if (typeof rawPassword !== 'string' || !rawPassword) {
    return { valid: false, error: 'Password is required.' };
  }
  if (rawPassword.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (rawPassword.length > 128) {
    return { valid: false, error: 'Password must not exceed 128 characters.' };
  }
  if (!/[A-Za-z]/.test(rawPassword) || !/[0-9]/.test(rawPassword)) {
    return { valid: false, error: 'Password must contain at least one letter and one number.' };
  }
  return { valid: true, password: rawPassword };
}

function validateRegisterInput(body = {}) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { valid: false, error: 'Invalid request payload.' };
  }

  const fullName = normalizeString(body.fullName);
  if (typeof body.fullName !== 'string' || !fullName) {
    return { valid: false, error: 'Full name is required.' };
  }
  if (fullName.length < 2 || fullName.length > 100) {
    return { valid: false, error: 'Full name must be between 2 and 100 characters.' };
  }

  const emailCheck = validateEmail(body.email);
  if (!emailCheck.valid) {
    return { valid: false, error: emailCheck.error };
  }

  const passwordCheck = validatePassword(body.password);
  if (!passwordCheck.valid) {
    return { valid: false, error: passwordCheck.error };
  }

  if (body.confirmPassword !== undefined) {
    if (typeof body.confirmPassword !== 'string' || body.confirmPassword !== body.password) {
      return { valid: false, error: 'Passwords do not match.' };
    }
  }

  return {
    valid: true,
    data: {
      fullName,
      email: emailCheck.email,
      password: passwordCheck.password,
    },
  };
}

function validateLoginInput(body = {}) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { valid: false, error: 'Invalid request payload.' };
  }

  const emailCheck = validateEmail(body.email);
  if (!emailCheck.valid) {
    return { valid: false, error: emailCheck.error };
  }

  if (typeof body.password !== 'string' || !body.password) {
    return { valid: false, error: 'Password is required.' };
  }

  if (body.password.length > 128) {
    return { valid: false, error: 'Invalid email or password.' };
  }

  return {
    valid: true,
    data: {
      email: emailCheck.email,
      password: body.password,
    },
  };
}

module.exports = {
  validateRegisterInput,
  validateLoginInput,
};


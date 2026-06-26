const sendEmail = async ({ to, subject, htmlContent }) => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'no-reply@wealthflow.com';
  const senderName = process.env.BREVO_SENDER_NAME || 'WealthFlow Support';

  if (!apiKey) {
    if (process.env.NODE_ENV === 'development') {
      console.log('--------------------------------------------------');
      console.log(`[DEV MODE] Email to: ${to}`);
      console.log(`[DEV MODE] Subject: ${subject}`);
      console.log(`[DEV MODE] HTML Content:`);
      console.log(htmlContent.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
      console.log('--------------------------------------------------');
      return { success: true, devMode: true };
    }
    console.warn('WARNING: BREVO_API_KEY environment variable is not defined. Email will not be sent.');
    throw new Error('Email service configuration missing. Please check BREVO_API_KEY in .env');
  }

  const payload = {
    sender: {
      name: senderName,
      email: senderEmail
    },
    to: [
      {
        email: to
      }
    ],
    subject,
    htmlContent
  };

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Brevo API error response:', data);
      throw new Error(data.message || 'Error sending email via Brevo');
    }

    return data;
  } catch (error) {
    console.error('Error sending email:', error);
    throw error;
  }
};

module.exports = { sendEmail };

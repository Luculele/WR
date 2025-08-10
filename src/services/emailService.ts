import nodemailer from 'nodemailer';
import { logger } from '@/utils/logger';

// Email configuration from environment variables
const emailConfig = {
  host: process.env.EMAIL_HOST,
  port: parseInt(process.env.EMAIL_PORT || '587', 10),
  secure: process.env.EMAIL_PORT === '465', // true for port 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
  from: process.env.EMAIL_FROM || 'no-reply@weatherevolution.ch',
};

// Create reusable transporter
let transporter: nodemailer.Transporter;

/**
 * Initialize the email transporter
 */
function initTransporter() {
  if (!transporter) {
    try {
      transporter = nodemailer.createTransport({
        host: emailConfig.host,
        port: emailConfig.port,
        secure: emailConfig.secure,
        auth: {
          user: emailConfig.auth.user,
          pass: emailConfig.auth.pass,
        },
      });
      logger.info('Email transporter initialized');
    } catch (error: any) {
      logger.error(`Failed to initialize email transporter: ${error.message}`);
      throw new Error('Email service configuration error');
    }
  }
  return transporter;
}

/**
 * Interface for email options
 */
export interface EmailOptions {
  to: string | string[]; // Single email or array of emails
  subject: string;
  text?: string; // Plain text body
  html?: string; // HTML body
  attachments?: {
    filename?: string;
    content?: string | Buffer;
    path?: string;
    contentType?: string;
    cid?: string;
  }[];
}

/**
 * Send an email
 * @param options Email options including recipients, subject, and body
 * @returns Promise resolving to send info
 */
export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; error?: string }> {
  try {
    // Initialize transporter if not already done
    const transport = initTransporter();
    
    // Convert recipients array to comma-separated string if needed
    const recipients = Array.isArray(options.to) ? options.to.join(',') : options.to;
    
    // Send the email
    const info = await transport.sendMail({
      from: emailConfig.from,
      to: recipients,
      subject: options.subject,
      text: options.text,
      html: options.html,
      attachments: options.attachments,
    });
    
    logger.info(`Email sent: ${info.messageId} to ${recipients}`);
    return { success: true };
  } catch (error: any) {
    logger.error(`Error sending email: ${error.message}`);
    return { 
      success: false, 
      error: error.message 
    };
  }
}

/**
 * Send a password reset email
 * @param to Recipient email
 * @param resetToken Reset token
 * @param username User's name
 * @returns Promise resolving to send result
 */
export async function sendPasswordResetEmail(to: string, resetToken: string, username: string): Promise<{ success: boolean; error?: string }> {
  const resetLink = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
      <div style="text-align: center; margin-bottom: 20px;">
        <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/logo.png" alt="Weather Revolution Logo" style="max-width: 200px;">
      </div>
      <h2 style="color: #0f172a;">Reset Your Password</h2>
      <p>Hello ${username},</p>
      <p>We received a request to reset your password for your Weather Revolution account. To reset your password, click the button below:</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetLink}" style="background-color: #0284c7; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold;">Reset Password</a>
      </div>
      <p>If you didn't request this password reset, you can safely ignore this email.</p>
      <p>The link will expire in 1 hour for security reasons.</p>
      <p>Thank you,<br>The Weather Revolution Team</p>
      <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
        <p>This is an automated email, please do not reply.</p>
      </div>
    </div>
  `;
  
  return sendEmail({
    to,
    subject: 'Reset Your Weather Revolution Password',
    html,
    text: `Hello ${username}, we received a request to reset your password. Please visit ${resetLink} to reset your password. If you didn't request this, you can ignore this email. The link will expire in 1 hour.`,
  });
}

/**
 * Send a welcome email after registration
 * @param to Recipient email
 * @param username User's name
 * @returns Promise resolving to send result
 */
export async function sendWelcomeEmail(to: string, username: string): Promise<{ success: boolean; error?: string }> {
  const loginLink = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
      <div style="text-align: center; margin-bottom: 20px;">
        <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/logo.png" alt="Weather Revolution Logo" style="max-width: 200px;">
      </div>
      <h2 style="color: #0f172a;">Welcome to Weather Revolution!</h2>
      <p>Hello ${username},</p>
      <p>Thank you for registering with Weather Revolution. We're excited to have you on board!</p>
      <p>With your new account, you can:</p>
      <ul>
        <li>Track real-time weather data</li>
        <li>Set up custom alerts</li>
        <li>Access historical weather information</li>
        <li>And much more!</li>
      </ul>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${loginLink}" style="background-color: #0284c7; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold;">Get Started</a>
      </div>
      <p>If you have any questions or need assistance, feel free to contact our support team.</p>
      <p>Thank you,<br>The Weather Revolution Team</p>
      <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
        <p>This is an automated email, please do not reply.</p>
      </div>
    </div>
  `;
  
  return sendEmail({
    to,
    subject: 'Welcome to Weather Revolution!',
    html,
    text: `Hello ${username}, thank you for registering with Weather Revolution. We're excited to have you on board! Visit ${loginLink} to get started.`,
  });
}

/**
 * Send a weather alert email
 * @param to Recipient email or emails
 * @param alertType Type of weather alert
 * @param alertMessage Alert message details
 * @param stationName Name of the weather station
 * @returns Promise resolving to send result
 */
export async function sendAlertEmail(
  to: string | string[],
  alertType: string,
  alertMessage: string,
  stationName: string
): Promise<{ success: boolean; error?: string }> {
  const dashboardLink = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/dashboard`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
      <div style="text-align: center; margin-bottom: 20px;">
        <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/logo.png" alt="Weather Revolution Logo" style="max-width: 200px;">
      </div>
      <h2 style="color: #e11d48;">Weather Alert: ${alertType}</h2>
      <p>Important weather alert from Weather Revolution:</p>
      <div style="background-color: #fef2f2; border-left: 4px solid #e11d48; padding: 15px; margin: 20px 0;">
        <p style="font-weight: bold; margin-top: 0;">Station: ${stationName}</p>
        <p style="margin-bottom: 0;">${alertMessage}</p>
      </div>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${dashboardLink}" style="background-color: #0284c7; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold;">View Dashboard</a>
      </div>
      <p>You're receiving this email because you've set up alerts for this weather station.</p>
      <p>Thank you,<br>The Weather Revolution Team</p>
      <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
        <p>This is an automated email, please do not reply.</p>
        <p>To manage your alert preferences, visit your account settings.</p>
      </div>
    </div>
  `;
  
  return sendEmail({
    to,
    subject: `Weather Alert: ${alertType} - ${stationName}`,
    html,
    text: `Weather Alert: ${alertType} from station ${stationName}. ${alertMessage}. Visit ${dashboardLink} for more details.`,
  });
}

/**
 * Send an email verification link after registration
 * @param to Recipient email
 * @param verificationToken Verification token
 * @param username User's name
 * @returns Promise resolving to send result
 */
export async function sendVerificationEmail(to: string, verificationToken: string, username: string): Promise<{ success: boolean; error?: string }> {
  const verificationLink = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/verify-email?token=${verificationToken}`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
      <div style="text-align: center; margin-bottom: 20px;">
        <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/logo.png" alt="Weather Revolution Logo" style="max-width: 200px;">
      </div>
      <h2 style="color: #0f172a;">Verify Your Email Address</h2>
      <p>Hello ${username},</p>
      <p>Thank you for registering with Weather Revolution. Please verify your email address by clicking the button below:</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${verificationLink}" style="background-color: #0284c7; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold;">Verify Email</a>
      </div>
      <p>If you didn't create an account with us, you can safely ignore this email.</p>
      <p>The verification link will expire in 24 hours for security reasons.</p>
      <p>Thank you,<br>The Weather Revolution Team</p>
      <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
        <p>This is an automated email, please do not reply.</p>
      </div>
    </div>
  `;
  
  return sendEmail({
    to,
    subject: 'Verify Your Weather Revolution Email Address',
    html,
    text: `Hello ${username}, thank you for registering with Weather Revolution. Please visit ${verificationLink} to verify your email address. If you didn't create an account with us, you can ignore this email. The verification link will expire in a 24 hours.`,
  });
}

/**
 * Send a contact form email
 * @param name Name of the person sending the message
 * @param email Email of the person sending the message
 * @param subject Subject of the message
 * @param message Content of the message
 * @returns Promise resolving to send result
 */
export async function sendContactFormEmail(
  name: string,
  email: string,
  subject: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  const adminEmail = process.env.ADMIN_EMAIL || 'info@weatherevolution.ch';
  const formattedSubject = subject ? subject : 'New contact form submission';
  
  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
      <div style="text-align: center; margin-bottom: 20px;">
        <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/logo.png" alt="Weather Revolution Logo" style="max-width: 200px;">
      </div>
      <h2 style="color: #0f172a;">New Contact Form Submission</h2>
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; margin: 20px 0; border-radius: 5px;">
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Subject:</strong> ${formattedSubject}</p>
        <p><strong>Message:</strong></p>
        <p style="white-space: pre-line;">${message}</p>
      </div>
      <p>This message was sent from the contact form on the Weather Revolution website.</p>
      <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
        <p>This is an automated email.</p>
      </div>
    </div>
  `;
  
  // Email to admin
  const adminResult = await sendEmail({
    to: adminEmail,
    subject: `Contact Form: ${formattedSubject}`,
    html,
    text: `New contact form submission from ${name} (${email}). Subject: ${formattedSubject}. Message: ${message}`,
  });
  
  // Confirmation email to the sender
  const confirmationHtml = `
    <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
      <div style="text-align: center; margin-bottom: 20px;">
        <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/logo.png" alt="Weather Revolution Logo" style="max-width: 200px;">
      </div>
      <h2 style="color: #0f172a;">We've Received Your Message</h2>
      <p>Hello ${name},</p>
      <p>Thank you for contacting Weather Revolution. We've received your message and will get back to you as soon as possible.</p>
      <p>Here's a copy of your message for your records:</p>
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; margin: 20px 0; border-radius: 5px;">
        <p><strong>Subject:</strong> ${formattedSubject}</p>
        <p><strong>Message:</strong></p>
        <p style="white-space: pre-line;">${message}</p>
      </div>
      <p>Thank you,<br>The Weather Revolution Team</p>
      <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
        <p>This is an automated email, please do not reply.</p>
      </div>
    </div>
  `;
  
  const confirmationResult = await sendEmail({
    to: email,
    subject: 'We\'ve Received Your Message - Weather Revolution',
    html: confirmationHtml,
    text: `Hello ${name}, thank you for contacting Weather Revolution. We've received your message about "${formattedSubject}" and will get back to you as soon as possible.`,
  });
  
  // Return success only if both emails were sent successfully
  if (adminResult.success && confirmationResult.success) {
    return { success: true };
  } else {
    return { 
      success: false, 
      error: adminResult.error || confirmationResult.error 
    };
  }
} 
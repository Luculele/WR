import { NextRequest, NextResponse } from 'next/server';
import { sendContactFormEmail } from '@/services/emailService';
import { logger } from '@/utils/logger';

export async function POST(req: NextRequest) {
  try {
    // Parse the request body
    const data = await req.json();
    const { name, email, subject, message } = data;
    
    // Validate required fields
    if (!name || !email || !message) {
      return NextResponse.json(
        { error: 'Name, email, and message are required fields' },
        { status: 400 }
      );
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Please provide a valid email address' },
        { status: 400 }
      );
    }
    
    // Send the contact form email
    const result = await sendContactFormEmail(name, email, subject, message);
    
    if (result.success) {
      logger.info(`Contact form submission from ${name} (${email})`);
      return NextResponse.json({ success: true });
    } else {
      logger.error(`Failed to send contact form email: ${result.error}`);
      return NextResponse.json(
        { error: 'Failed to send message. Please try again later.' },
        { status: 500 }
      );
    }
    
  } catch (error: any) {
    logger.error(`Contact form error: ${error.message}`);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
} 
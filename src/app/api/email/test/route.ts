import { NextRequest, NextResponse } from 'next/server';
import { sendEmail, EmailOptions } from '@/services/emailService';

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const data = await request.json();
    const { to, subject, text, html } = data;
    
    // Validate required fields
    if (!to || !subject || (!text && !html)) {
      return NextResponse.json(
        { success: false, message: 'Recipients, subject, and message content are required' },
        { status: 400 }
      );
    }
    
    // Prepare email options
    const emailOptions: EmailOptions = {
      to,
      subject,
      text,
      html
    };
    
    // Send the email
    const result = await sendEmail(emailOptions);
    
    if (!result.success) {
      return NextResponse.json(
        { success: false, message: result.error || 'Failed to send email' },
        { status: 500 }
      );
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'Email sent successfully'
    });
  } catch (error: any) {
    console.error('Error in email test API:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Server error' },
      { status: 500 }
    );
  }
} 
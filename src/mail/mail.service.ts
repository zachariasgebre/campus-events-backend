import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter;
  private readonly configured: boolean;

  constructor(config: ConfigService) {
    this.configured = Boolean(config.get<string>('SMTP_HOST'));
    this.transporter = nodemailer.createTransport({
      host: config.get<string>('SMTP_HOST'),
      port: Number(config.get<string>('SMTP_PORT') || 587),
      secure: Number(config.get<string>('SMTP_PORT')) === 465,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
      auth: config.get<string>('SMTP_USER') ? {
        user: config.get<string>('SMTP_USER'),
        pass: config.get<string>('SMTP_PASS'),
      } : undefined,
    });
  }

  async sendEventUpdated(to: string, title: string): Promise<void> {
    if (!this.configured) return;
    await this.transporter.sendMail({
      from: this.configFrom(),
      to,
      subject: 'Your campus event was updated',
      text: `An administrator updated your event: ${title}`,
      html: `<p>An administrator updated your event: <strong>${this.escapeHtml(title)}</strong></p>`,
    });
  }

  isConfigured(): boolean {
    return this.configured;
  }

  logFailure(error: unknown): void {
    this.logger.error('Could not send event update notification', error instanceof Error ? error.stack : String(error));
  }

  private configFrom(): string {
    return process.env.SMTP_FROM || process.env.SMTP_USER || 'Campus Events <no-reply@localhost>';
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
  }
}

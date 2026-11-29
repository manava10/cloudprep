package com.cloudprep.email;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

/**
 * Sends transactional emails through SMTP (Gmail by default).
 * When {@code app.mail.enabled=false} nothing is sent and the link is written to the log instead,
 * so you can develop without any email setup.
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final boolean enabled;
    private final String from;

    public EmailService(ObjectProvider<JavaMailSender> mailSender,
                        @Value("${app.mail.enabled}") boolean enabled,
                        @Value("${app.mail.from}") String from) {
        this.mailSender = mailSender;
        this.enabled = enabled;
        this.from = from;
    }

    @Async
    public void sendVerificationEmail(String to, String name, String link) {
        String html = layout(
                "Verify your email",
                "Hi " + HtmlUtils.htmlEscape(name) + ",",
                "Thanks for signing up for CloudPrep. Confirm your email address to start taking free AWS mock tests. "
                        + "This link expires in 24 hours.",
                "Verify email", link);
        send(to, "Verify your CloudPrep account", html, link);
    }

    @Async
    public void sendPasswordResetEmail(String to, String name, String link) {
        String html = layout(
                "Reset your password",
                "Hi " + HtmlUtils.htmlEscape(name) + ",",
                "We received a request to reset your CloudPrep password. This link expires in 1 hour. "
                        + "If you didn't ask for this, you can ignore this email.",
                "Reset password", link);
        send(to, "Reset your CloudPrep password", html, link);
    }

    private void send(String to, String subject, String html, String link) {
        if (!enabled) {
            log.info("[MAIL DISABLED] To: {} | Subject: {} | Link: {}", to, subject, link);
            return;
        }
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) {
            log.warn("Mail is enabled but no JavaMailSender is configured. Link for {}: {}", to, link);
            return;
        }
        try {
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(from);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            sender.send(message);
            log.info("Sent '{}' email to {}", subject, to);
        } catch (Exception e) {
            // Never fail the request because of email; the user can press "resend".
            log.error("Failed to send email to {}: {}. Link: {}", to, e.getMessage(), link);
        }
    }

    private String layout(String title, String greeting, String body, String buttonText, String link) {
        String safeLink = HtmlUtils.htmlEscape(link);
        return """
                <!doctype html>
                <html><body style="margin:0;background:#f4f6fa;font-family:Segoe UI,Arial,sans-serif;color:#0f172a">
                  <table width="100%%" cellpadding="0" cellspacing="0" style="padding:32px 12px">
                    <tr><td align="center">
                      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:14px;overflow:hidden">
                        <tr><td style="background:#1a2151;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:700">
                          CloudPrep
                        </td></tr>
                        <tr><td style="padding:28px">
                          <h1 style="margin:0 0 16px;font-size:22px">%s</h1>
                          <p style="margin:0 0 12px">%s</p>
                          <p style="margin:0 0 24px;line-height:1.6;color:#334155">%s</p>
                          <a href="%s" style="display:inline-block;background:#2b47d8;color:#ffffff;text-decoration:none;
                             font-weight:700;padding:12px 22px;border-radius:8px">%s</a>
                          <p style="margin:24px 0 0;font-size:12px;color:#64748b;word-break:break-all">
                            Or paste this link into your browser:<br>%s</p>
                        </td></tr>
                      </table>
                      <p style="font-size:12px;color:#94a3b8;margin-top:16px">
                        CloudPrep is a free, unofficial practice platform and is not affiliated with Amazon Web Services.</p>
                    </td></tr>
                  </table>
                </body></html>
                """.formatted(title, greeting, body, safeLink, buttonText, safeLink);
    }
}

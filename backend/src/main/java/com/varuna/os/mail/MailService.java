package com.varuna.os.mail;

import com.varuna.os.config.AppProperties;
import com.varuna.os.request.ServiceRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MailService {
    private static final Logger log = LoggerFactory.getLogger(MailService.class);
    private final ObjectProvider<JavaMailSender> senderProvider;
    private final AppProperties props;

    public MailService(ObjectProvider<JavaMailSender> senderProvider, AppProperties props) {
        this.senderProvider = senderProvider;
        this.props = props;
    }

    public void sendRequestEmail(ServiceRequest request, String subject, String body) {
        if (request.getContactEmail() == null || request.getContactEmail().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "This customer did not provide an email address. Contact them via WhatsApp or phone.");
        }
        sendGeneric(request.getContactEmail(), subject, body);
    }

    /** Sends an instant internal notification to the Varuna desk when a website lead arrives. Never fails the request. */
    public void sendLeadAlertQuietly(ServiceRequest r) {
        if (!props.getMail().isEnabled()) return;
        String deskInbox = firstNonBlank(props.getMail().getAlertTo(), props.getMail().getReplyTo(), props.getMail().getFrom());
        if (deskInbox == null) return;
        try {
            String body = "New website enquiry received on Varuna Desk:\n\n"
                    + "Reference: " + r.getReferenceNo() + "\n"
                    + "Service: " + r.getServiceType() + "\n"
                    + "Name: " + r.getContactName() + "\n"
                    + "Phone / WhatsApp: " + (r.getContactPhone() == null ? "—" : r.getContactPhone()) + "\n"
                    + "Email: " + (r.getContactEmail() == null ? "Not provided" : r.getContactEmail()) + "\n"
                    + "Location: " + (r.getContactLocation() == null ? "—" : r.getContactLocation()) + "\n"
                    + "Page: " + (r.getSourcePage() == null ? "—" : r.getSourcePage()) + "\n\n"
                    + "Message:\n" + r.getDescription();
            sendGeneric(deskInbox, "[NEW LEAD] " + r.getReferenceNo() + " — " + r.getContactName(), body);
        } catch (Exception ex) {
            log.warn("Could not dispatch staff alert email for {}: {}", r.getReferenceNo(), ex.getMessage());
        }
    }

    /** Sends from the configured Varuna mailbox; it never impersonates the customer. */
    public void sendGeneric(String recipient, String subject, String body) {
        String from = props.getMail().getFrom();
        if (!props.getMail().isEnabled() || from == null || from.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Email delivery is not configured. Add the Varuna mailbox SMTP settings first.");
        }
        JavaMailSender sender = senderProvider.getIfAvailable();
        if (sender == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "SMTP mail service is unavailable.");
        }
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setFrom(from.trim());
        msg.setTo(recipient);
        msg.setSubject(subject);
        msg.setText(body + "\n\n—\nVaruna Coordination Desk\n+91 93355 66600\n"
                + "5, Tulsiani Plaza, M.G. Marg, Civil Lines, Prayagraj – 211001, India");
        String replyTo = props.getMail().getReplyTo();
        if (replyTo != null && !replyTo.isBlank()) msg.setReplyTo(replyTo.trim());
        sender.send(msg);
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return null;
    }
}

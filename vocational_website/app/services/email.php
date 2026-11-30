<?php
declare(strict_types=1);

function portal_smtp_read_response($socket, array $expectedCodes): string
{
    $response = '';
    do {
        $line = fgets($socket, 515);
        if ($line === false) {
            $metadata = stream_get_meta_data($socket);
            throw new RuntimeException(
                !empty($metadata['timed_out']) ? 'The email server timed out.' : 'The email server closed the connection.'
            );
        }
        $response = $line;
    } while (strlen($line) >= 4 && $line[3] === '-');

    $code = (int) substr($response, 0, 3);
    if (!in_array($code, $expectedCodes, true)) {
        throw new RuntimeException('The email server rejected the message (SMTP ' . $code . ').');
    }

    return $response;
}

function portal_smtp_write($socket, string $data): void
{
    $offset = 0;
    $length = strlen($data);
    while ($offset < $length) {
        $written = fwrite($socket, substr($data, $offset));
        if ($written === false || $written === 0) {
            throw new RuntimeException('Could not send data to the email server.');
        }
        $offset += $written;
    }
}

function portal_smtp_command($socket, string $command, array $expectedCodes): string
{
    portal_smtp_write($socket, $command . "\r\n");
    return portal_smtp_read_response($socket, $expectedCodes);
}

function portal_log_email_error(Throwable $exception, string $context): void
{
    $message = str_replace(["\r", "\n"], ' ', $exception->getMessage());
    error_log($context . ' email delivery failed: ' . $message);
}

function portal_smtp_send_message($socket, string $message): void
{
    portal_smtp_write($socket, $message . "\r\n");
    portal_smtp_read_response($socket, [250]);
    portal_smtp_write($socket, "QUIT\r\n");
}

function portal_email_is_configured(): bool
{
    $username = trim((string) getenv('GMAIL_USER'));
    $password = trim((string) getenv('GMAIL_APP_PASSWORD'));
    $from = trim((string) (getenv('MAIL_FROM') ?: $username));

    return $username !== '' && $password !== ''
        && filter_var($username, FILTER_VALIDATE_EMAIL) !== false
        && filter_var($from, FILTER_VALIDATE_EMAIL) !== false;
}

function portal_send_text_email(string $recipient, string $subjectText, string $body): void
{
    $username = trim((string) getenv('GMAIL_USER'));
    $password = trim((string) getenv('GMAIL_APP_PASSWORD'));
    $from = trim((string) (getenv('MAIL_FROM') ?: $username));
    if (!portal_email_is_configured()
        || !filter_var($from, FILTER_VALIDATE_EMAIL) || !filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
        throw new RuntimeException('Email delivery is not configured correctly.');
    }

    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'peer_name' => 'smtp.gmail.com',
        ],
    ]);
    $socket = stream_socket_client(
        'tcp://smtp.gmail.com:587',
        $errorNumber,
        $errorMessage,
        20,
        STREAM_CLIENT_CONNECT,
        $context
    );
    if ($socket === false) {
        throw new RuntimeException('Could not connect to the Gmail email server.');
    }

    stream_set_timeout($socket, 20);
    try {
        portal_smtp_read_response($socket, [220]);
        portal_smtp_command($socket, 'EHLO vocational-portal.local', [250]);
        portal_smtp_command($socket, 'STARTTLS', [220]);
        if (stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) !== true) {
            throw new RuntimeException('Could not establish a secure connection to the Gmail email server.');
        }
        portal_smtp_command($socket, 'EHLO vocational-portal.local', [250]);
        portal_smtp_command($socket, 'AUTH LOGIN', [334]);
        portal_smtp_command($socket, base64_encode($username), [334]);
        portal_smtp_command($socket, base64_encode($password), [235]);
        portal_smtp_command($socket, 'MAIL FROM:<' . $from . '>', [250]);
        portal_smtp_command($socket, 'RCPT TO:<' . $recipient . '>', [250, 251]);
        portal_smtp_command($socket, 'DATA', [354]);

        $subject = '=?UTF-8?B?' . base64_encode($subjectText) . '?=';
        $body = quoted_printable_encode($body);
        $body = preg_replace('/(?m)^\./', '..', $body) ?? $body;
        $message = "From: Vocational Portal <{$from}>\r\n"
            . "To: <{$recipient}>\r\n"
            . "Subject: {$subject}\r\n"
            . "MIME-Version: 1.0\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: quoted-printable\r\n"
            . "\r\n{$body}\r\n.";
        portal_smtp_send_message($socket, $message);
    } finally {
        fclose($socket);
    }
}

function portal_send_password_reset_email(
    string $recipient,
    string $fullName,
    string $resetUrl,
    string $resetCode
): void {
    $safeName = trim(preg_replace('/[\r\n]+/', ' ', $fullName) ?? '');
    $greeting = $safeName !== '' ? 'Hello ' . $safeName . ',' : 'Hello,';
    portal_send_text_email(
        $recipient,
        'Reset your Vocational Portal password',
        $greeting . "\r\n\r\n"
            . "We received a request to reset the password for your Vocational Portal account.\r\n"
            . "Use this one-time link within 30 minutes to choose a new password:\r\n\r\n"
            . $resetUrl . "\r\n\r\n"
            . "Or enter this 8-digit reset code with your account email on the password recovery page:\r\n"
            . $resetCode . "\r\n\r\n"
            . "The link and code can each be used once. If you did not request this change, ignore this email.\r\n"
    );
}

function portal_send_announcement_email(
    string $recipient,
    string $fullName,
    string $title,
    string $body
): void {
    $safeName = trim(preg_replace('/[\r\n]+/', ' ', $fullName) ?? '');
    $greeting = $safeName !== '' ? 'Hello ' . $safeName . ',' : 'Hello,';
    portal_send_text_email(
        $recipient,
        'Vocational Portal notice: ' . $title,
        $greeting . "\r\n\r\n"
            . $title . "\r\n\r\n"
            . $body . "\r\n\r\n"
            . "This notice is also available in your Vocational Portal messages.\r\n"
    );
}

function portal_send_email_change_code(string $recipient, string $fullName, string $code): void
{
    $safeName = trim(preg_replace('/[\r\n]+/', ' ', $fullName) ?? '');
    $greeting = $safeName !== '' ? 'Hello ' . $safeName . ',' : 'Hello,';
    portal_send_text_email(
        $recipient,
        'Verify your new Vocational Portal email',
        $greeting . "\r\n\r\n"
            . "Use this one-time code to confirm your new email address:\r\n"
            . $code . "\r\n\r\n"
            . "The code expires in 30 minutes and can be used once. If you did not request this change, ignore this email.\r\n"
    );
}

function portal_password_reset_url(string $token): string
{
    $baseUrl = rtrim(trim((string) (getenv('APP_BASE_URL') ?: 'http://localhost/vocational_website')), '/');
    $parts = parse_url($baseUrl);
    if (!is_array($parts) || !in_array($parts['scheme'] ?? '', ['http', 'https'], true)
        || empty($parts['host']) || isset($parts['user']) || isset($parts['pass'])
        || isset($parts['query']) || isset($parts['fragment'])) {
        throw new RuntimeException('APP_BASE_URL must be a valid HTTP or HTTPS site URL.');
    }

    return $baseUrl . '/reset?token=' . rawurlencode($token);
}

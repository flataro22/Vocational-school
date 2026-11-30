<?php
declare(strict_types=1);

final class PortalDataException extends RuntimeException
{
    public int $statusCode;

    public function __construct(string $message, int $statusCode = 400)
    {
        $this->statusCode = $statusCode;
        parent::__construct($message);
    }
}

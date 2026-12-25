<?php

// Blank values in .env must fall back to safe defaults: (int) '' is 0, which
// would silently disable issuance or produce zero-second grants.
return [
    'app_id' => trim((string) env('AGORA_APP_ID')),
    'certificate' => trim((string) env('AGORA_APP_CERTIFICATE')),
    'limit' => (int) env('AGORA_MONTHLY_MINUTE_LIMIT'),
    'enabled' => filter_var(env('AGORA_ENABLED', false), FILTER_VALIDATE_BOOL),
    'ttl' => ((int) env('AGORA_TOKEN_EXPIRATION')) ?: 3600,
];

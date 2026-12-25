<?php

return [
    'app_id' => env('AGORA_APP_ID'),
    'certificate' => env('AGORA_APP_CERTIFICATE'),
    'limit' => (int) env('AGORA_MONTHLY_MINUTE_LIMIT'),
    'enabled' => env('AGORA_ENABLED', false),
    'ttl' => (int) env('AGORA_TOKEN_EXPIRATION', 3600),
];

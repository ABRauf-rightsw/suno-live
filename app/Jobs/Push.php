<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class Push implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(public int $userId, public string $topic) {}

    public function handle(): void
    {
        $path = config('services.firebase.file');
        if (! $path) {
            return;
        }
        $devices = DB::table('devices')->join('personal_access_tokens as t', 'devices.session_id', '=', 't.id')->join('users', 'users.id', '=', 'devices.user_id')->where('users.status', 'active')->where('t.expires_at', '>', now())->where('devices.user_id', $this->userId)->get(['devices.id', 'devices.token']);
        if ($devices->isEmpty()) {
            return;
        }
        $account = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        $access = Cache::remember('fcm.'.$account['project_id'], 3000, function () use ($account) {
            $encode = fn ($s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
            $endpoint = 'https://oauth2.googleapis.com/token';
            $claims = ['iss' => $account['client_email'], 'aud' => $endpoint, 'scope' => 'https://www.googleapis.com/auth/firebase.messaging', 'iat' => time(), 'exp' => time() + 3600];
            $body = $encode(json_encode(['alg' => 'RS256', 'typ' => 'JWT'])).'.'.$encode(json_encode($claims));
            if (! openssl_sign($body, $signature, $account['private_key'], OPENSSL_ALGO_SHA256)) {
                throw new \RuntimeException('Signing failed');
            }
            $response = Http::asForm()->timeout(10)->post($endpoint, ['grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion' => $body.'.'.$encode($signature)]);
            if (! $response->successful()) {
                throw new \RuntimeException('Firebase authorization failed');
            }

            return $response->json('access_token');
        });
        foreach ($devices as $device) {
            $response = Http::withToken($access)->timeout(10)->post('https://fcm.googleapis.com/v1/projects/'.$account['project_id'].'/messages:send', ['message' => ['token' => Crypt::decryptString($device->token), 'notification' => ['title' => 'Suno Live', 'body' => $this->topic === 'call' ? 'Incoming voice call' : 'You have a new message.']]]);
            if ($response->json('error.details.0.errorCode') === 'UNREGISTERED') {
                DB::table('devices')->whereId($device->id)->delete();
            } elseif (! $response->successful()) {
                throw new \RuntimeException('Firebase delivery failed');
            }
        }
    }
}

<?php

namespace App\Services;

use AccessToken2;
use App\Models\Room;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use ServiceRtc;

class Agora
{
    /** Longest grant, in seconds. Short grants bound stale publishing rights. */
    public const MAX_TTL = 120;

    /**
     * Configuration problems that block issuance, named by environment variable.
     * Values are never included, so the list is safe to log or return.
     */
    public static function problems(): array
    {
        $problems = [];
        if (! config('agora.enabled')) {
            $problems[] = 'AGORA_ENABLED must be true';
        }
        if (! preg_match('/^[a-f0-9]{32}$/i', (string) config('agora.app_id'))) {
            $problems[] = 'AGORA_APP_ID must be the 32-character App ID';
        }
        if (! preg_match('/^[a-f0-9]{32}$/i', (string) config('agora.certificate'))) {
            $problems[] = 'AGORA_APP_CERTIFICATE must be the 32-character primary certificate';
        }
        if (config('agora.limit') <= 0) {
            $problems[] = 'AGORA_MONTHLY_MINUTE_LIMIT must be a positive number';
        }

        return $problems;
    }

    /** Agora channel names allow at most 64 bytes; 48 hex characters stay well inside. */
    public static function channel(int $roomId): string
    {
        return substr(hash_hmac('sha256', "suno-$roomId", config('app.key')), 0, 48);
    }

    public function issue(User $user, int $id): array
    {
        require_once base_path('third_party/agora/AccessToken2.php');
        if ($problems = self::problems()) {
            Log::warning('Agora token refused: voice is not configured.', ['problems' => $problems, 'config_cached' => app()->configurationIsCached()]);
            abort(response()->json([
                'message' => 'Voice is not configured on the server yet.',
                'code' => 'voice_not_configured',
                'problems' => $problems,
            ], 503));
        }
        $appId = config('agora.app_id');
        $secret = config('agora.certificate');

        return DB::transaction(function () use ($user, $id, $appId, $secret) {
            $room = Room::lockForUpdate()->findOrFail($id);
            Gate::forUser($user)->authorize('view', $room);
            $call = $room->kind === 'call';
            abort_unless($room->kind === 'room' || ($call && $room->members()->where('accepted', true)->count() === 2 && DB::table('settings')->whereName('calls')->value('value')), 403, 'Voice is not available in this conversation.');
            abort_if($room->closed_at, 410, 'This room has ended.');
            $member = $room->members()->where('user_id', $user->id)->firstOrFail();
            $member->update(['seen_at' => now()]);
            $publisher = $call || ($member->seat !== null && ! $member->muted);
            abort_unless(DB::table('settings')->whereName('voice')->lockForUpdate()->value('value'), 503, 'Voice is turned off by an administrator.');
            $now = now()->startOfSecond();
            $active = DB::table('agora_sessions')->where('user_id', $user->id)->where('ends_at', '>', $now)->lockForUpdate()->first();
            if ($active && $active->room_id !== $id) {
                $wait = max(1, strtotime($active->ends_at) - $now->timestamp);
                abort(response()->json(['message' => "Your previous room is still closing. Try again in $wait seconds.", 'retry_after' => $wait], 409, ['Retry-After' => $wait]));
            }
            // Bound stale publishing rights and reserve the entire grant before signing.
            $ttl = min(self::MAX_TTL, config('agora.ttl'), $now->copy()->addMonthNoOverflow()->startOfMonth()->timestamp - $now->timestamp);
            abort_if($ttl < 30, 503, 'Retry in 30 seconds.');
            $overlap = $active ? max(0, strtotime($active->ends_at) - $now->timestamp) : 0;
            $seconds = max(0, $ttl - $overlap);
            $used = DB::table('agora_sessions')->where('starts_at', '>=', $now->copy()->startOfMonth())->sum('seconds');
            abort_if($used + $seconds > config('agora.limit') * 60, 429, 'Voice allowance reached for this month.');
            if ($active) {
                DB::table('agora_sessions')->whereId($active->id)->update(['ends_at' => $now]);
            }
            DB::table('agora_sessions')->insert(['room_id' => $id, 'user_id' => $user->id, 'publisher' => $publisher, 'starts_at' => $now, 'ends_at' => $now->copy()->addSeconds($ttl), 'seconds' => $seconds]);
            $channel = self::channel($id);
            $uid = $user->suno_id;
            $builder = new AccessToken2($appId, $secret, $ttl);
            $service = new ServiceRtc($channel, (string) $uid);
            $service->addPrivilege(ServiceRtc::PRIVILEGE_JOIN_CHANNEL, $ttl);
            if ($publisher) {
                $service->addPrivilege(ServiceRtc::PRIVILEGE_PUBLISH_AUDIO_STREAM, $ttl);
            }
            $builder->addService($service);
            $token = $builder->build();
            abort_unless($token, 503, 'Could not sign a voice token.');

            return compact('appId', 'uid', 'channel', 'publisher', 'ttl', 'token');
        }, 3);
    }

    /**
     * End the user's live grant for a room so another room can be joined at once,
     * and return the unused reservation to the monthly allowance. The signed token
     * itself stays valid at Agora until it expires (at most MAX_TTL seconds).
     */
    public function release(User $user, int $id): void
    {
        $now = now()->startOfSecond();
        DB::transaction(function () use ($user, $id, $now) {
            $active = DB::table('agora_sessions')->where('user_id', $user->id)->where('room_id', $id)->where('ends_at', '>', $now)->lockForUpdate()->first();
            if (! $active) {
                return;
            }
            $unused = max(0, strtotime($active->ends_at) - $now->timestamp);
            DB::table('agora_sessions')->whereId($active->id)->update(['ends_at' => $now, 'seconds' => max(0, $active->seconds - $unused)]);
        });
    }
}

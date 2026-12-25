<?php

namespace App\Services;

use AccessToken2;
use App\Models\Room;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use ServiceRtc;

class Agora
{
    public function issue(User $user, int $id): array
    {
        require_once base_path('third_party/agora/AccessToken2.php');
        $appId = config('agora.app_id');
        $secret = config('agora.certificate');
        abort_unless(config('agora.enabled') && preg_match('/^[a-f0-9]{32}$/i', (string) $appId) && preg_match('/^[a-f0-9]{32}$/i', (string) $secret) && config('agora.limit') > 0, 503, 'Voice requires server configuration.');

        return DB::transaction(function () use ($user, $id, $appId, $secret) {
            $room = Room::lockForUpdate()->findOrFail($id);
            Gate::forUser($user)->authorize('view', $room);
            $call = $room->kind === 'call';
            abort_unless($room->kind === 'room' || ($call && $room->members()->where('accepted', true)->count() === 2 && DB::table('settings')->whereName('calls')->value('value')), 403);
            $member = $room->members()->where('user_id', $user->id)->firstOrFail();
            $member->update(['seen_at' => now()]);
            $publisher = $call || ($member->seat !== null && ! $member->muted);
            abort_unless(DB::table('settings')->whereName('voice')->lockForUpdate()->value('value'), 503, 'Voice disabled.');
            $now = now()->startOfSecond();
            $active = DB::table('agora_sessions')->where('user_id', $user->id)->where('ends_at', '>', $now)->lockForUpdate()->first();
            abort_if($active && $active->room_id !== $id, 409, 'Wait for your previous audio grant to expire.');
            // Bound stale publishing rights and reserve the entire grant before signing.
            $ttl = min(120, config('agora.ttl'), $now->copy()->addMonthNoOverflow()->startOfMonth()->timestamp - $now->timestamp);
            abort_if($ttl < 30, 503, 'Retry in 30 seconds.');
            $overlap = $active ? max(0, strtotime($active->ends_at) - $now->timestamp) : 0;
            $seconds = max(0, $ttl - $overlap);
            $used = DB::table('agora_sessions')->where('starts_at', '>=', $now->copy()->startOfMonth())->sum('seconds');
            abort_if($used + $seconds > config('agora.limit') * 60, 429, 'Voice allowance reached.');
            if ($active) {
                DB::table('agora_sessions')->whereId($active->id)->update(['ends_at' => $now]);
            }
            DB::table('agora_sessions')->insert(['room_id' => $id, 'user_id' => $user->id, 'publisher' => $publisher, 'starts_at' => $now, 'ends_at' => $now->copy()->addSeconds($ttl), 'seconds' => $seconds]);
            $channel = hash_hmac('sha256', "suno-$id", config('app.key'));
            $uid = $user->suno_id;
            $builder = new AccessToken2($appId, $secret, $ttl);
            $service = new ServiceRtc($channel, (string) $uid);
            $service->addPrivilege(ServiceRtc::PRIVILEGE_JOIN_CHANNEL, $ttl);
            if ($publisher) {
                $service->addPrivilege(ServiceRtc::PRIVILEGE_PUBLISH_AUDIO_STREAM, $ttl);
            }
            $builder->addService($service);
            $token = $builder->build();
            abort_unless($token, 503);

            return compact('appId', 'uid', 'channel', 'publisher', 'ttl', 'token');
        }, 3);
    }
}

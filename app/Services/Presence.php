<?php

namespace App\Services;

use App\Events\Changed;
use App\Models\Room;
use Illuminate\Support\Facades\DB;

class Presence
{
    public function prune(): void
    {
        $cutoff = now()->subMinutes(3);
        Room::whereNull('closed_at')->whereIn('kind', ['room', 'call'])
            ->where(function ($q) use ($cutoff) {
                $q->whereHas('members', fn ($m) => $m->where('seen_at', '<', $cutoff))
                    ->orWhere(fn ($query) => $query->whereKind('call')->where('created_at', '<', now()->subMinute())->whereHas('members', fn ($m) => $m->where('accepted', false)));
            })->select('id')->chunkById(100, function ($rooms) use ($cutoff) {
                foreach ($rooms as $candidate) {
                    DB::transaction(function () use ($candidate, $cutoff) {
                        $room = Room::whereNull('closed_at')->lockForUpdate()->find($candidate->id);
                        if (! $room) {
                            return;
                        }
                        $stale = $room->members()->where('seen_at', '<', $cutoff)->lockForUpdate()->pluck('user_id');
                        $missed = $room->kind === 'call' && $room->created_at->lt(now()->subMinute()) && $room->members()->where('accepted', false)->exists();
                        if (! $missed && $stale->isEmpty()) {
                            return;
                        }
                        if ($missed) {
                            Changed::notifyMembers($room, $room->owner_id, 'Missed call');
                        }Changed::room($room);
                        if ($room->kind === 'call' || $stale->contains($room->owner_id)) {
                            $room->update(['closed_at' => now()]);
                        } else {
                            $room->members()->whereIn('user_id', $stale)->delete();
                        }
                    }, 3);
                }
            });
    }
}

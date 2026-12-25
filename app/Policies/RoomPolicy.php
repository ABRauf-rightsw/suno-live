<?php

namespace App\Policies;

use App\Models\Room;
use App\Models\User;

class RoomPolicy
{
    public function view(User $user, Room $room): bool
    {
        return ! $room->closed_at && $room->owner->status === 'active' && $room->members()->where('user_id', $user->id)->where('accepted', true)->exists() && ! $room->members()->whereIn('user_id', $user->blocked())->exists();
    }

    public function moderate(User $user, Room $room): bool
    {
        return $room->owner_id === $user->id || $room->members()->where('user_id', $user->id)->where('moderator', true)->exists();
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class Room extends Model
{
    protected $hidden = ['password', 'pair'];

    protected $guarded = ['id'];

    protected $appends = ['private'];

    protected static function booted(): void
    {
        static::updated(function (Room $room) {
            if ($room->wasChanged('closed_at') && $room->closed_at) {
                DB::table('room_bookmarks')->whereRoomId($room->id)->delete();
            }
        });
    }

    public function getPrivateAttribute()
    {
        return (bool) $this->password;
    }

    public function owner()
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function members()
    {
        return $this->hasMany(Participant::class)->where('banned', false);
    }
}

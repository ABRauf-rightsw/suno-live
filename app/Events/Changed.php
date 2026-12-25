<?php

namespace App\Events;

use App\Jobs\Push;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Support\Facades\DB;

class Changed implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    /** @param array<string, scalar> $detail Small public payload for the client, e.g. which gift to animate. */
    public function __construct(public int $recipient, public string $topic, public int $id, public array $detail = []) {}

    public function broadcastOn()
    {
        return new PrivateChannel('user.'.$this->recipient);
    }

    public function broadcastAs()
    {
        return 'changed';
    }

    public static function notifyMembers($room, int $except, string $topic)
    {
        foreach ($room->members()->where('user_id', '!=', $except)->whereNotIn('user_id', DB::table('conversation_mutes')->whereRoomId($room->id)->select('user_id'))->pluck('user_id') as $id) {
            DB::table('notices')->insert(['user_id' => $id, 'topic' => $topic, 'subject' => $room->id]);
            if (config('services.firebase.file')) {
                Push::dispatch($id, $topic)->afterCommit();
            }
        }
    }

    public static function room($room, string $topic = 'room', array $detail = [])
    {
        foreach ($room->members()->pluck('user_id') as $uid) {
            event(new self($uid, $topic, $room->id, $detail));
        }
    }
}

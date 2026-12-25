<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\Presence;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ConversationTest extends TestCase
{
    use DatabaseTransactions;

    public function test_membership_controls_message_images_and_pins()
    {
        Storage::fake('local');
        [$owner,$peer,$other] = User::factory(3)->create();
        $id = $this->actingAs($owner)->postJson('/api/v1/rooms', ['kind' => 'group', 'name' => 'Suno Tea', 'peers' => [$peer->id]])->assertCreated()->json('id');
        $url = "/api/v1/conversations/$id/image";
        $this->postJson($url, ['image' => UploadedFile::fake()->image('shot.png')])->assertNoContent();
        $message = DB::table('messages')->whereRoomId($id)->first();
        $this->getJson('/api/v1/rooms?inbox=1&q=Suno')->assertOk()->assertJsonPath('data.0.unread', 0);
        $this->actingAs($other)->getJson("$url/$message->id")->assertForbidden();
        $this->actingAs($peer)->getJson("$url/$message->id")->assertOk();
        $this->getJson('/api/v1/rooms?inbox=1')->assertJsonPath('data.0.unread', 1);
        $this->postJson("/api/v1/rooms/$id/read")->assertNoContent();
        $this->getJson('/api/v1/rooms?inbox=1')->assertJsonPath('data.0.unread', 0);
        $this->postJson("/api/v1/groups/$id/manage", ['action' => 'pin', 'message_id' => $message->id])->assertForbidden();
        $this->putJson("/api/v1/bookmarks/$id")->assertNoContent();
        $this->actingAs($owner)->postJson("/api/v1/groups/$id/manage", ['action' => 'pin', 'message_id' => $message->id])->assertNoContent();
        $this->getJson("/api/v1/rooms/$id")->assertJsonPath('pinned', 'Image');
        $this->postJson("/api/v1/groups/$id/manage", ['action' => 'remove', 'user_id' => $peer->id])->assertNoContent();
        $this->assertDatabaseMissing('room_bookmarks', ['room_id' => $id, 'user_id' => $peer->id]);
        $this->actingAs($peer)->getJson("$url/$message->id")->assertForbidden();
        $this->getJson("/api/v1/rooms/$id/messages?q=Image")->assertForbidden();
    }

    public function test_personal_bookmarks_and_message_search()
    {
        [$a,$b,$c] = User::factory(3)->create();
        $id = $this->actingAs($a)->postJson('/api/v1/rooms', ['kind' => 'group', 'name' => 'Book club', 'peers' => [$b->id]])->assertCreated()->json('id');
        $url = "/api/v1/bookmarks/$id";
        $messages = "/api/v1/rooms/$id/messages?q=%25";
        $this->actingAs($c)->putJson($url)->assertForbidden();
        $this->getJson($messages)->assertForbidden();
        DB::table('messages')->insert([['room_id' => $id, 'user_id' => $a->id, 'body' => '100%'], ['room_id' => $id, 'user_id' => $a->id, 'body' => 'Done']]);
        $this->actingAs($b)->putJson($url)->assertNoContent();
        $this->putJson($url)->assertNoContent();
        $this->getJson($messages)->assertOk()->assertJsonCount(1)->assertJsonPath('0.body', '100%');
        $this->getJson('/api/v1/rooms?inbox=1&saved=1&unread=1')->assertOk()->assertJsonPath('data.0.preview', 'Done')->assertJsonPath('data.0.bookmarked', 1);
        $first = DB::table('messages')->whereRoomId($id)->min('id');
        $this->postJson("/api/v1/rooms/$id/read", ['through' => $first])->assertNoContent();
        $this->getJson('/api/v1/rooms?inbox=1&unread=1')->assertJsonPath('data.0.unread', 1);
        $this->postJson("/api/v1/rooms/$id/read")->assertNoContent();
        $this->postJson("/api/v1/rooms/$id/read", ['through' => $first])->assertNoContent();
        $this->getJson('/api/v1/rooms?inbox=1&unread=1')->assertJsonCount(0, 'data');
        $this->actingAs($a)->getJson('/api/v1/rooms?inbox=1&saved=1')->assertJsonCount(0, 'data');
        $this->actingAs($b)->deleteJson($url)->assertNoContent();
        $this->getJson('/api/v1/rooms?inbox=1&saved=1')->assertJsonCount(0, 'data');
    }

    public function test_saved_rooms_do_not_grant_membership()
    {
        [$a,$b] = User::factory(2)->create();
        $id = $this->actingAs($a)->postJson('/api/v1/rooms', ['kind' => 'room', 'seats' => 4, 'name' => 'Secret', 'password' => '4567'])->assertCreated()->json('id');
        $this->actingAs($b)->putJson("/api/v1/bookmarks/$id")->assertNoContent();
        $this->getJson("/api/v1/rooms?saved=1&q=$id")->assertJsonPath('data.0.id', $id);
        $this->getJson('/api/v1/rooms?saved=1&public=1')->assertJsonCount(0, 'data');
        $this->getJson("/api/v1/rooms/$id/messages?q=test")->assertForbidden();
        $this->getJson('/api/v1/rooms?saved=1&category=Community&q=cret')->assertJsonPath('data.0.id', $id);
        $this->actingAs($a)->postJson("/api/v1/rooms/$id/close")->assertNoContent();
        $this->assertDatabaseMissing('room_bookmarks', ['room_id' => $id]);
        $this->actingAs($b)->putJson("/api/v1/bookmarks/$id")->assertForbidden();
    }

    public function test_duplicate_call_and_timeout()
    {
        [$a,$b] = User::factory(2)->create();
        $this->actingAs($a)->postJson('/api/v1/rooms', ['kind' => 'call', 'peers' => [$b->id]])->assertCreated();
        $this->actingAs($b)->postJson('/api/v1/rooms', ['kind' => 'call', 'peers' => [$a->id]])->assertConflict();
        $this->travel(65)->seconds();
        app(Presence::class)->prune();
        $this->assertDatabaseHas('notices', ['user_id' => $b->id, 'topic' => 'Missed call']);
        $this->getJson('/api/v1/calls')->assertOk()->assertJsonCount(1, 'data');
    }
}

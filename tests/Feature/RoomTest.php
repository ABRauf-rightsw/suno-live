<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoomTest extends TestCase
{
    use DatabaseTransactions;

    public function test_seats_and_privileges()
    {
        // A role change at the same instant reuses the entire 120-second grant.
        $this->travelTo(now()->startOfMonth()->addDays(2));
        config(['agora.enabled' => true, 'agora.app_id' => bin2hex(random_bytes(16)), 'agora.certificate' => bin2hex(random_bytes(16)), 'agora.limit' => 2, 'agora.ttl' => 120]);
        [$a,$b,$c] = User::factory(3)->create();
        Sanctum::actingAs($a);
        foreach ([4, 8, 12, 16, 20] as $seats) {
            $id = $this->postJson('/api/v1/rooms', ['name' => 'Music', 'kind' => 'room', 'seats' => $seats])->assertCreated()->json('id');
        }
        $p = "/api/v1/rooms/$id";
        Sanctum::actingAs($b);
        $this->postJson("/api/v1/agora/$id")->assertForbidden();
        $this->postJson("$p/join")->assertNoContent();
        $this->postJson("$p/request", ['seat' => 20])->assertNoContent();
        $this->postJson("$p/approve", ['seat' => 20])->assertForbidden();
        foreach ([false, true] as $publisher) {
            if ($publisher) {
                Sanctum::actingAs($a);
                $this->postJson("$p/approve", ['user_id' => $b->id, 'seat' => 20])->assertNoContent();
                Sanctum::actingAs($b);
            }
            $data = $this->postJson("/api/v1/agora/$id")->assertOk()->json();
            $token = new \AccessToken2;
            $this->assertTrue($token->parse($data['token']));
            $this->assertTrue($token->verifySignature(config('agora.certificate')));
            $this->assertSame($publisher, isset($token->getServices(1)[0]->privileges[2]));
        }
        $this->travel(1)->second();
        $this->postJson("/api/v1/agora/$id")->assertStatus(429);
        Sanctum::actingAs($c);
        $this->postJson("$p/join")->assertNoContent();
        $this->postJson("$p/request", ['seat' => 20])->assertConflict();
        $this->postJson("/api/v1/agora/$id")->assertStatus(429);
    }

    public function test_voice_configuration_problems_are_named()
    {
        config(['agora.enabled' => true, 'agora.app_id' => bin2hex(random_bytes(16)), 'agora.certificate' => bin2hex(random_bytes(16)), 'agora.limit' => 0]);
        $a = User::factory()->create();
        Sanctum::actingAs($a);
        $id = $this->postJson('/api/v1/rooms', ['name' => 'Music', 'kind' => 'room', 'seats' => 8])->assertCreated()->json('id');
        $response = $this->postJson("/api/v1/agora/$id")->assertStatus(503)->assertJsonPath('code', 'voice_not_configured');
        $this->assertSame(['AGORA_MONTHLY_MINUTE_LIMIT must be a positive number'], $response->json('problems'));
        $this->assertStringNotContainsString(config('agora.certificate'), $response->getContent());
    }

    public function test_leaving_a_room_releases_audio_for_the_next_room()
    {
        $this->travelTo(now()->startOfMonth()->addDays(2));
        config(['agora.enabled' => true, 'agora.app_id' => bin2hex(random_bytes(16)), 'agora.certificate' => bin2hex(random_bytes(16)), 'agora.limit' => 60, 'agora.ttl' => 3600]);
        DB::table('settings')->updateOrInsert(['name' => 'voice'], ['value' => 1]);
        [$a, $b] = User::factory(2)->create();
        Sanctum::actingAs($a);
        $first = $this->postJson('/api/v1/rooms', ['name' => 'One', 'kind' => 'room', 'seats' => 8])->assertCreated()->json('id');
        $second = $this->postJson('/api/v1/rooms', ['name' => 'Two', 'kind' => 'room', 'seats' => 8])->assertCreated()->json('id');
        Sanctum::actingAs($b);
        $this->postJson("/api/v1/rooms/$first/join")->assertNoContent();
        $grant = $this->postJson("/api/v1/agora/$first")->assertOk()->json();
        $this->assertSame(120, $grant['ttl']);
        $this->assertLessThanOrEqual(64, strlen($grant['channel']));
        $this->postJson("/api/v1/rooms/$second/join")->assertNoContent();
        $this->postJson("/api/v1/agora/$second")->assertStatus(409)->assertJsonStructure(['retry_after']);
        $this->travel(10)->seconds();
        $this->postJson("/api/v1/rooms/$first/leave")->assertNoContent();
        $next = $this->postJson("/api/v1/agora/$second")->assertOk()->json();
        $this->assertNotSame($grant['channel'], $next['channel']);
        // Only the ten seconds actually held count against the allowance for the first room.
        $this->assertSame(10, (int) DB::table('agora_sessions')->where('room_id', $first)->value('seconds'));
        $this->deleteJson("/api/v1/agora/$second")->assertNoContent();
        $this->assertSame(0, DB::table('agora_sessions')->where('room_id', $second)->where('ends_at', '>', now())->count());
    }

    public function test_direct_messages_are_private()
    {
        [$a,$b,$c] = User::factory(3)->create();
        Sanctum::actingAs($a);
        $id = $this->postJson('/api/v1/rooms', ['kind' => 'direct', 'peers' => [$b->id]])->assertCreated()->json('id');
        $p = "/api/v1/rooms/$id";
        $this->postJson("$p/message", ['body' => 'hello'])->assertNoContent();
        Sanctum::actingAs($c);
        $this->getJson($p)->assertForbidden();
        $this->postJson("$p/join")->assertForbidden();
        Sanctum::actingAs($b);
        $this->getJson($p)->assertJsonPath('messages.0.body', 'hello');
        $this->putJson('/api/v1/users/'.$a->id.'/block')->assertNoContent();
        $this->getJson($p)->assertForbidden();
    }
}

<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\Presence;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DiscoveryTest extends TestCase
{
    use DatabaseTransactions;

    public function test_country_manager_cannot_use_admin_portal()
    {
        [$manager,$local] = User::factory(2)->create();
        $other = User::factory()->create(['country' => 'GB']);
        DB::table('role_user')->insert(['role' => 'country_manager', 'user_id' => $manager->id]);
        $this->actingAs($manager)->get('/admin')->assertForbidden();
        $this->post('/admin/status/'.$other->id, ['status' => 'banned'])->assertForbidden();
        $this->post('/admin/status/'.$local->id, ['status' => 'suspended'])->assertForbidden();
        $this->get('/ops')->assertForbidden();
        $this->get('/ops/reports')->assertForbidden();
        $this->get('/ops/export')->assertForbidden();
    }

    public function test_room_expiry_and_reciprocal_friendship()
    {
        [$owner,$guest] = User::factory(2)->create();
        $this->actingAs($owner)->putJson('/api/v1/users/'.$guest->id.'/friend')->assertNoContent();
        $this->getJson('/api/v1/friends')->assertJsonCount(0);
        $id = $this->postJson('/api/v1/rooms', ['kind' => 'room', 'seats' => 4, 'name' => 'Studio', 'category' => 'Music'])->assertCreated()->json('id');
        $this->actingAs($guest)->putJson('/api/v1/users/'.$owner->id.'/friend')->assertNoContent();
        $this->getJson('/api/v1/friends')->assertJsonCount(1);
        $this->getJson('/api/v1/rooms?country=PK')->assertJsonCount(1, 'data');
        $this->postJson("/api/v1/rooms/$id/join")->assertNoContent();
        $this->travel(4)->minutes();
        $this->actingAs($owner)->postJson('/api/v1/presence', ['room' => $id])->assertNoContent();
        app(Presence::class)->prune();
        $this->getJson("/api/v1/rooms/$id")->assertJsonCount(1, 'room.members');
        $this->travel(4)->minutes();
        app(Presence::class)->prune();
        $this->getJson('/api/v1/rooms')->assertJsonCount(0, 'data');
    }
}

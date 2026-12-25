<?php

namespace Tests\Feature;

use App\Events\Changed;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SpotlightTest extends TestCase
{
    use DatabaseTransactions;

    public function test_home_lists_country_sections_agencies_and_live_hosts()
    {
        [$viewer, $owner, $host, $blocked] = User::factory(4)->create(['country' => 'PK']);
        $agency = DB::table('agencies')->insertGetId(['owner_id' => $owner->id, 'name' => 'Studio', 'country' => 'PK', 'code' => 'secret-code', 'verification' => 'x', 'status' => 'approved']);
        foreach ([$host, $blocked] as $person) {
            DB::table('hosts')->insert(['user_id' => $person->id, 'agency_id' => $agency, 'verification' => 'x', 'status' => 'approved']);
        }
        DB::table('relationships')->insert(['user_id' => $viewer->id, 'peer_id' => $blocked->id, 'kind' => 'block']);
        Sanctum::actingAs($host);
        $room = $this->postJson('/api/v1/rooms', ['kind' => 'room', 'name' => 'Karachi nights', 'seats' => 8])->assertCreated()->json('id');
        $this->postJson('/api/v1/presence', ['room' => $room])->assertNoContent();

        Sanctum::actingAs($viewer);
        $data = $this->getJson('/api/v1/spotlight')->assertOk()->json();

        $pk = collect($data['countries'])->firstWhere('code', 'PK');
        $this->assertGreaterThanOrEqual(1, $pk['rooms']);
        $section = collect($data['sections'])->firstWhere('code', 'PK');
        $this->assertContains($room, array_column($section['rooms'], 'id'));
        $studio = collect($data['agencies'])->firstWhere('id', $agency);
        $this->assertSame(['id', 'name', 'country', 'owner', 'avatar', 'hosts', 'score'], array_keys($studio));
        $this->assertSame(2, $studio['hosts']);
        $hosts = collect($data['hosts']);
        $this->assertNull($hosts->firstWhere('id', $blocked->id), 'Blocked people are hidden');
        $listed = $hosts->firstWhere('id', $host->id);
        $this->assertSame(['id' => $room, 'name' => 'Karachi nights', 'private' => false], $listed['live']);
        $this->assertSame($agency, $listed['agency_id']);
        $this->assertArrayNotHasKey('email', $listed);
        $this->assertStringNotContainsString('secret-code', json_encode($data));
    }

    public function test_gift_media_upload_and_room_broadcast()
    {
        Storage::fake('public');
        Event::fake([Changed::class]);
        [$admin, $buyer, $host] = User::factory(3)->create();
        DB::table('role_user')->insert(['user_id' => $admin->id, 'role' => 'super_admin']);
        DB::table('settings')->whereName('finance')->update(['value' => 1]);
        DB::table('rates')->updateOrInsert(['country' => 'PK'], ['host_bps' => 6000, 'agency_bps' => 1000, 'minimum' => 20, 'fee' => 2, 'paisa_per_thousand' => 500]);
        $this->assertDatabaseHas('gifts', ['name' => 'Lion', 'enabled' => false]);

        $this->actingAs($admin)->post('/ops/gift-new', ['name' => 'Tiger', 'category' => 'Animals', 'coins' => 500, 'effect' => 'pounce'])->assertRedirect();
        $tiger = DB::table('gifts')->whereName('Tiger')->first();
        $this->assertSame(0, (int) $tiger->enabled);
        $lottie = UploadedFile::fake()->createWithContent('tiger.json', json_encode(['v' => '5.7', 'w' => 512, 'h' => 512, 'layers' => []]));
        $this->post('/ops/gift-media', ['id' => $tiger->id, 'animation' => $lottie, 'icon' => UploadedFile::fake()->image('tiger.png', 64, 64)])->assertRedirect()->assertSessionHasNoErrors();
        $tiger = DB::table('gifts')->find($tiger->id);
        $this->assertSame('lottie', $tiger->animation_type);
        Storage::disk('public')->assertExists([$tiger->animation, $tiger->icon]);
        $this->post('/ops/gift-media', ['id' => $tiger->id, 'animation' => UploadedFile::fake()->createWithContent('bad.json', '{"hello":1}')])->assertStatus(422);
        $this->post('/ops/gift-media', ['id' => $tiger->id, 'animation' => UploadedFile::fake()->create('clip.exe', 10)])->assertSessionHasErrors('animation');
        $this->post('/ops/gift', ['id' => $tiger->id, 'coins' => 500, 'enabled' => 1, 'effect' => 'pounce', 'position' => 1])->assertRedirect();

        $catalog = $this->actingAs($buyer)->getJson('/api/v1/gifts')->assertOk()->json();
        $listed = collect($catalog)->firstWhere('id', $tiger->id);
        $this->assertEquals(['category' => 'Animals', 'effect' => 'pounce', 'animation_type' => 'lottie'], array_intersect_key($listed, array_flip(['category', 'effect', 'animation_type'])));

        $this->actingAs($admin)->post('/ops/assign', ['suno_id' => $buyer->suno_id, 'coins' => 1000, 'reason' => 'test', 'nonce' => (string) Str::uuid()])->assertRedirect();
        $room = $this->actingAs($host)->postJson('/api/v1/rooms', ['kind' => 'room', 'name' => 'Gifts', 'seats' => 8])->assertCreated()->json('id');
        $this->actingAs($buyer)->postJson("/api/v1/rooms/$room/join")->assertNoContent();
        $this->withHeader('Idempotency-Key', (string) Str::uuid())->postJson('/api/v1/wallet/gift', ['room_id' => $room, 'recipient_id' => $host->id, 'gift_id' => $tiger->id, 'quantity' => 2])->assertOk();

        Event::assertDispatched(Changed::class, fn (Changed $e) => $e->topic === 'gift' && $e->recipient === $host->id && $e->detail === ['gift' => $tiger->id, 'name' => 'Tiger', 'count' => 2, 'from' => $buyer->name, 'sender' => $buyer->id, 'to' => $host->name]);

        $this->actingAs($admin)->post('/ops/gift-media', ['id' => $tiger->id, 'clear' => 'animation'])->assertRedirect();
        Storage::disk('public')->assertMissing($tiger->animation);
        $this->assertNull(DB::table('gifts')->find($tiger->id)->animation);
    }
}

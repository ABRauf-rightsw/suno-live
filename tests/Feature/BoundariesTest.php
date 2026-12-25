<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class BoundariesTest extends TestCase
{
    use DatabaseTransactions;

    public function test_login_reset_and_expiry()
    {
        $u = User::factory()->create();
        $this->postJson('/api/v1/auth/login', ['email' => $u->email, 'password' => 'wrong'])->assertUnauthorized();
        $this->postJson('/api/v1/auth/login', ['email' => $u->email, 'password' => 'password'])->assertOk();
        $this->postJson('/api/v1/auth/reset', ['token' => Password::createToken($u), 'email' => $u->email, 'password' => 'different-secret', 'password_confirmation' => 'different-secret'])->assertOk();
        $this->assertSame(0, $u->tokens()->count());
        $token = $u->createToken('phone', ['*'], now()->subMinute())->plainTextToken;
        $this->withToken($token)->getJson('/api/v1/profile')->assertUnauthorized();
    }

    public function test_personal_channels_require_the_right_user()
    {
        config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => Str::random(), 'broadcasting.connections.reverb.secret' => Str::random(), 'broadcasting.connections.reverb.app_id' => 'local']);
        require base_path('routes/channels.php');
        [$a,$b] = User::factory(2)->create();
        $this->withToken($a->createToken('test')->plainTextToken);
        foreach ([$a, $b] as $peer) {
            $this->postJson('/api/v1/broadcasting/auth', ['channel_name' => 'private-user.'.$peer->id, 'socket_id' => '124.567'])->assertStatus($a->is($peer) ? 200 : 403);
        }
    }

    public function test_call_requires_acceptance_and_ends_for_both()
    {
        config(['agora.enabled' => true, 'agora.limit' => 100, 'agora.certificate' => bin2hex(random_bytes(16)), 'agora.app_id' => bin2hex(random_bytes(16))]);
        [$a,$b,$outsider] = User::factory(3)->create();
        $id = $this->actingAs($a)->postJson('/api/v1/rooms', ['kind' => 'call', 'peers' => [$b->id]])->assertCreated()->json('id');
        $path = "/api/v1/agora/$id";
        $this->postJson($path)->assertForbidden();
        $this->actingAs($b)->postJson("/api/v1/rooms/$id/join")->assertNoContent();
        $this->postJson($path)->assertJsonPath('publisher', true);
        $this->actingAs($outsider)->postJson($path)->assertForbidden();
        $this->actingAs($a)->postJson($path)->assertOk();
        $this->postJson("/api/v1/rooms/$id/leave")->assertNoContent();
        $this->actingAs($b)->postJson($path)->assertForbidden();
    }

    public function test_private_recharge_proof_and_duplicate_review()
    {
        Storage::fake('local');
        [$u,$admin] = User::factory(2)->create();
        DB::table('role_user')->insert(['user_id' => $admin->id, 'role' => 'super_admin']);
        DB::table('settings')->whereName('finance')->update(['value' => 1]);
        $p = DB::table('packages')->insertGetId(['name' => 'QA', 'coins' => 200, 'bonus' => 5, 'paisa' => 1000]);
        $this->actingAs($u)->withHeader('Idempotency-Key', (string) Str::uuid())->postJson('/api/v1/wallet/recharge', ['method' => 'Bank', 'package_id' => $p, 'proof' => UploadedFile::fake()->image('test.png')])->assertOk();
        $payment = DB::table('payouts')->first();
        $this->get('/ops/proof/'.$payment->id)->assertForbidden();
        $this->actingAs($admin)->get('/ops/proof/'.$payment->id)->assertOk();
        $d = ['decision' => 'approve', 'reference' => 'REF100', 'id' => $payment->id, 'nonce' => (string) Str::uuid()];
        $this->post('/ops/decide', $d)->assertRedirect();
        $this->post('/ops/decide', ['nonce' => (string) Str::uuid(), 'reference' => 'REF101'] + $d)->assertConflict();
        $this->assertDatabaseHas('wallets', ['user_id' => $u->id, 'bonus' => 5, 'coins' => 200]);
    }
}

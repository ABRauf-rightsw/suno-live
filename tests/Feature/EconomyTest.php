<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class EconomyTest extends TestCase
{
    use DatabaseTransactions;

    public function test_gift_and_payout_lifecycle()
    {
        [$admin,$buyer,$agent,$host] = User::factory(4)->create();
        DB::table('role_user')->insert(['user_id' => $admin->id, 'role' => 'super_admin']);
        DB::table('settings')->whereName('finance')->update(['value' => 1]);
        $this->actingAs($agent)->postJson('/api/v1/agencies/agency', ['name' => 'Studio', 'verification' => 'Development identity'])->assertOk();
        $this->actingAs($admin)->get('/ops')->assertOk();
        $a = DB::table('agencies')->first();
        $this->post('/ops/agencies', ['id' => $a->id, 'status' => 'approved'])->assertRedirect();
        $this->actingAs($host)->postJson('/api/v1/agencies/host', ['code' => $a->code, 'verification' => 'Development host'])->assertOk();
        $h = DB::table('hosts')->first();
        $this->actingAs($agent)->postJson('/api/v1/hosts/'.$h->id, ['status' => 'review'])->assertNoContent();
        $this->actingAs($admin)->post('/ops/hosts', ['id' => $h->id, 'status' => 'approved'])->assertRedirect();
        $rates = ['country' => 'PK', 'host_bps' => 6000, 'agency_bps' => 1000, 'minimum' => 20, 'fee' => 2, 'paisa_per_thousand' => 500];
        $this->post('/ops/rates', ['host_bps' => 9500] + $rates)->assertUnprocessable();
        $this->post('/ops/rates', $rates)->assertRedirect();
        $gift = DB::table('gifts')->first();
        $this->post('/ops/gift', ['id' => $gift->id, 'enabled' => 1, 'coins' => 100])->assertRedirect();
        $credit = ['suno_id' => $buyer->suno_id, 'coins' => 100, 'reason' => 'test', 'nonce' => (string) Str::uuid()];
        for ($i = 0; $i < 2; $i++) {
            $this->post('/ops/assign', $credit)->assertRedirect();
        }
        $this->assertDatabaseHas('wallets', ['user_id' => $buyer->id, 'coins' => 100]);
        $id = $this->actingAs($host)->postJson('/api/v1/rooms', ['kind' => 'room', 'name' => 'test', 'seats' => 8])->assertCreated()->json('id');
        $this->actingAs($buyer)->postJson("/api/v1/rooms/$id/join")->assertNoContent();
        $d = ['room_id' => $id, 'recipient_id' => $host->id, 'gift_id' => $gift->id, 'quantity' => 1];
        $this->withHeader('Idempotency-Key', (string) Str::uuid());
        for ($i = 0; $i < 2; $i++) {
            $this->postJson('/api/v1/wallet/gift', $d)->assertOk();
        }
        $this->postJson('/api/v1/wallet/gift', ['quantity' => 2] + $d)->assertConflict();
        $this->withHeader('Idempotency-Key', (string) Str::uuid())->postJson('/api/v1/wallet/gift', $d)->assertUnprocessable();
        $this->assertDatabaseHas('wallets', ['user_id' => $buyer->id, 'coins' => 0]);
        $this->assertDatabaseHas('wallets', ['user_id' => $agent->id, 'diamonds' => 10]);
        $this->assertDatabaseHas('wallets', ['user_id' => $host->id, 'diamonds' => 60]);
        $this->actingAs($host)->postJson('/api/v1/wallet/convert', ['diamonds' => 60])->assertOk();
        $this->actingAs($admin)->get('/ops/reports?country=PK&period=today')->assertOk()->assertSee('Host diamonds');
        foreach (['reject', 'approve'] as $decision) {
            $this->actingAs($host)->withHeader('Idempotency-Key', (string) Str::uuid())->postJson('/api/v1/wallet/withdraw', ['paisa' => 30, 'method' => 'Bank', 'destination' => 'Test account'])->assertOk();
            $this->assertDatabaseHas('wallets', ['user_id' => $host->id, 'available' => 0, 'reserved' => 30]);
            $request = ['id' => DB::table('payouts')->max('id'), 'nonce' => (string) Str::uuid(), 'decision' => $decision, 'reference' => Str::random()];
            if ($decision === 'approve') {
                $this->actingAs($admin)->post('/ops/decide', $request)->assertConflict();
                foreach (['review', 'approved', 'processing'] as $status) {
                    $this->post('/ops/progress', ['id' => $request['id'], 'status' => $status])->assertRedirect();
                }
            }
            $this->actingAs($admin)->post('/ops/decide', $request)->assertRedirect();
            $this->assertDatabaseHas('wallets', ['user_id' => $host->id, 'available' => $decision === 'reject' ? 30 : 0, 'reserved' => 0]);
        }
    }
}

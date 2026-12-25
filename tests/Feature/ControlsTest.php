<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class ControlsTest extends TestCase
{
    use DatabaseTransactions;

    public function test_compensation_is_append_only_and_cannot_repeat()
    {
        [$admin,$member] = User::factory(2)->create();
        DB::table('role_user')->insert(['user_id' => $admin->id, 'role' => 'super_admin']);
        DB::table('settings')->whereName('finance')->update(['value' => 1]);
        $this->actingAs($admin)->post('/ops/assign', ['suno_id' => $member->suno_id, 'coins' => 27, 'nonce' => (string) Str::uuid(), 'reason' => 'mistaken'])->assertRedirect();
        $original = DB::table('operations')->whereUserId($admin->id)->value('id');
        foreach ([302, 409] as $status) {
            $this->post('/ops/reverse', ['id' => $original, 'reason' => 'duplicate', 'nonce' => (string) Str::uuid()])->assertStatus($status);
        }
        $this->assertDatabaseHas('wallets', ['user_id' => $member->id, 'coins' => 0]);
        $this->assertSame([27, -27], DB::table('postings')->whereUserId($member->id)->orderBy('id')->pluck('delta')->all());
        $this->artisan('suno:reconcile')->assertSuccessful();
    }

    public function test_agency_transfer_needs_receiving_agency_and_operator()
    {
        [$first,$second,$host,$admin] = User::factory(4)->create();
        DB::table('role_user')->insert(['user_id' => $admin->id, 'role' => 'super_admin']);
        foreach ([$first, $second] as $owner) {
            $agency[$owner->id] = DB::table('agencies')->insertGetId(['owner_id' => $owner->id, 'country' => 'PK', 'code' => $owner->username, 'name' => $owner->name, 'verification' => encrypt('qa'), 'status' => 'approved']);
        }
        DB::table('hosts')->insert(['user_id' => $host->id, 'agency_id' => $agency[$first->id], 'verification' => encrypt('qa'), 'status' => 'approved']);
        $path = '/api/v1/transfers';
        $id = $this->actingAs($host)->postJson($path, ['code' => $second->username])->assertOk()->json('id');
        $this->postJson($path, ['code' => $second->username])->assertConflict();
        $this->actingAs($first)->postJson("$path/$id", ['status' => 'review'])->assertForbidden();
        $this->actingAs($second)->postJson("$path/$id", ['status' => 'review'])->assertNoContent();
        $this->actingAs($admin)->post('/ops/transfer', ['status' => 'approved', 'id' => $id])->assertRedirect();
        $this->assertDatabaseHas('hosts', ['user_id' => $host->id, 'agency_id' => $agency[$second->id]]);
    }
}

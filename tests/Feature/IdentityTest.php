<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\StarterAccountsSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class IdentityTest extends TestCase
{
    use DatabaseTransactions;

    public function test_immediate_registration_and_revocation()
    {
        Notification::fake();
        $data = ['name' => 'Ayesha', 'username' => 'ayesha', 'email' => 'a@example.org', 'password' => 'a-long-passphrase', 'password_confirmation' => 'a-long-passphrase', 'country' => 'PK', 'gender' => 'F', 'birth_date' => now()->subYears(17)->toDateString()];
        $this->postJson('/api/v1/auth/register', $data)->assertUnprocessable();
        $data['birth_date'] = '1998-01-01';
        $token = $this->postJson('/api/v1/auth/register', $data)->assertCreated()->json('token');
        Notification::assertNothingSent();
        $this->withToken($token)->getJson('/api/v1/profile')->assertOk()->assertJsonPath('data.verified', true)->assertJsonPath('data.email_verified', false);
        $this->withToken($token)->getJson('/api/v1/users')->assertOk();
        $this->postJson('/api/v1/auth/logout')->assertNoContent();
        auth()->forgetGuards();
        $this->getJson('/api/v1/profile')->assertUnauthorized();
    }

    public function test_starter_accounts_and_admin_login(): void
    {
        Mail::fake();
        config(['starter.password' => 'Test-Only-Example-42']);
        $this->seed(StarterAccountsSeeder::class);
        $this->seed(StarterAccountsSeeder::class);
        $admin = User::whereEmail(config('starter.admin_email'))->firstOrFail();
        $this->assertDatabaseHas('hosts', ['user_id' => User::whereEmail('host@example.com')->sole()->id, 'status' => 'approved']);
        $this->assertDatabaseHas('agencies', ['owner_id' => $admin->id, 'status' => 'approved']);
        foreach (['user@example.com', 'host@example.com'] as $email) {
            $credentials = ['email' => $email, 'password' => 'Test-Only-Example-42'];
            $this->post('/login', $credentials)->assertForbidden();
            $this->assertGuest();
            $this->postJson('/api/v1/auth/login', $credentials)->assertOk()->assertJsonStructure(['token']);
        }
        $this->post('/login', ['email' => $admin->email, 'password' => 'wrong'])->assertForbidden();
        $this->post('/login', ['email' => $admin->email, 'password' => 'Test-Only-Example-42'])->assertRedirect('/admin');
        $this->assertAuthenticatedAs($admin);
        $this->get('/admin')->assertOk();
        $this->get('/ops')->assertOk();
        Mail::assertNothingSent();
        $admin->update(['password' => 'changed password']);
        $this->seed(StarterAccountsSeeder::class);
        $this->assertTrue(Hash::check('changed password', $admin->fresh()->password));
    }

    public function test_existing_account_cannot_gain_super_admin_by_seeding(): void
    {
        $u = User::factory()->create(['email' => config('starter.admin_email'), 'username' => 'itsabdulraufid']);
        config(['starter.password' => 'Test-Only-Example-42']);
        try {
            $this->seed(StarterAccountsSeeder::class);
            $this->fail('Expected conflicting account');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('conflicts', $e->getMessage());
        }
        $this->assertFalse($u->managesCommunity());
    }

    public function test_suspension_and_admin_boundary()
    {
        $u = User::factory()->create();
        $this->actingAs($u)->get('/admin')->assertForbidden();
        DB::table('role_user')->insert(['user_id' => $u->id, 'role' => 'admin']);
        $this->get('/admin')->assertOk();
        $this->post('/admin/setting/0', ['key' => 'voice', 'value' => 0])->assertForbidden();
        $u->forceFill(['status' => 'suspended'])->save();
        $this->get('/admin')->assertForbidden();
    }
}

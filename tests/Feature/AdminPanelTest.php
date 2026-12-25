<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use DatabaseTransactions;

    public function test_sections_and_pagination(): void
    {
        $admin = User::factory()->create();
        DB::table('role_user')->insert(['role' => 'super_admin', 'user_id' => $admin->id]);
        $this->actingAs($admin);
        User::factory(3)->create(['name' => 'Tester']);
        $this->get('/admin?section=members&q=Tester&size=2&page=2')->assertOk()->assertViewHas('users', fn ($p) => $p->count() === 1 && $p->total() === 3)->assertSee('q=Tester');
        $id = $this->postJson('/api/v1/rooms', ['kind' => 'room', 'name' => 'Quiet corner', 'seats' => 8, 'password' => 'never-render-me'])->assertCreated()->json('id');
        $this->get('/admin?section=rooms&q=corner')->assertOk()->assertSee('Quiet corner')->assertSee('1 / 8')->assertSee('Protected')->assertDontSee('never-render-me')->assertSee('End room');
        $this->get('/admin?section=rooms&q=unrelated')->assertDontSee('Quiet corner');
        $this->post('/ops/room', ['feature' => 'close', 'id' => $id, 'value' => 1])->assertRedirect();
        $this->get('/admin?section=rooms')->assertDontSee('Quiet corner');
        foreach (['dashboard', 'moderation', 'settings'] as $section) {
            $this->get("/admin?section=$section")->assertOk();
        }
        foreach (['payments', 'agencies', 'hosts', 'transfers', 'ledger', 'rates', 'store', 'discovery', 'credits', 'content', 'operators', 'audit'] as $section) {
            $this->get("/ops?section=$section")->assertOk();
        }
        $this->get('/ops?section=unknown')->assertNotFound();
        $this->get('/ops/reports')->assertOk();
    }
}

<?php

namespace Tests\Feature;

// use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_operator_login_is_public(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200)->assertSee('Admin sign in');
    }
}

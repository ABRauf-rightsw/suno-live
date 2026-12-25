<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('countries', function (Blueprint $t) {
            $t->string('code', 2)->primary();
            $t->string('name');
            $t->string('flag');
            $t->string('calling_code');
            $t->boolean('enabled')->default(true);
        });
        Schema::create('roles', function (Blueprint $t) {
            $t->string('name')->primary();
            $t->json('permissions');
        });
        Schema::create('role_user', function (Blueprint $t) {
            $t->foreignId('user_id')->constrained('users');
            $t->string('role');
            $t->foreign('role')->references('name')->on('roles');
            $t->primary(['user_id', 'role']);
        });
        Schema::create('relationships', function (Blueprint $t) {
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('peer_id')->constrained('users');
            $t->string('kind', 16);
            $t->timestamps();
            $t->primary(['user_id', 'peer_id', 'kind']);
            $t->index(['peer_id', 'kind']);
        });
        Schema::create('reports', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('peer_id')->constrained('users');
            $t->string('reason', 500);
            $t->boolean('resolved')->default(false);
            $t->timestamps();
        });
        Schema::create('settings', function (Blueprint $t) {
            $t->string('name')->primary();
            $t->string('value');
        });
        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users');
            $t->string('action');
            $t->string('subject');
            $t->timestamp('created_at')->useCurrent();
        });
        Schema::table('users', function (Blueprint $t) {
            $t->unsignedInteger('suno_id')->unique();
            $t->string('username', 30)->unique();
            $t->string('country', 2)->default('PK');
            $t->foreign('country')->references('code')->on('countries');
            $t->date('birth_date');
            $t->string('gender');
            $t->boolean('show_gender')->default(false);
            $t->string('bio')->nullable();
            $t->string('avatar')->nullable();
            $t->string('status')->default('active')->index();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropForeign(['country']);
            $t->dropColumn(['suno_id', 'username', 'country', 'birth_date', 'gender', 'show_gender', 'bio', 'avatar', 'status']);
        });
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('settings');
        Schema::dropIfExists('reports');
        Schema::dropIfExists('relationships');
        Schema::dropIfExists('role_user');
        Schema::dropIfExists('roles');
        Schema::dropIfExists('countries');
    }
};
